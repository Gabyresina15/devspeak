import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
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
import { checkAiProviderStatus, getLanguageModel } from "@/lib/ai/provider";
import { generateStrictStructuredObject } from "@/lib/ai/structured";
import { consumeUserDailyAiQuota } from "@/lib/ai/quota";
import { persistExtractedErrorsToVault } from "@/lib/srs/vault-service";
import { getNextCefrTarget } from "@/lib/dashboard/progression";
import { recordEngagementEvent } from "@/lib/engagement/service";

function clampScore(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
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
  let feedback: LlmAsyncWritingFeedback;
  let fallbackNotice: string | null = null;

  if (providerStatus.configured) {
    const quota = await consumeUserDailyAiQuota(supabase, {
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
- Tier (b) "seniorGlobalRewrite": Rewrite the message naturally as an experienced engineer in a top global distributed team (concise, high-signal, scannable, diplomatic).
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
      });

      feedback = {
        ...rawResult,
        clarityScore: clampScore(rawResult.clarityScore),
        grammarScore: clampScore(rawResult.grammarScore),
        naturalnessScore: clampScore(rawResult.naturalnessScore),
        vocabularyScore: clampScore(rawResult.vocabularyScore),
      };
    } catch (err) {
      fallbackNotice =
        err instanceof Error
          ? `AI evaluation encountered a temporary error (${err.message}). Preserved your draft and returned baseline structure review.`
          : "AI evaluation temporarily unavailable. Preserved your draft.";
      feedback = {
        minimalGrammarCorrection: isolated.sanitizedText,
        seniorGlobalRewrite: isolated.sanitizedText,
        keyChangesExplanation: [
          {
            changeTitle: "Resilient Offline Fallback",
            originalSegment: "External AI endpoint unreachable",
            upgradedSegment: "Verify META_API_KEY and retry evaluation",
            rationale:
              "Your written draft was safely preserved without data loss.",
          },
        ],
        toneAndImpactSummary:
          "Draft stored safely. Retry once the external AI provider is reachable for full 3-tier rewrite analysis.",
        clarityScore: 75,
        grammarScore: 75,
        naturalnessScore: 72,
        vocabularyScore: 74,
        workChunks: [
          {
            phrase: "Quick heads-up on the rollout timeline...",
            targetCefr: iPlusOneLevel,
            usageNote: "Proactive opener for async Slack/PR risk updates.",
          },
        ],
        scaffolding: null,
        extractedErrors: [],
      };
    }
  } else {
    fallbackNotice = `AI key (${providerStatus.missingEnvVar ?? "META_API_KEY"}) is not set in .env.local yet. Showing offline preview response.`;
    feedback = {
      minimalGrammarCorrection: isolated.sanitizedText,
      seniorGlobalRewrite: isolated.sanitizedText,
      keyChangesExplanation: [
        {
          changeTitle: "Enable Meta Muse Smart Tier",
          originalSegment: "META_API_KEY unconfigured",
          upgradedSegment: "Configure META_API_KEY in .env.local",
          rationale:
            "Activates muse-spark-1.3 3-layer grammatical fix, senior global rewrite, and Error Vault extraction.",
        },
      ],
      toneAndImpactSummary:
        "Configure META_API_KEY in .env.local to unlock live 3-tier async engineering rewrites.",
      clarityScore: 75,
      grammarScore: 75,
      naturalnessScore: 75,
      vocabularyScore: 75,
      workChunks: [
        {
          phrase: "Could we align on the trade-offs before merging?",
          targetCefr: iPlusOneLevel,
          usageNote: "Collaborative async call-to-action for PR reviews and RFCs.",
        },
      ],
      scaffolding: null,
      extractedErrors: [],
    };
  }

  // Persist completed async session + turn + extracted errors
  const { data: session } = await supabase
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

  if (session) {
    await supabase.from("session_turns").insert({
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
  }

  const savedErrors = await persistExtractedErrorsToVault({
    supabase,
    errors: feedback.extractedErrors,
    sourceSessionId: session?.id ?? null,
    defaultContext: scenarioTitle,
  });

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
