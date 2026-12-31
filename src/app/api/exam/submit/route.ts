import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  createSupabaseAdminClient,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";
import { getSupabaseEnv } from "@/lib/supabase/env";
import {
  CEFR_PROMOTION_EXAMS,
  evaluateNonCompensatoryExamResult,
  getPromotionTargetForLevel,
  scoreExamListeningSection,
  scoreExamReadingSection,
} from "@/lib/exam/cefr-exam";
import { loadUserExamContext } from "@/lib/exam/eligibility-server";
import {
  LlmCefrExamProductiveEvalSchema,
  type LlmCefrExamProductiveEval,
} from "@/lib/validations/ai";
import {
  IMMUTABLE_SECURITY_GUARDRAIL,
  isolateUserLinguisticSample,
} from "@/lib/ai/guardrails";
import { checkAiProviderStatus, getLanguageModel } from "@/lib/ai/provider";
import {
  EVALUATION_LLM_TIMEOUT_MS,
  generateStrictStructuredObject,
} from "@/lib/ai/structured";
import { consumeUserDailyAiQuota } from "@/lib/ai/quota";
import { analyzeSpokenTranscriptMetrics } from "@/lib/speech/filler-detector";
import { persistExtractedErrorsToVault } from "@/lib/srs/vault-service";
import { formatDbError } from "@/lib/api/db-error";

// 90s model timeout, plus one repair retry, plus persistence margin. Below Vercel's 300s cap.
export const maxDuration = 210;

const ExamSubmitSchema = z.object({
  targetLevel: z.enum(["A2", "B1", "B2", "C1", "C2"]),
  readingAnswers: z.array(z.number().int().min(0).max(3).nullable()).length(6),
  listeningAnswers: z
    .array(z.number().int().min(0).max(2).nullable())
    .length(3),
  listeningDictation: z.string().trim().max(400),
  writingResponse: z
    .string()
    .trim()
    .min(20, "Complete the timed writing section before submitting.")
    .max(2500),
  speakingTranscript: z
    .string()
    .trim()
    .min(20, "Complete the timed speaking section before submitting.")
    .max(2500),
  speakingModality: z.enum(["voice", "text"]),
  speakingDurationSeconds: z.number().int().min(1).max(300).nullable(),
});

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function countWords(text: string): number {
  return text
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0).length;
}

export async function POST(request: Request) {
  if (!getSupabaseEnv().isConfigured || !isSupabaseAdminConfigured()) {
    return NextResponse.json(
      { error: "Server evaluation persistence is not configured." },
      { status: 503 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = ExamSubmitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid exam submission." },
      { status: 400 }
    );
  }

  const input = parsed.data;

  const { data: profile } = await supabase
    .from("profiles")
    .select("cefr_level, dev_role")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile?.cefr_level) {
    return NextResponse.json(
      { error: "Complete CEFR onboarding first." },
      { status: 400 }
    );
  }

  const expectedTarget = getPromotionTargetForLevel(profile.cefr_level);
  if (!expectedTarget || input.targetLevel !== expectedTarget) {
    return NextResponse.json(
      {
        error: expectedTarget
          ? `Your current level is ${profile.cefr_level}; you must take the ${expectedTarget} promotion exam next.`
          : "You are already certified at CEFR C2.",
      },
      { status: 400 }
    );
  }

  // Re-verify all 5 Mastery Gates + 48h cooldown strictly server-side
  const { eligibility } = await loadUserExamContext({
    supabase,
    userId: user.id,
    currentLevel: profile.cefr_level,
  });

  if (eligibility.cooldownActive) {
    return NextResponse.json(
      {
        error:
          "48-hour reinforcement cooldown is active after your last exam attempt. Review your weak skills and retry once the timer expires.",
      },
      { status: 429 }
    );
  }

  if (!eligibility.canStartExam) {
    return NextResponse.json(
      {
        error: `Complete all ${eligibility.totalGatesCount} Mastery Gates (${eligibility.gatesPassedCount}/${eligibility.totalGatesCount} done) before taking the official promotion exam.`,
      },
      { status: 403 }
    );
  }

  const blueprint = CEFR_PROMOTION_EXAMS[expectedTarget];

  // Deterministic server-side grading for Receptive Skills (Reading & Listening)
  const readingRes = scoreExamReadingSection(blueprint, input.readingAnswers);
  const listeningRes = scoreExamListeningSection(
    blueprint,
    input.listeningAnswers,
    input.listeningDictation
  );

  // Sanitize & isolate Productive Skills (Writing & Speaking)
  const isolatedWriting = isolateUserLinguisticSample(
    input.writingResponse,
    `cefr_exam_${expectedTarget}_writing`
  );
  const isolatedSpeaking = isolateUserLinguisticSample(
    input.speakingTranscript,
    `cefr_exam_${expectedTarget}_speaking`
  );

  const spokenMetrics = analyzeSpokenTranscriptMetrics(
    isolatedSpeaking.sanitizedText,
    input.speakingDurationSeconds
  );

  const providerStatus = checkAiProviderStatus();
  if (!providerStatus.configured) {
    return NextResponse.json(
      {
        error:
          "AI exam evaluator is currently unavailable. Your exam answers remain intact — please retry later.",
        retryable: true,
      },
      { status: 503 }
    );
  }

  const quota = await consumeUserDailyAiQuota(user.id, {
    tokensDelta: 1200,
  });

  if (!quota.allowed) {
    return NextResponse.json(
      {
        error:
          "AI quota or burst limit reached. Your exam answers remain in the form—please retry in a minute.",
      },
      { status: 429 }
    );
  }

  let productiveEval: LlmCefrExamProductiveEval;
  const fallbackNotice: string | null = null;

  try {
    const model = getLanguageModel("smart");
    const system = [
      IMMUTABLE_SECURITY_GUARDRAIL,
      `ROLE: Strict CEFR Psychometric Examiner aligned with the Council of Europe CEFR Companion Volume (2020) and EF SET 4-skill analytic rubrics.`,
      `CANDIDATE TRANSITION: Promoting from CEFR ${profile.cefr_level} to target CEFR ${expectedTarget} (${blueprint.cefrStageName}).`,
      `GRADING RIGOR (NON-NEGOTIABLE):`,
      `- Score Writing (0-100) and Speaking (0-100) strictly against genuine CEFR ${expectedTarget} standards. Do NOT inflate scores out of politeness.`,
      `- A score >= 75 means the candidate clearly demonstrates ${expectedTarget} proficiency independently. A score < 65 means they remain at ${profile.cefr_level} and should NOT be promoted yet.`,
      `- Penalize Spanish crutches/Spanglish heavily (below 60 for B1+, below 65 for A2 if pervasive).`,
      `- Penalize under-length answers (Writing min ${blueprint.writing.minWords} words; Speaking min ${blueprint.speaking.minWords} words).`,
      `- Extract up to 5 real linguistic errors into "extractedErrors" using canonical snake_case patternKey identifiers so any weak patterns feed the learner's Error Vault.`,
    ].join("\n");

    const prompt = [
      `SECTION 3 — TIMED WRITING PROMPT (${blueprint.writing.scenarioTitle}):`,
      blueprint.writing.prompt,
      `Rubric focus: ${blueprint.writing.rubricFocus}`,
      `Writing word count: ${countWords(isolatedWriting.sanitizedText)} (min ${blueprint.writing.minWords})`,
      isolatedWriting.wrappedSample,
      ``,
      `SECTION 4 — TIMED SPEAKING PROMPT (${blueprint.speaking.scenarioTitle}):`,
      blueprint.speaking.prompt,
      `Rubric focus: ${blueprint.speaking.rubricFocus}`,
      `Speaking telemetry: ${spokenMetrics.wordCount} words (min ${blueprint.speaking.minWords}), modality=${input.speakingModality}, fillers=${spokenMetrics.totalFillerCount}`,
      isolatedSpeaking.wrappedSample,
    ].join("\n\n");

    const rawEval = await generateStrictStructuredObject({
      model,
      schema: LlmCefrExamProductiveEvalSchema,
      schemaName: "CefrPromotionExamRubric",
      system,
      prompt,
      temperature: 0.15,
      timeoutMs: EVALUATION_LLM_TIMEOUT_MS,
    });

    productiveEval = {
      ...rawEval,
      writingScore: clampScore(rawEval.writingScore),
      writingTaskAchievement: clampScore(rawEval.writingTaskAchievement),
      writingGrammarAccuracy: clampScore(rawEval.writingGrammarAccuracy),
      writingLexicalRange: clampScore(rawEval.writingLexicalRange),
      writingCoherence: clampScore(rawEval.writingCoherence),
      speakingScore: clampScore(rawEval.speakingScore),
      speakingFluency: clampScore(rawEval.speakingFluency),
      speakingGrammar: clampScore(rawEval.speakingGrammar),
      speakingNaturalness: clampScore(rawEval.speakingNaturalness),
      speakingTaskFulfillment: clampScore(rawEval.speakingTaskFulfillment),
    };
  } catch (err) {
    console.error("[exam/submit] AI evaluation failed:", err);
    return NextResponse.json(
      {
        error:
          "AI exam evaluation failed temporarily. No scores were recorded and your answers remain intact — please retry in a moment.",
        retryable: true,
      },
      { status: 503 }
    );
  }

  const verdict = evaluateNonCompensatoryExamResult({
    fromLevel: profile.cefr_level,
    targetLevel: expectedTarget,
    readingScore: readingRes.score,
    listeningScore: listeningRes.score,
    writingScore: productiveEval.writingScore,
    speakingScore: productiveEval.speakingScore,
  });

  const admin = createSupabaseAdminClient();

  // Always extract exam mistakes into the Error Vault so failed attempts become targeted study fuel
  let savedErrors;
  try {
    savedErrors = await persistExtractedErrorsToVault({
      adminSupabase: admin,
      userId: user.id,
      errors: productiveEval.extractedErrors,
      sourceSessionId: null,
      defaultContext: `CEFR ${expectedTarget} Promotion Exam`,
    });
  } catch (vaultErr) {
    console.error("[exam/submit] Vault persistence failed:", vaultErr);
    return NextResponse.json(
      { error: "Could not save exam errors to Error Vault. Please retry." },
      { status: 500 }
    );
  }

  const diagnosticReport = {
    readingCorrect: readingRes.correctCount,
    readingTotal: readingRes.totalCount,
    listeningMcqCorrect: listeningRes.mcqCorrectCount,
    listeningMcqTotal: listeningRes.mcqTotalCount,
    listeningDictationAccuracy: listeningRes.dictationAccuracy,
    writingRubric: {
      taskAchievement: productiveEval.writingTaskAchievement,
      grammarAccuracy: productiveEval.writingGrammarAccuracy,
      lexicalRange: productiveEval.writingLexicalRange,
      coherence: productiveEval.writingCoherence,
      feedback: productiveEval.writingFeedback,
    },
    speakingRubric: {
      fluency: productiveEval.speakingFluency,
      grammar: productiveEval.speakingGrammar,
      naturalness: productiveEval.speakingNaturalness,
      taskFulfillment: productiveEval.speakingTaskFulfillment,
      fillersDetected: spokenMetrics.totalFillerCount,
      feedback: productiveEval.speakingFeedback,
    },
    overallDiagnosticSummary: productiveEval.overallDiagnosticSummary,
  };

  const { data: rpcRows, error: rpcError } = await admin.rpc(
    "record_cefr_exam_attempt_server",
    {
      p_user_id: user.id,
      p_target_level: expectedTarget,
      p_reading_score: readingRes.score,
      p_listening_score: listeningRes.score,
      p_writing_score: productiveEval.writingScore,
      p_speaking_score: productiveEval.speakingScore,
      p_ef_set_equivalent: verdict.efSetEquivalent,
      p_speaking_modality: input.speakingModality,
      p_diagnostic_report: diagnosticReport,
    }
  );

  if (rpcError) {
    return NextResponse.json(
      { error: formatDbError("Failed to record exam attempt", rpcError) },
      { status: 500 }
    );
  }

  const row = Array.isArray(rpcRows) ? rpcRows[0] : undefined;

  return NextResponse.json({
    attemptId: row?.out_attempt_id ?? null,
    fromLevel: profile.cefr_level,
    targetLevel: expectedTarget,
    passed: row?.out_passed ?? verdict.passed,
    overallScore: row?.out_overall_score ?? verdict.overallScore,
    efSetEquivalent: verdict.efSetEquivalent,
    blockingSkills: row?.out_blocking_skills ?? verdict.blockingSkills,
    cooldownUntil: row?.out_cooldown_until ?? null,
    skillProfile: verdict.skillProfile,
    diagnosticReport,
    savedErrors,
    fallbackNotice,
  });
}
