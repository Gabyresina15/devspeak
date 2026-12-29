import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { SimulatorCompleteSchema } from "@/lib/validations/practice";
import {
  LlmSessionReportSchema,
  type LlmSessionReport,
} from "@/lib/validations/ai";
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

function clampPercent(val: number): number {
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

  const parsed = SimulatorCompleteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid session payload." },
      { status: 400 }
    );
  }

  const { sessionId, durationSeconds } = parsed.data;

  const [sessionRes, turnsRes, profileRes] = await Promise.all([
    supabase
      .from("practice_sessions")
      .select("*")
      .eq("id", sessionId)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("session_turns")
      .select("*")
      .eq("session_id", sessionId)
      .eq("user_id", user.id)
      .order("turn_index", { ascending: true }),
    supabase
      .from("profiles")
      .select("cefr_level, dev_role, spanish_support_enabled")
      .eq("id", user.id)
      .maybeSingle(),
  ]);

  const session = sessionRes.data;
  if (!session) {
    return NextResponse.json(
      { error: "Practice session not found." },
      { status: 404 }
    );
  }

  const turns = turnsRes.data ?? [];
  const learnerTurns = turns.filter((t) => t.actor === "user");

  if (learnerTurns.length === 0) {
    return NextResponse.json(
      {
        error:
          "Complete at least one response turn in the simulation before generating a report.",
      },
      { status: 400 }
    );
  }

  const activeLevel =
    profileRes.data?.cefr_level ?? session.cefr_level_at_session;
  const activeRole = profileRes.data?.dev_role ?? session.dev_role_at_session;
  const spanishSupport = profileRes.data?.spanish_support_enabled ?? false;

  const providerStatus = checkAiProviderStatus();
  let report: LlmSessionReport;
  let fallbackNotice: string | null = null;

  if (providerStatus.configured) {
    const quota = await consumeUserDailyAiQuota(supabase, {
      tokensDelta: 900,
    });

    if (!quota.allowed) {
      return NextResponse.json(
        {
          error: `Daily AI quota reached (${quota.dailyLimit}/day). Try completing the report tomorrow.`,
        },
        { status: 429 }
      );
    }

    try {
      const model = getLanguageModel("smart");
      const system = buildAdaptiveSystemPrompt({
        level: activeLevel,
        devRole: activeRole,
        immutableGuardrail: IMMUTABLE_SECURITY_GUARDRAIL,
        spanishSupportOverride: spanishSupport,
        taskInstructions: `
TASK: Generate a comprehensive End-of-Session Engineering Communication Report for "${session.scenario_title}" (${session.module}).
Score Clarity, Grammar, Naturalness, and Vocabulary (0-100) calibrated rigorously to CEFR ${activeLevel} expectations.
Highlight strong technical vocabulary used, provide 2-4 concrete actionable improvements with before/after examples from the learner's turns, and extract any unlogged error patterns.`,
      });

      const transcript = turns
        .map((t) => {
          if (t.actor === "user") {
            return isolateUserLinguisticSample(
              t.content,
              `learner_turn_${t.turn_index}`
            ).wrappedSample;
          }
          return `[Interlocutor Turn ${t.turn_index}]: ${t.content}`;
        })
        .join("\n\n");

      const rawReport = await generateStrictStructuredObject({
        model,
        schema: LlmSessionReportSchema,
        schemaName: "SimulatorSessionReport",
        system,
        prompt: `Evaluate the learner's turns across this roleplay transcript:\n\n${transcript}`,
        temperature: 0.25,
      });

      report = {
        ...rawReport,
        clarityScore: clampPercent(rawReport.clarityScore),
        grammarScore: clampPercent(rawReport.grammarScore),
        naturalnessScore: clampPercent(rawReport.naturalnessScore),
        vocabularyScore: clampPercent(rawReport.vocabularyScore),
      };
    } catch (err) {
      fallbackNotice =
        err instanceof Error
          ? `Smart report model encountered an issue (${err.message}). Generated deterministic session summary.`
          : "Generated deterministic session summary.";
      report = {
        clarityScore: 76,
        grammarScore: 74,
        naturalnessScore: 72,
        vocabularyScore: 75,
        executiveSummary:
          spanishSupport || activeLevel === "A1" || activeLevel === "A2"
            ? `Completaste ${learnerTurns.length} turnos en "${session.scenario_title}". Tus respuestas quedaron guardadas en tu historial.`
            : `Completed ${learnerTurns.length} interactive turns in "${session.scenario_title}". Verify AI provider connectivity for full granular scoring.`,
        vocabularyUsedHighlights: ["status update", "technical context"],
        actionableImprovements: [
          {
            area: "Concise Engineering Framing",
            beforeExample: learnerTurns[0]?.content.slice(0, 120) ?? "Initial turn",
            afterExample:
              "Lead with the current status/impact first, then add implementation details.",
            whyItMatters:
              "Global engineering leads scan for blockers and user impact in the first sentence.",
          },
        ],
        cefrProgressNote: `Continue practicing ${session.module} scenarios and clearing your daily active SRS queue.`,
        extractedErrors: [],
      };
    }
  } else {
    fallbackNotice = `AI key (${providerStatus.missingEnvVar ?? "META_API_KEY"}) is unconfigured. Saved session using deterministic baseline metrics.`;
    report = {
      clarityScore: 75,
      grammarScore: 75,
      naturalnessScore: 73,
      vocabularyScore: 74,
      executiveSummary: `Session completed (${learnerTurns.length} turns). Configure META_API_KEY in .env.local to enable muse-spark-1.3 report evaluation.`,
      vocabularyUsedHighlights: ["engineering roleplay"],
      actionableImprovements: [
        {
          area: "AI Evaluation Setup",
          beforeExample: "Local preview run",
          afterExample: "Configure META_API_KEY in .env.local",
          whyItMatters:
            "Unlocks deep lexical, hedging, and false-friend diagnostics.",
        },
      ],
      cefrProgressNote: `Calibrated for ${activeLevel}.`,
      extractedErrors: [],
    };
  }

  const savedErrors = await persistExtractedErrorsToVault({
    supabase,
    errors: report.extractedErrors,
    sourceSessionId: session.id,
    defaultContext: session.scenario_title,
  });

  const { error: updateError } = await supabase
    .from("practice_sessions")
    .update({
      status: "completed",
      clarity_score: report.clarityScore,
      grammar_score: report.grammarScore,
      naturalness_score: report.naturalnessScore,
      vocabulary_score: report.vocabularyScore,
      duration_seconds: durationSeconds,
      completed_at: new Date().toISOString(),
      evaluation_report: {
        executiveSummary: report.executiveSummary,
        vocabularyUsedHighlights: report.vocabularyUsedHighlights,
        actionableImprovements: report.actionableImprovements,
        cefrProgressNote: report.cefrProgressNote,
      },
    })
    .eq("id", session.id)
    .eq("user_id", user.id);

  if (updateError) {
    return NextResponse.json(
      { error: `Failed to save session report: ${updateError.message}` },
      { status: 500 }
    );
  }

  const reward = await recordEngagementEvent({
    supabase,
    userId: user.id,
    action: "simulator_complete",
  });

  return NextResponse.json({
    report,
    savedErrors,
    reward,
    fallbackNotice,
  });
}
