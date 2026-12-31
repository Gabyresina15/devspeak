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
} from "@/lib/onboarding/placement-items";
import { isolateUserLinguisticSample } from "@/lib/ai/guardrails";
import { checkAiProviderStatus, getLanguageModel } from "@/lib/ai/provider";
import {
  EVALUATION_LLM_TIMEOUT_MS,
  generateStrictStructuredObject,
} from "@/lib/ai/structured";
import { consumeUserDailyAiQuota } from "@/lib/ai/quota";
import { buildPlacementEvaluatorPrompt } from "@/lib/ai/prompts/placement";
import { computeErrorFingerprint } from "@/lib/srs/deduplication";
import { formatDbError } from "@/lib/api/db-error";

// 90s model timeout, plus one repair retry, plus persistence margin. Below Vercel's 300s cap.
export const maxDuration = 210;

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

  const { data: existingProfile, error: readProfileError } = await supabase
    .from("profiles")
    .select("id, cefr_level, cefr_level_source")
    .eq("id", user.id)
    .maybeSingle();

  if (readProfileError) {
    return NextResponse.json(
      { error: formatDbError("Failed to read profile", readProfileError) },
      { status: 500 }
    );
  }

  // Ensure profile exists before referencing foreign keys in quota/assessments
  if (!existingProfile) {
    const { error: ensureProfileError } = await admin
      .from("profiles")
      .insert({ id: user.id, dev_role: input.devRole });

    if (ensureProfileError) {
      return NextResponse.json(
        {
          error: formatDbError(
            "Failed to initialize profile",
            ensureProfileError
          ),
        },
        { status: 500 }
      );
    }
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
  if (!providerStatus.configured) {
    return NextResponse.json(
      {
        error:
          "AI placement evaluator is currently unavailable. Your answers remain intact — please retry in a moment.",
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
        error: `Daily AI quota reached (${quota.dailyLimit} requests/day). Your written answers are preserved—try again tomorrow or import an EF SET score.`,
      },
      { status: 429 }
    );
  }

  const evaluationMode = "ai_smart" as const;
  const fallbackNotice: string | null = null;
  let evaluation: LlmPlacementEvaluation;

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
      timeoutMs: EVALUATION_LLM_TIMEOUT_MS,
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
    console.error("[onboarding/placement] AI evaluation failed:", aiError);
    return NextResponse.json(
      {
        error:
          "AI placement evaluation failed temporarily. No heuristic level was saved and your answers remain intact — please retry.",
        retryable: true,
      },
      { status: 503 }
    );
  }

  const finalLevel = evaluation.assignedLevel;
  const levelMeta = CEFR_LEVEL_META[finalLevel];
  const overallScore = Math.round(
    objectiveSummary.percentage * 0.55 + evaluation.writingScore * 0.45
  );

  // Persist final CEFR profile & scaffolding defaults via server-only admin client.
  // Never overwrite an exam-verified CEFR level during placement recalibration.
  const isAlreadyExamVerified =
    existingProfile?.cefr_level_source === "verified_exam";

  let persistedLevel = finalLevel;

  if (isAlreadyExamVerified) {
    persistedLevel = existingProfile.cefr_level ?? finalLevel;
    const { error: updateTrackError } = await admin
      .from("profiles")
      .update({
        dev_role: input.devRole,
        onboarding_completed: true,
      })
      .eq("id", user.id);

    if (updateTrackError) {
      return NextResponse.json(
        {
          error: formatDbError(
            "Failed to update profile track",
            updateTrackError
          ),
        },
        { status: 500 }
      );
    }
  } else {
    const { data: updatedProfile, error: updateProfileError } = await admin
      .from("profiles")
      .update({
        dev_role: input.devRole,
        cefr_level: finalLevel,
        cefr_level_source: "placement_test",
        spanish_support_enabled: levelMeta.spanishScaffoldingDefault,
        tts_speed: levelMeta.defaultTtsSpeed,
        onboarding_completed: true,
      })
      .eq("id", user.id)
      .neq("cefr_level_source", "verified_exam")
      .select("cefr_level")
      .maybeSingle();

    if (updateProfileError) {
      return NextResponse.json(
        {
          error: formatDbError(
            "Failed to save profile level",
            updateProfileError
          ),
        },
        { status: 500 }
      );
    }

    if (updatedProfile?.cefr_level) {
      persistedLevel = updatedProfile.cefr_level;
    } else {
      // Lost race against a concurrent official exam certification: read and return the verified level
      const { data: latestProfile, error: latestError } = await admin
        .from("profiles")
        .select("cefr_level")
        .eq("id", user.id)
        .maybeSingle();

      if (latestError) {
        return NextResponse.json(
          {
            error: formatDbError(
              "Failed to read persisted profile level",
              latestError
            ),
          },
          { status: 500 }
        );
      }

      persistedLevel =
        latestProfile?.cefr_level ?? existingProfile?.cefr_level ?? finalLevel;
    }
  }

  // Seed Error Vault via server-only admin RPC and propagate any persistence error
  let seededErrorsCount = 0;
  for (const errItem of evaluation.extractedErrors.slice(0, 5)) {
    const { normalizedPatternKey, fingerprint } = computeErrorFingerprint(
      errItem.category,
      errItem.patternKey
    );

    const { data: vaultRow, error: vaultError } = await admin.rpc(
      "upsert_error_vault_item_server",
      {
        p_user_id: user.id,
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
      }
    );

    if (vaultError || !vaultRow) {
      console.error(
        "[onboarding/placement] upsert_error_vault_item_server failed:",
        vaultError ?? "Empty RPC response"
      );
      return NextResponse.json(
        { error: "Failed to persist placement errors to Error Vault. Please retry." },
        { status: 500 }
      );
    }

    seededErrorsCount += 1;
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

  const persistedLevelMeta = CEFR_LEVEL_META[persistedLevel];

  return NextResponse.json({
    assessmentId: assessment.id,
    assignedLevel: persistedLevel,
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
    spanishSupportEnabled: persistedLevelMeta.spanishScaffoldingDefault,
    evaluationMode,
    fallbackNotice,
    secretsRedacted,
  });
}
