import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  createSupabaseAdminClient,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { InternalPlacementSubmissionSchema } from "@/lib/validations/onboarding";
import {
  LlmPlacementEvaluationSchema,
  type LlmPlacementEvaluation,
} from "@/lib/validations/ai";
import { CEFR_LEVEL_META } from "@/lib/validations/domain";
import {
  reconcileCefrLevels,
  scoreObjectivePlacementItems,
  type ObjectiveScoreSummary,
} from "@/lib/onboarding/placement-items";
import { isolateUserLinguisticSample } from "@/lib/ai/guardrails";
import { checkAiProviderStatus, getLanguageModel } from "@/lib/ai/provider";
import { generateStrictStructuredObject } from "@/lib/ai/structured";
import { consumeUserDailyAiQuota } from "@/lib/ai/quota";
import { buildPlacementEvaluatorPrompt } from "@/lib/ai/prompts/placement";
import { computeErrorFingerprint } from "@/lib/srs/deduplication";
import { formatDbError } from "@/lib/api/db-error";

function buildDeterministicFallbackEvaluation(
  objective: ObjectiveScoreSummary,
  sanitizedSamples: readonly string[]
): LlmPlacementEvaluation {
  const combinedLength = sanitizedSamples.join(" ").trim().length;
  const writingEstimate = Math.min(
    95,
    Math.max(20, Math.round(objective.percentage * 0.85 + Math.min(15, combinedLength / 18)))
  );

  return {
    assignedLevel: objective.baselineLevel,
    writingScore: writingEstimate,
    grammarAccuracyScore: objective.percentage,
    technicalClarityScore: writingEstimate,
    rationaleEn: `Based on your progressive technical assessment (${objective.correctCount}/10 objective items, ${objective.percentage}% weighted score), your starting profile is calibrated at ${objective.baselineLevel}. Connect or verify your AI provider key to unlock deep LLM feedback on open responses.`,
    rationaleEs: `Según tu evaluación técnica progresiva (${objective.correctCount}/10 ítems objetivos, ${objective.percentage}% ponderado), tu nivel inicial quedó calibrado en ${objective.baselineLevel}. Configurá o verificá la API key de IA para habilitar el análisis detallado de respuestas abiertas.`,
    strengths: [
      `Completed ${objective.correctCount} of 10 progressive engineering items accurately.`,
      "Submitted both written engineering communication samples.",
    ],
    priorityFocusAreas: [
      `Consolidate ${objective.baselineLevel} functional grammar and status reporting.`,
      "Practice active daily scenarios in the Remote Work Simulator.",
    ],
    extractedErrors: [],
  };
}

export async function POST(request: Request) {
  if (!getSupabaseEnv().isConfigured || !isSupabaseAdminConfigured()) {
    return NextResponse.json(
      {
        error: "Server calibration persistence is not configured.",
      },
      { status: 503 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = InternalPlacementSubmissionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ??
          "Please complete all placement questions before submitting.",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  const input = parsed.data;

  const admin = createSupabaseAdminClient();

  // Ensure profile exists before referencing foreign keys in quota/assessments
  const { error: ensureProfileError } = await admin
    .from("profiles")
    .upsert({ id: user.id, dev_role: input.devRole }, { onConflict: "id" });

  if (ensureProfileError) {
    return NextResponse.json(
      { error: formatDbError("Failed to initialize profile", ensureProfileError) },
      { status: 500 }
    );
  }

  const objectiveSummary = scoreObjectivePlacementItems(input.objectiveAnswers);

  const openSample1 = isolateUserLinguisticSample(
    input.openResponses[0]?.responseText ?? "",
    "open1_standup_blocker"
  );
  const openSample2 = isolateUserLinguisticSample(
    input.openResponses[1]?.responseText ?? "",
    "open2_pr_tradeoff"
  );

  const secretsRedacted =
    openSample1.hasRedactions || openSample2.hasRedactions;

  const providerStatus = checkAiProviderStatus();
  let evaluationMode: "ai_smart" | "heuristic_fallback" = "ai_smart";
  let fallbackNotice: string | null = null;
  let evaluation: LlmPlacementEvaluation;

  if (providerStatus.configured) {
    const quota = await consumeUserDailyAiQuota(supabase, {
      tokensDelta: 950,
    });

    if (!quota.allowed) {
      return NextResponse.json(
        {
          error: `Daily AI quota reached (${quota.dailyLimit} requests/day). Your written answers are preserved—try again tomorrow or import an EF SET score.`,
        },
        { status: 429 }
      );
    }

    try {
      const model = getLanguageModel("smart");
      const { system, prompt } = buildPlacementEvaluatorPrompt({
        devRole: input.devRole,
        objectiveSummary,
        wrappedOpenResponse1: openSample1.wrappedSample,
        wrappedOpenResponse2: openSample2.wrappedSample,
      });

      const rawEval = await generateStrictStructuredObject({
        model,
        schema: LlmPlacementEvaluationSchema,
        schemaName: "CefrPlacementEvaluation",
        system,
        prompt,
        temperature: 0.2,
      });

      const reconciledLevel = reconcileCefrLevels(
        objectiveSummary.baselineLevel,
        rawEval.assignedLevel
      );

      evaluation = {
        ...rawEval,
        assignedLevel: reconciledLevel,
        writingScore: Math.max(0, Math.min(100, Math.round(rawEval.writingScore))),
        grammarAccuracyScore: Math.max(
          0,
          Math.min(100, Math.round(rawEval.grammarAccuracyScore))
        ),
        technicalClarityScore: Math.max(
          0,
          Math.min(100, Math.round(rawEval.technicalClarityScore))
        ),
      };
    } catch (aiError) {
      evaluationMode = "heuristic_fallback";
      fallbackNotice =
        aiError instanceof Error
          ? `External AI evaluation encountered a temporary error (${aiError.message}). Applied deterministic CEFR calibration so your progress was saved without data loss.`
          : "External AI evaluation was temporarily unavailable. Applied deterministic CEFR calibration.";
      evaluation = buildDeterministicFallbackEvaluation(objectiveSummary, [
        openSample1.sanitizedText,
        openSample2.sanitizedText,
      ]);
    }
  } else {
    evaluationMode = "heuristic_fallback";
    fallbackNotice = `AI key (${providerStatus.missingEnvVar ?? "META_API_KEY"}) is not set in .env.local yet. Used deterministic objective scoring (${objectiveSummary.baselineLevel}); you can re-run full AI evaluation anytime.`;
    evaluation = buildDeterministicFallbackEvaluation(objectiveSummary, [
      openSample1.sanitizedText,
      openSample2.sanitizedText,
    ]);
  }

  const finalLevel = evaluation.assignedLevel;
  const levelMeta = CEFR_LEVEL_META[finalLevel];
  const overallScore = Math.round(
    objectiveSummary.percentage * 0.55 + evaluation.writingScore * 0.45
  );

  // Persist final CEFR profile & scaffolding defaults via server-only admin client
  const { error: updateProfileError } = await admin
    .from("profiles")
    .update({
      dev_role: input.devRole,
      cefr_level: finalLevel,
      cefr_level_source: "placement_test",
      spanish_support_enabled: levelMeta.spanishScaffoldingDefault,
      tts_speed: levelMeta.defaultTtsSpeed,
      onboarding_completed: true,
    })
    .eq("id", user.id);

  if (updateProfileError) {
    return NextResponse.json(
      { error: formatDbError("Failed to save profile level", updateProfileError) },
      { status: 500 }
    );
  }

  // Seed Error Vault with semantically deduplicated errors from open responses
  let seededErrorsCount = 0;
  for (const errItem of evaluation.extractedErrors.slice(0, 5)) {
    const { normalizedPatternKey, fingerprint } = computeErrorFingerprint(
      errItem.category,
      errItem.patternKey
    );

    const { error: vaultError } = await supabase.rpc("upsert_error_vault_item", {
      p_pattern_key: normalizedPatternKey,
      p_fingerprint: fingerprint,
      p_category: errItem.category,
      p_original_phrase: errItem.originalPhrase.slice(0, 400),
      p_corrected_phrase: errItem.correctedPhrase.slice(0, 400),
      p_explanation: errItem.explanation.slice(0, 600),
      p_technical_context: errItem.technicalContext
        ? errItem.technicalContext.slice(0, 240)
        : "Internal Placement Test",
      p_source_session_id: null,
    });

    if (!vaultError) {
      seededErrorsCount += 1;
    }
  }

  const { data: assessment, error: insertAssessmentError } = await admin
    .from("cefr_assessments")
    .insert({
      user_id: user.id,
      source: "internal_placement",
      assigned_level: finalLevel,
      reading_score: objectiveSummary.percentage,
      listening_score: null,
      speaking_score: null,
      writing_score: evaluation.writingScore,
      overall_score: overallScore,
      summary_feedback: evaluation.rationaleEn,
      raw_payload: {
        evaluationMode,
        objectivePercentage: objectiveSummary.percentage,
        objectiveCorrectCount: objectiveSummary.correctCount,
        grammarAccuracyScore: evaluation.grammarAccuracyScore,
        technicalClarityScore: evaluation.technicalClarityScore,
        rationaleEn: evaluation.rationaleEn,
        rationaleEs: evaluation.rationaleEs,
        strengths: evaluation.strengths,
        priorityFocusAreas: evaluation.priorityFocusAreas,
        seededErrorsCount,
        secretsRedacted,
      },
    })
    .select("id")
    .single();

  if (insertAssessmentError) {
    return NextResponse.json(
      {
        error: `Failed to store placement record: ${insertAssessmentError.message}`,
      },
      { status: 500 }
    );
  }

  return NextResponse.json({
    assessmentId: assessment.id,
    assignedLevel: finalLevel,
    overallScore,
    objectiveScore: objectiveSummary.percentage,
    objectiveCorrectCount: objectiveSummary.correctCount,
    writingScore: evaluation.writingScore,
    grammarAccuracyScore: evaluation.grammarAccuracyScore,
    technicalClarityScore: evaluation.technicalClarityScore,
    rationaleEn: evaluation.rationaleEn,
    rationaleEs: evaluation.rationaleEs,
    strengths: evaluation.strengths,
    priorityFocusAreas: evaluation.priorityFocusAreas,
    seededErrorsCount,
    spanishSupportEnabled: levelMeta.spanishScaffoldingDefault,
    evaluationMode,
    fallbackNotice,
    secretsRedacted,
  });
}
