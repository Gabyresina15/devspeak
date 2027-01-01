import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  createSupabaseAdminClient,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";
import { getSupabaseEnv } from "@/lib/supabase/env";
import {
  LlmSpeakingEvaluationSchema,
  type LlmSpeakingEvaluation,
} from "@/lib/validations/ai";
import { getSpeakingDrillPrompts } from "@/lib/speaking/prompts";
import { analyzeSpokenTranscriptMetrics } from "@/lib/speech/filler-detector";
import {
  IMMUTABLE_SECURITY_GUARDRAIL,
  isolateUserLinguisticSample,
} from "@/lib/ai/guardrails";
import { buildAdaptiveSystemPrompt } from "@/lib/ai/cefr-matrix";
import { canonicalizeScoreGroup } from "@/lib/ai/score-scale";
import { checkAiProviderStatus, getLanguageModel } from "@/lib/ai/provider";
import {
  EVALUATION_LLM_TIMEOUT_MS,
  generateStrictStructuredObject,
} from "@/lib/ai/structured";
import { consumeUserDailyAiQuota } from "@/lib/ai/quota";
import { persistExtractedErrorsToVault } from "@/lib/srs/vault-service";
import { recordEngagementEvent } from "@/lib/engagement/service";

// 90s model timeout, plus one repair retry, plus persistence margin. Below Vercel's 300s cap.
export const maxDuration = 210;

const SpeakingEvaluateRequestSchema = z.object({
  promptId: z.string().trim().min(1).max(80),
  transcript: z
    .string()
    .trim()
    .min(12, "Speak or type at least 12 characters to evaluate oral delivery.")
    .max(2500, "Keep spoken drill transcripts under 2,500 characters."),
  durationSeconds: z.number().int().min(1).max(300).nullable(),
  inputModality: z.enum(["voice", "text"]),
});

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

  const parsed = SpeakingEvaluateRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid speaking payload." },
      { status: 400 }
    );
  }

  const input = parsed.data;

  const { data: profile } = await supabase
    .from("profiles")
    .select("cefr_level, dev_role, spanish_support_enabled")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile?.cefr_level) {
    return NextResponse.json(
      { error: "Complete CEFR onboarding first." },
      { status: 400 }
    );
  }

  const drills = getSpeakingDrillPrompts(profile.dev_role);
  const drill = drills.find((d) => d.id === input.promptId) ?? drills[0];
  const scenarioTitle = drill?.title ?? "45–60s Speaking Drill";

  const isolated = isolateUserLinguisticSample(
    input.transcript,
    "speaking_45_60s_transcript"
  );

  const spokenMetrics = analyzeSpokenTranscriptMetrics(
    isolated.sanitizedText,
    input.durationSeconds
  );

  const providerStatus = checkAiProviderStatus();
  if (!providerStatus.configured) {
    return NextResponse.json(
      {
        error:
          "AI speaking evaluator is currently unavailable. Your transcript remains intact — please retry shortly.",
        retryable: true,
      },
      { status: 503 }
    );
  }

  const quota = await consumeUserDailyAiQuota(user.id, {
    tokensDelta: 800,
  });

  if (!quota.allowed) {
    return NextResponse.json(
      {
        error: `Daily AI quota reached (${quota.dailyLimit}/day). Your transcript remains intact.`,
      },
      { status: 429 }
    );
  }

  let evaluation: LlmSpeakingEvaluation;
  const fallbackNotice: string | null = null;

  try {
    const model = getLanguageModel("smart");
    const system = buildAdaptiveSystemPrompt({
      level: profile.cefr_level,
      devRole: profile.dev_role,
      immutableGuardrail: IMMUTABLE_SECURITY_GUARDRAIL,
      spanishSupportOverride: profile.spanish_support_enabled,
      taskInstructions: `
TASK: Evaluate an oral 45-60 second engineering speaking transcription for "${scenarioTitle}".
Focus strictly on SPOKEN communication (not stiff academic prose):
1. Structure of ideas & spoken signposting ("First...", "On the blocker side...", "To wrap up...").
2. Spoken grammar accuracy and elimination of filler crutches (detected ${spokenMetrics.totalFillerCount} fillers across ${spokenMetrics.wordCount} words).
3. "naturalSpokenReformulation": Rewrite the learner's response so it sounds natural, confident, and idiomatic when spoken aloud in a remote engineering call.
4. "pronunciationAndPacingTips": 2-4 practical stress, linking, or pronunciation tips for technical words in their response.
5. Extract real mistakes (including category 'pronunciation_tip', 'phrasing', 'false_friend', 'grammar', 'vocabulary') into "extractedErrors" with canonical snake_case patternKey identifiers.
6. Score clarityScore, grammarScore, naturalnessScore, and vocabularyScore as integers from 0 to 100. 100 is excellent. Never use a 0-10 scale.`,
    });

    const rawEval = await generateStrictStructuredObject({
      model,
      schema: LlmSpeakingEvaluationSchema,
      schemaName: "SpeakingDrillEvaluation",
      system,
      prompt: [
        `DRILL PROMPT: ${drill?.promptEn ?? scenarioTitle}`,
        `RECORDING METRICS: ${spokenMetrics.wordCount} words, duration=${input.durationSeconds ?? "untracked"}s, WPM=${spokenMetrics.estimatedWpm ?? "N/A"}, fillers=${spokenMetrics.totalFillerCount}`,
        `ORAL TRANSCRIPT:`,
        isolated.wrappedSample,
      ].join("\n\n"),
      temperature: 0.25,
      timeoutMs: EVALUATION_LLM_TIMEOUT_MS,
    });

    const scaled = canonicalizeScoreGroup({
      clarityScore: rawEval.clarityScore,
      grammarScore: rawEval.grammarScore,
      naturalnessScore: rawEval.naturalnessScore,
      vocabularyScore: rawEval.vocabularyScore,
    });
    evaluation = {
      ...rawEval,
      ...scaled,
    };
  } catch (err) {
    console.error("[speaking/evaluate] AI evaluation failed:", err);
    return NextResponse.json(
      {
        error:
          "AI speaking evaluation failed temporarily. No fabricated scores were saved and your transcript remains intact — please retry.",
        retryable: true,
      },
      { status: 503 }
    );
  }

  const admin = createSupabaseAdminClient();
  const { data: session, error: sessionError } = await admin
    .from("practice_sessions")
    .insert({
      user_id: user.id,
      module: "speaking_drill",
      cefr_level_at_session: profile.cefr_level,
      dev_role_at_session: profile.dev_role,
      scenario_title: scenarioTitle,
      scenario_prompt: {
        promptId: input.promptId,
        inputModality: input.inputModality,
      },
      status: "completed",
      clarity_score: evaluation.clarityScore,
      grammar_score: evaluation.grammarScore,
      naturalness_score: evaluation.naturalnessScore,
      vocabulary_score: evaluation.vocabularyScore,
      duration_seconds: input.durationSeconds,
      completed_at: new Date().toISOString(),
      evaluation_report: {
        spokenMetrics: {
          wordCount: spokenMetrics.wordCount,
          estimatedWpm: spokenMetrics.estimatedWpm,
          totalFillerCount: spokenMetrics.totalFillerCount,
          fillerDensityPercent: spokenMetrics.fillerDensityPercent,
          detectedFillers: spokenMetrics.detectedFillers.map((f) => ({
            filler: f.filler,
            count: f.count,
          })),
        },
        ideaStructureFeedback: evaluation.ideaStructureFeedback,
        spokenGrammarFeedback: evaluation.spokenGrammarFeedback,
        naturalSpokenReformulation: evaluation.naturalSpokenReformulation,
        pronunciationAndPacingTips: evaluation.pronunciationAndPacingTips,
      },
    })
    .select("id")
    .single();

  if (sessionError || !session) {
    return NextResponse.json(
      { error: "Could not save your speaking evaluation. Please retry." },
      { status: 500 }
    );
  }

  const { error: turnError } = await admin.from("session_turns").insert({
    session_id: session.id,
    user_id: user.id,
    turn_index: 0,
    actor: "user",
    input_modality: input.inputModality,
    content: isolated.sanitizedText,
    structured_feedback: {
      naturalSpokenReformulation: evaluation.naturalSpokenReformulation,
      totalFillerCount: spokenMetrics.totalFillerCount,
    },
  });

  if (turnError) {
    console.error("[speaking/evaluate] Turn insert error:", turnError);
    const { error: cleanupError } = await admin
      .from("practice_sessions")
      .delete()
      .eq("id", session.id)
      .eq("user_id", user.id);
    if (cleanupError) {
      console.error(
        "[speaking/evaluate] Failed to delete orphan session after turn insert error:",
        cleanupError
      );
    }
    return NextResponse.json(
      { error: "Could not save your speaking transcript. Please retry." },
      { status: 500 }
    );
  }

  let savedErrors;
  try {
    savedErrors = await persistExtractedErrorsToVault({
      adminSupabase: admin,
      userId: user.id,
      errors: evaluation.extractedErrors,
      sourceSessionId: session.id,
      defaultContext: scenarioTitle,
    });
  } catch (vaultErr) {
    console.error("[speaking/evaluate] Vault persistence failed:", vaultErr);
    return NextResponse.json(
      { error: "Could not save extracted errors to Error Vault. Please retry." },
      { status: 500 }
    );
  }

  const engagement = await recordEngagementEvent({
    supabase,
    userId: user.id,
    action: "speaking_evaluate",
    usedVoice: input.inputModality === "voice",
  });
  const reward = {
    ...engagement,
    bonusLabel:
      input.inputModality === "voice"
        ? "Oral Delivery Evaluated"
        : "Written Response Evaluated",
  };

  return NextResponse.json({
    evaluation,
    spokenMetrics,
    savedErrors,
    reward,
    fallbackNotice,
  });
}
