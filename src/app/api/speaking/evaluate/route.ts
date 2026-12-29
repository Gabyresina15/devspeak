import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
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
import { checkAiProviderStatus, getLanguageModel } from "@/lib/ai/provider";
import { generateStrictStructuredObject } from "@/lib/ai/structured";
import { consumeUserDailyAiQuota } from "@/lib/ai/quota";
import { persistExtractedErrorsToVault } from "@/lib/srs/vault-service";
import { recordEngagementEvent } from "@/lib/engagement/service";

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

function clampScore(val: number): number {
  return Math.max(0, Math.min(100, Math.round(val)));
}

export async function POST(request: Request) {
  if (!getSupabaseEnv().isConfigured) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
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
  let evaluation: LlmSpeakingEvaluation;
  let fallbackNotice: string | null = null;

  if (providerStatus.configured) {
    const quota = await consumeUserDailyAiQuota(supabase, {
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
5. Extract real mistakes (including category 'pronunciation_tip', 'phrasing', 'false_friend', 'grammar', 'vocabulary') into "extractedErrors" with canonical snake_case patternKey identifiers.`,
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
      });

      evaluation = {
        ...rawEval,
        clarityScore: clampScore(rawEval.clarityScore),
        grammarScore: clampScore(rawEval.grammarScore),
        naturalnessScore: clampScore(rawEval.naturalnessScore),
        vocabularyScore: clampScore(rawEval.vocabularyScore),
      };
    } catch (err) {
      fallbackNotice =
        err instanceof Error
          ? `AI evaluation temporary error (${err.message}). Returned deterministic speech telemetry.`
          : "Returned deterministic speech telemetry.";
      evaluation = {
        clarityScore: 75,
        grammarScore: 74,
        naturalnessScore: 73,
        vocabularyScore: 75,
        ideaStructureFeedback:
          "Transcript captured successfully. Structure your spoken updates into 3 clear signposts: Context -> Action -> Next Step.",
        spokenGrammarFeedback: `Detected ${spokenMetrics.wordCount} spoken words and ${spokenMetrics.totalFillerCount} filler crutches.`,
        naturalSpokenReformulation: isolated.sanitizedText,
        pronunciationAndPacingTips: [
          "Aim for 125–150 words per minute in remote calls with intentional 0.5s pauses instead of filler sounds.",
          "Stress key technical nouns and contrast verbs ('rolled BACK', 'deployed to STAGING').",
        ],
        extractedErrors: [],
      };
    }
  } else {
    fallbackNotice = `AI key (${providerStatus.missingEnvVar ?? "META_API_KEY"}) is unconfigured. Showing deterministic filler/pacing telemetry.`;
    evaluation = {
      clarityScore: 76,
      grammarScore: 75,
      naturalnessScore: 74,
      vocabularyScore: 75,
      ideaStructureFeedback:
        "Configure META_API_KEY in .env.local to enable muse-spark-1.3 spoken structure & reformulation analysis.",
      spokenGrammarFeedback: `Captured ${spokenMetrics.wordCount} words (${spokenMetrics.totalFillerCount} fillers detected).`,
      naturalSpokenReformulation: isolated.sanitizedText,
      pronunciationAndPacingTips: [
        "Replace 'um/eh/este' with silent 0.5-second pauses between sentences.",
        "Keep standup sentences under 18 words for crisp remote audio clarity.",
      ],
      extractedErrors: [],
    };
  }

  const { data: session } = await supabase
    .from("practice_sessions")
    .insert({
      user_id: user.id,
      module: "speaking_drill",
      cefr_level_at_session: profile.cefr_level,
      dev_role_at_session: profile.dev_role,
      scenario_title: scenarioTitle,
      scenario_prompt: { promptId: input.promptId },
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

  if (session) {
    await supabase.from("session_turns").insert({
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
  }

  const savedErrors = await persistExtractedErrorsToVault({
    supabase,
    errors: evaluation.extractedErrors,
    sourceSessionId: session?.id ?? null,
    defaultContext: scenarioTitle,
  });

  const reward = await recordEngagementEvent({
    supabase,
    userId: user.id,
    action: "speaking_evaluate",
    usedVoice: input.inputModality === "voice",
  });

  return NextResponse.json({
    evaluation,
    spokenMetrics,
    savedErrors,
    reward,
    fallbackNotice,
  });
}
