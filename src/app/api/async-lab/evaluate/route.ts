import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  createSupabaseAdminClient,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { AsyncEvaluateSchema } from "@/lib/validations/practice";
import {
  LlmAsyncWritingFeedbackSchema,
  type LlmAsyncWritingFeedback,
} from "@/lib/validations/ai";
import { getAsyncWritingTemplates } from "@/lib/async-lab/templates";
import {
  IMMUTABLE_SECURITY_GUARDRAIL,
  isolateUserLinguisticSample,
} from "@/lib/ai/guardrails";
import { buildAdaptiveSystemPrompt, getCefrBand } from "@/lib/ai/cefr-matrix";
import { canonicalizeScoreGroup } from "@/lib/ai/score-scale";
import { checkAiProviderStatus, getLanguageModel } from "@/lib/ai/provider";
import {
  EVALUATION_LLM_TIMEOUT_MS,
  generateStrictStructuredObject,
} from "@/lib/ai/structured";
import { consumeUserDailyAiQuota } from "@/lib/ai/quota";
import { persistExtractedErrorsToVault } from "@/lib/srs/vault-service";
import { getNextCefrTarget } from "@/lib/dashboard/progression";
import { recordEngagementEvent } from "@/lib/engagement/service";

// 90s model timeout, plus one repair retry, plus persistence margin. Below Vercel's 300s cap.
export const maxDuration = 210;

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

  const parsed = AsyncEvaluateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid async draft." },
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

  const templates = getAsyncWritingTemplates(profile.dev_role);
  const template =
    templates.find((t) => t.id === input.templateId) ?? templates[0];
  const scenarioTitle = template?.title ?? "Async Engineering Draft";

  const isolated = isolateUserLinguisticSample(
    input.draftText,
    `async_${input.module}`
  );

  const band = getCefrBand(profile.cefr_level);
  const iPlusOneLevel = getNextCefrTarget(profile.cefr_level) ?? "C2";
  const requiresScaffolding =
    band === "foundation" ||
    profile.spanish_support_enabled ||
    input.explicitHintRequested;

  const providerStatus = checkAiProviderStatus();
  if (!providerStatus.configured) {
    return NextResponse.json(
      {
        error:
          "AI async writing evaluator is currently unavailable. Your draft remains intact — please retry shortly.",
        retryable: true,
      },
      { status: 503 }
    );
  }

  const quota = await consumeUserDailyAiQuota(user.id, {
    tokensDelta: 950,
  });

  if (!quota.allowed) {
    return NextResponse.json(
      {
        error: `Daily AI quota reached (${quota.dailyLimit}/day). Your draft remains safely in the editor.`,
      },
      { status: 429 }
    );
  }

  let feedback: LlmAsyncWritingFeedback;
  const fallbackNotice: string | null = null;

  try {
    const model = getLanguageModel("smart");
    const system = buildAdaptiveSystemPrompt({
      level: profile.cefr_level,
      devRole: profile.dev_role,
      immutableGuardrail: IMMUTABLE_SECURITY_GUARDRAIL,
      spanishSupportOverride: profile.spanish_support_enabled,
      explicitHintRequested: input.explicitHintRequested,
      taskInstructions: `
TASK: Evaluate an asynchronous written engineering artifact (${input.module} — "${scenarioTitle}") and return 3-TIER STRUCTURED FEEDBACK:
- Tier (a) "minimalGrammarCorrection": Fix ONLY grammar, tense, preposition, and spelling errors while preserving the learner's original voice and layout.
- Tier (b) "seniorGlobalRewrite": Rewrite the message naturally as an experienced engineer in a top global distributed team (concise, high-signal, scannable, diplomatic). Do not add facts, ticket IDs, metrics, names, dates, or commitments that are not present in the learner draft.
- Score clarityScore, grammarScore, naturalnessScore, and vocabularyScore as integers from 0 to 100. Never use a 0-10 scale.
- Tier (c) "keyChangesExplanation": List 2 to 5 concrete high-leverage deltas explaining WHY each upgrade improves clarity, tone, or precision.
- "workChunks": Extract 2 to 3 reusable Krashen i+1 Work Chunks calibrated at CEFR ${iPlusOneLevel} from your senior rewrite.
${
  requiresScaffolding
    ? 'Include "scaffolding" with reusable phrases/keywords for their next draft.'
    : 'Set "scaffolding" to null.'
}
Extract real mistakes into "extractedErrors" using canonical snake_case patternKey identifiers.`,
    });

    const rawResult = await generateStrictStructuredObject({
      model,
      schema: LlmAsyncWritingFeedbackSchema,
      schemaName: "AsyncThreeTierFeedback",
      system,
      prompt: `SCENARIO: ${template?.scenarioEn ?? scenarioTitle}\n\nLEARNER DRAFT:\n${isolated.wrappedSample}`,
      temperature: 0.25,
      timeoutMs: EVALUATION_LLM_TIMEOUT_MS,
    });

    feedback = {
      ...rawResult,
      ...canonicalizeScoreGroup({
        clarityScore: rawResult.clarityScore,
        grammarScore: rawResult.grammarScore,
        naturalnessScore: rawResult.naturalnessScore,
        vocabularyScore: rawResult.vocabularyScore,
      }),
    };
  } catch (err) {
    console.error("[async-lab/evaluate] AI evaluation failed:", err);
    return NextResponse.json(
      {
        error:
          "AI writing evaluation failed temporarily. No fabricated scores were saved and your draft remains intact — please retry.",
        retryable: true,
      },
      { status: 503 }
    );
  }

  // Persist completed async session + turn + extracted errors via server-only admin client
  const admin = createSupabaseAdminClient();
  const { data: session, error: sessionError } = await admin
    .from("practice_sessions")
    .insert({
      user_id: user.id,
      module: input.module,
      cefr_level_at_session: profile.cefr_level,
      dev_role_at_session: profile.dev_role,
      scenario_title: scenarioTitle,
      scenario_prompt: { templateId: input.templateId },
      status: "completed",
      clarity_score: feedback.clarityScore,
      grammar_score: feedback.grammarScore,
      naturalness_score: feedback.naturalnessScore,
      vocabulary_score: feedback.vocabularyScore,
      completed_at: new Date().toISOString(),
      evaluation_report: {
        toneAndImpactSummary: feedback.toneAndImpactSummary,
        minimalGrammarCorrection: feedback.minimalGrammarCorrection,
        seniorGlobalRewrite: feedback.seniorGlobalRewrite,
        keyChangesExplanation: feedback.keyChangesExplanation,
      },
    })
    .select("id")
    .single();

  if (sessionError || !session) {
    return NextResponse.json(
      { error: "Could not save your writing evaluation. Please retry." },
      { status: 500 }
    );
  }

  const { error: turnError } = await admin.from("session_turns").insert({
    session_id: session.id,
    user_id: user.id,
    turn_index: 0,
    actor: "user",
    input_modality: "text",
    content: isolated.sanitizedText,
    structured_feedback: {
      minimalGrammarCorrection: feedback.minimalGrammarCorrection,
      seniorGlobalRewrite: feedback.seniorGlobalRewrite,
      keyChangesCount: feedback.keyChangesExplanation.length,
    },
  });

  if (turnError) {
    console.error("[async-lab/evaluate] Turn insert error:", turnError);
    const { error: cleanupError } = await admin
      .from("practice_sessions")
      .delete()
      .eq("id", session.id)
      .eq("user_id", user.id);
    if (cleanupError) {
      console.error(
        "[async-lab/evaluate] Failed to delete orphan session after turn insert error:",
        cleanupError
      );
    }
    return NextResponse.json(
      { error: "Could not save your writing submission. Please retry." },
      { status: 500 }
    );
  }

  let savedErrors;
  try {
    savedErrors = await persistExtractedErrorsToVault({
      adminSupabase: admin,
      userId: user.id,
      errors: feedback.extractedErrors,
      sourceSessionId: session.id,
      defaultContext: scenarioTitle,
    });
  } catch (vaultErr) {
    console.error("[async-lab/evaluate] Vault persistence failed:", vaultErr);
    return NextResponse.json(
      { error: "Could not save extracted errors to Error Vault. Please retry." },
      { status: 500 }
    );
  }

  const reward = await recordEngagementEvent({
    supabase,
    userId: user.id,
    action: "async_evaluate",
    autonomousResolution: input.highestHintTierUsed < 3,
  });

  return NextResponse.json({
    feedback,
    savedErrors,
    reward,
    secretsRedacted: isolated.hasRedactions,
    fallbackNotice,
  });
}
