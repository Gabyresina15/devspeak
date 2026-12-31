import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  createSupabaseAdminClient,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";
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
import {
  EVALUATION_LLM_TIMEOUT_MS,
  generateStrictStructuredObject,
} from "@/lib/ai/structured";
import { consumeUserDailyAiQuota } from "@/lib/ai/quota";
import { persistExtractedErrorsToVault } from "@/lib/srs/vault-service";
import { recordEngagementEvent } from "@/lib/engagement/service";

// 90s model timeout, plus one repair retry, plus persistence margin. Below Vercel's 300s cap.
export const maxDuration = 210;

function clampPercent(val: number): number {
  return Math.max(0, Math.min(100, Math.round(val)));
}

export async function POST(request: Request) {
  if (!getSupabaseEnv().isConfigured || !isSupabaseAdminConfigured()) {
    return NextResponse.json(
      { error: "Server session persistence is not configured." },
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

  if (session.status !== "active") {
    return NextResponse.json(
      { error: "This simulation session is already completed." },
      { status: 409 }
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
  if (!providerStatus.configured) {
    return NextResponse.json(
      {
        error:
          "AI evaluation service is currently unavailable. Your session stays active — please retry in a moment.",
        retryable: true,
      },
      { status: 503 }
    );
  }

  const quota = await consumeUserDailyAiQuota(user.id, {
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

  let report: LlmSessionReport;
  const fallbackNotice: string | null = null;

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
      timeoutMs: EVALUATION_LLM_TIMEOUT_MS,
    });

    report = {
      ...rawReport,
      clarityScore: clampPercent(rawReport.clarityScore),
      grammarScore: clampPercent(rawReport.grammarScore),
      naturalnessScore: clampPercent(rawReport.naturalnessScore),
      vocabularyScore: clampPercent(rawReport.vocabularyScore),
    };
  } catch (err) {
    console.error("[simulator/complete] AI report generation failed:", err);
    return NextResponse.json(
      {
        error:
          "AI evaluation failed temporarily. No fabricated scores were saved and your session remains active — please retry.",
        retryable: true,
      },
      { status: 503 }
    );
  }

  const admin = createSupabaseAdminClient();
  let savedErrors;
  try {
    savedErrors = await persistExtractedErrorsToVault({
      adminSupabase: admin,
      userId: user.id,
      errors: report.extractedErrors,
      sourceSessionId: session.id,
      defaultContext: session.scenario_title,
    });
  } catch (vaultErr) {
    console.error("[simulator/complete] Vault persistence failed:", vaultErr);
    return NextResponse.json(
      { error: "Could not save extracted errors to Error Vault. Please retry." },
      { status: 500 }
    );
  }

  const { data: updatedSession, error: updateError } = await admin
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
    .eq("user_id", user.id)
    .eq("status", "active")
    .select("id")
    .maybeSingle();

  if (updateError) {
    return NextResponse.json(
      { error: "Failed to save session report. Please retry." },
      { status: 500 }
    );
  }

  if (!updatedSession) {
    return NextResponse.json(
      { error: "This simulation session was already completed." },
      { status: 409 }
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
