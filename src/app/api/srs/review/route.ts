import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { SrsReviewSubmissionSchema } from "@/lib/validations/srs";
import { LlmSrsGradeSchema } from "@/lib/validations/ai";
import {
  buildTechnicalCloze,
  scoreDeterministicSrsAttempt,
} from "@/lib/srs/exercises";
import {
  clampSrsGrade,
  type SrsGrade,
} from "@/lib/srs/scheduler";
import { calculateNextFsrsState } from "@/lib/srs/fsrs";
import { recordEngagementEvent } from "@/lib/engagement/service";
import {
  IMMUTABLE_SECURITY_GUARDRAIL,
  isolateUserLinguisticSample,
} from "@/lib/ai/guardrails";
import { buildAdaptiveSystemPrompt } from "@/lib/ai/cefr-matrix";
import { checkAiProviderStatus, getLanguageModel } from "@/lib/ai/provider";
import { generateStrictStructuredObject } from "@/lib/ai/structured";
import { consumeUserDailyAiQuota } from "@/lib/ai/quota";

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

  const parsed = SrsReviewSubmissionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid SRS payload." },
      { status: 400 }
    );
  }

  const input = parsed.data;

  const [itemRes, profileRes] = await Promise.all([
    supabase
      .from("error_vault_items")
      .select("*")
      .eq("id", input.itemId)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("profiles")
      .select("cefr_level, dev_role, spanish_support_enabled")
      .eq("id", user.id)
      .maybeSingle(),
  ]);

  const item = itemRes.data;
  if (!item) {
    return NextResponse.json(
      { error: "Error Vault item not found." },
      { status: 404 }
    );
  }

  const cefrLevel = profileRes.data?.cefr_level ?? "B1";
  const devRole = profileRes.data?.dev_role ?? "full_stack";
  const spanishSupport = profileRes.data?.spanish_support_enabled ?? false;

  const isolated = isolateUserLinguisticSample(
    input.userAnswer,
    "srs_active_recall"
  );

  const clozeMeta =
    input.exerciseType === "cloze_technical"
      ? buildTechnicalCloze(item.original_phrase, item.corrected_phrase)
      : null;

  const deterministic = scoreDeterministicSrsAttempt({
    userAnswer: isolated.sanitizedText,
    correctedPhrase: item.corrected_phrase,
    originalPhrase: item.original_phrase,
    maskedTarget: clozeMeta?.maskedTarget ?? null,
    usedHint: input.usedHint,
  });

  let finalGrade: SrsGrade = deterministic.grade;
  let feedbackText = deterministic.feedback;
  let gradingSource: "exact_match" | "ai_fast" | "heuristic_fallback" =
    "exact_match";

  if (!deterministic.isConfidentExactMatch) {
    const aiStatus = checkAiProviderStatus();
    if (aiStatus.configured) {
      const quota = await consumeUserDailyAiQuota(supabase, {
        tokensDelta: 350,
      });

      if (quota.allowed) {
        try {
          const model = getLanguageModel("fast");
          const system = buildAdaptiveSystemPrompt({
            level: cefrLevel,
            devRole,
            immutableGuardrail: IMMUTABLE_SECURITY_GUARDRAIL,
            spanishSupportOverride: spanishSupport,
            taskInstructions: `
TASK: Grade a learner's active Spaced Repetition recall response on a 0-5 SM-2 scale.
- Target linguistic pattern_key: "${item.pattern_key}" (${item.category})
- Original faulty phrase to avoid: "${item.original_phrase}"
- Canonical corrected phrase: "${item.corrected_phrase}"
- Rule / explanation: "${item.explanation}"
- Exercise type: "${input.exerciseType}" (Prompt shown: "${input.promptShown}")
If the learner wrote a valid, grammatically sound alternative technical phrasing that avoids the faulty pattern (or correctly typed the missing cloze words), award 4 or 5. If they repeated the old mistake, award 1.`,
          });

          const llmGrade = await generateStrictStructuredObject({
            model,
            schema: LlmSrsGradeSchema,
            schemaName: "SrsActiveRecallEvaluation",
            system,
            prompt: `Evaluate this learner SRS attempt:\n${isolated.wrappedSample}`,
            temperature: 0.1,
          });

          const rawClamped = clampSrsGrade(llmGrade.grade);
          finalGrade = input.usedHint
            ? (Math.min(3, rawClamped) as SrsGrade)
            : rawClamped;
          feedbackText = llmGrade.feedback;
          gradingSource = "ai_fast";
        } catch {
          gradingSource = "heuristic_fallback";
        }
      } else {
        gradingSource = "heuristic_fallback";
      }
    } else {
      gradingSource = "heuristic_fallback";
    }
  }

  const scheduleUpdate = calculateNextFsrsState(
    {
      stabilityDays: Number(item.fsrs_stability ?? 0),
      difficulty: Number(item.fsrs_difficulty ?? 5.5),
      intervalDays: item.interval_days,
      repetitions: item.repetitions,
      lapses: item.lapses,
      recurrenceCount: item.recurrence_count,
      hypercorrectionCount: item.hypercorrection_count ?? 0,
      lastReviewedAtIso: item.last_reviewed_at,
    },
    finalGrade,
    input.confidence
  );

  const nowIso = new Date().toISOString();

  let { error: updateError } = await supabase
    .from("error_vault_items")
    .update({
      ease_factor: scheduleUpdate.easeFactorCompat,
      fsrs_stability: scheduleUpdate.stabilityDays,
      fsrs_difficulty: scheduleUpdate.difficulty,
      hypercorrection_count: scheduleUpdate.hypercorrectionCount,
      interval_days: scheduleUpdate.intervalDays,
      repetitions: scheduleUpdate.repetitions,
      lapses: scheduleUpdate.lapses,
      is_mastered: scheduleUpdate.isMastered,
      next_review_at: scheduleUpdate.nextReviewAt,
      last_reviewed_at: nowIso,
    })
    .eq("id", item.id)
    .eq("user_id", user.id);

  // Backward-compatible fallback if 0009 hasn't been applied on a local DB yet
  if (updateError) {
    const fallbackRes = await supabase
      .from("error_vault_items")
      .update({
        ease_factor: scheduleUpdate.easeFactorCompat,
        interval_days: scheduleUpdate.intervalDays,
        repetitions: scheduleUpdate.repetitions,
        lapses: scheduleUpdate.lapses,
        is_mastered: scheduleUpdate.isMastered,
        next_review_at: scheduleUpdate.nextReviewAt,
        last_reviewed_at: nowIso,
      })
      .eq("id", item.id)
      .eq("user_id", user.id);
    updateError = fallbackRes.error;
  }

  if (updateError) {
    return NextResponse.json(
      { error: `Failed to update SRS schedule: ${updateError.message}` },
      { status: 500 }
    );
  }

  const { error: logErr } = await supabase.from("srs_review_logs").insert({
    item_id: item.id,
    user_id: user.id,
    exercise_type: input.exerciseType,
    prompt_shown: input.promptShown.slice(0, 800),
    user_answer: isolated.sanitizedText.slice(0, 600),
    grade: finalGrade,
    feedback: feedbackText.slice(0, 600),
    previous_interval: item.interval_days,
    new_interval: scheduleUpdate.intervalDays,
    new_ease_factor: scheduleUpdate.easeFactorCompat,
    confidence_level: input.confidence,
    triggered_hypercorrection: scheduleUpdate.triggeredHypercorrection,
  });

  if (logErr) {
    await supabase.from("srs_review_logs").insert({
      item_id: item.id,
      user_id: user.id,
      exercise_type: input.exerciseType,
      prompt_shown: input.promptShown.slice(0, 800),
      user_answer: isolated.sanitizedText.slice(0, 600),
      grade: finalGrade,
      feedback: feedbackText.slice(0, 600),
      previous_interval: item.interval_days,
      new_interval: scheduleUpdate.intervalDays,
      new_ease_factor: scheduleUpdate.easeFactorCompat,
    });
  }

  const reward = await recordEngagementEvent({
    supabase,
    userId: user.id,
    action: "srs_review",
    highAccuracy: finalGrade >= 4 && input.confidence === "confident",
    passedFalseFriend: item.category === "false_friend" && finalGrade >= 4,
  });

  return NextResponse.json({
    itemId: item.id,
    grade: finalGrade,
    passed: finalGrade >= 3,
    confidence: input.confidence,
    triggeredHypercorrection: scheduleUpdate.triggeredHypercorrection,
    requeueInSession: scheduleUpdate.requeueInSession,
    fsrsStabilityDays: scheduleUpdate.stabilityDays,
    fsrsDifficulty: scheduleUpdate.difficulty,
    retrievabilityPercent: Math.round(
      scheduleUpdate.retrievabilityBeforeReview * 100
    ),
    feedback: feedbackText,
    correctedPhrase: item.corrected_phrase,
    explanation: item.explanation,
    previousIntervalDays: item.interval_days,
    newIntervalDays: scheduleUpdate.intervalDays,
    newEaseFactor: scheduleUpdate.easeFactorCompat,
    nextReviewAt: scheduleUpdate.nextReviewAt,
    isMastered: scheduleUpdate.isMastered,
    gradingSource,
    currentStreak: reward.currentStreak,
    reward,
  });
}
