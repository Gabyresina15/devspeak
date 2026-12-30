import type { ConfidenceLevel } from "@/types/database";
import { clampSrsGrade, type SrsGrade } from "@/lib/srs/scheduler";

/**
 * FSRS-4.5 DSR (Difficulty, Stability, Retrievability) + Metacognitive
 * Confidence & Hypercorrection Engine (Metcalfe, 2017):
 *
 * - Power-law forgetting curve: R(t, S) = (1 + (19/81) * (t / S)) ^ (-0.5)
 *   Notice that at t = S days, R(S, S) = (100/81)^(-0.5) = 9/10 = 0.90
 *   (exact 90% target retention).
 * - Mean-reverting Difficulty D in [1.0, 10.0] eliminates SM-2 "Ease Hell".
 * - Late successful recalls (t > S -> lower R) earn larger Stability gains
 *   than premature cramming (true spacing effect).
 * - Confidence-Based Assessment (CBA):
 *   * Passing on a "guess" downgrades FSRS rating to Hard so lucky guesses
 *     do not inflate stability.
 *   * Failing when "confident" triggers `triggeredHypercorrection = true`
 *     (expectation-violation attentional spike) and queues immediate
 *     intra-session repair (`requeueInSession = true`).
 */

const FSRS_FACTOR = 19 / 81;
const FSRS_DECAY = -0.5;
const MS_PER_DAY = 86_400_000;

export type FsrsRating = 1 | 2 | 3 | 4; // 1=Again, 2=Hard, 3=Good, 4=Easy

export interface FsrsMemoryInput {
  stabilityDays: number;
  difficulty: number;
  intervalDays: number;
  repetitions: number;
  lapses: number;
  recurrenceCount: number;
  hypercorrectionCount: number;
  lastReviewedAtIso: string | null;
}

export interface FsrsScheduleResult {
  stabilityDays: number;
  difficulty: number;
  easeFactorCompat: number;
  intervalDays: number;
  repetitions: number;
  lapses: number;
  retrievabilityBeforeReview: number;
  effectiveRating: FsrsRating;
  triggeredHypercorrection: boolean;
  hypercorrectionCount: number;
  requeueInSession: boolean;
  isMastered: boolean;
  nextReviewAt: string;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Computes predicted recall probability R in (0, 1] after `elapsedDays`
 * for a memory trace with `stabilityDays` (time to 90% recall).
 */
export function computeFsrsRetrievability(
  elapsedDays: number,
  stabilityDays: number
): number {
  if (stabilityDays <= 0 || elapsedDays <= 0) return 1;
  const r = Math.pow(1 + FSRS_FACTOR * (elapsedDays / stabilityDays), FSRS_DECAY);
  return Number(clamp(r, 0.01, 1).toFixed(4));
}

/**
 * Converts Stability S into optimal integer interval days for `desiredRetention` (default 0.90).
 */
export function intervalFromStability(
  stabilityDays: number,
  desiredRetention: number = 0.9
): number {
  const safeRetention = clamp(desiredRetention, 0.75, 0.97);
  const raw =
    (stabilityDays / FSRS_FACTOR) *
    (Math.pow(safeRetention, 1 / FSRS_DECAY) - 1);
  return Math.max(1, Math.round(raw));
}

function mapGradeAndConfidenceToFsrsRating(
  grade: SrsGrade,
  confidence: ConfidenceLevel
): FsrsRating {
  if (grade < 3) return 1; // Again / Lapse
  if (confidence === "guess") return 2; // Lucky guess -> cap as Hard
  if (grade === 3 || confidence === "unsure") return 2; // Hard
  if (grade === 5 && confidence === "confident") return 4; // Easy
  return 3; // Good
}

function initialStabilityForRating(
  rating: FsrsRating,
  recurrenceCount: number
): number {
  const baseByRating: Record<FsrsRating, number> = {
    1: 0.6,
    2: 1.4,
    3: 3.2,
    4: 6.5,
  };
  const dampener = recurrenceCount >= 3 ? 0.8 : 1.0;
  return Number((baseByRating[rating] * dampener).toFixed(3));
}

function initialDifficultyForRating(
  rating: FsrsRating,
  recurrenceCount: number
): number {
  const base = 7.2 - (rating - 1) * 1.1 + Math.min(1.5, (recurrenceCount - 1) * 0.35);
  return Number(clamp(base, 1.0, 10.0).toFixed(2));
}

function difficultyToCompatEaseFactor(difficulty: number): number {
  // Smooth inverse mapping D in [1..10] -> legacy EF in [1.35..3.15] for UI/DB compat
  const ef = 3.35 - difficulty * 0.2;
  return Number(clamp(ef, 1.3, 3.3).toFixed(2));
}

export function calculateNextFsrsState(
  input: FsrsMemoryInput,
  rawGrade: number,
  confidence: ConfidenceLevel = "confident",
  referenceDate: Date = new Date(),
  desiredRetention: number = 0.9
): FsrsScheduleResult {
  const grade = clampSrsGrade(rawGrade);
  const rating = mapGradeAndConfidenceToFsrsRating(grade, confidence);

  const priorStability =
    input.stabilityDays > 0
      ? input.stabilityDays
      : input.intervalDays > 0
        ? input.intervalDays
        : 0;

  const elapsedDays =
    input.lastReviewedAtIso !== null
      ? Math.max(
          0,
          (referenceDate.getTime() - new Date(input.lastReviewedAtIso).getTime()) /
            MS_PER_DAY
        )
      : Math.max(0, input.intervalDays);

  const retrievability =
    priorStability > 0
      ? computeFsrsRetrievability(Math.max(0.25, elapsedDays), priorStability)
      : 0.9;

  const triggeredHypercorrection = rating === 1 && confidence === "confident";
  const nextHypercorrectionCount =
    input.hypercorrectionCount + (triggeredHypercorrection ? 1 : 0);

  // Mean-reverting Difficulty update (eliminates permanent "Ease Hell")
  const anchorD0Good = initialDifficultyForRating(3, input.recurrenceCount);
  const rawDifficulty =
    priorStability <= 0
      ? initialDifficultyForRating(rating, input.recurrenceCount)
      : 0.15 * anchorD0Good +
        0.85 * (clamp(input.difficulty || 5.5, 1, 10) - 0.85 * (rating - 3));
  const nextDifficulty = Number(clamp(rawDifficulty, 1.0, 10.0).toFixed(2));

  // Case A: Lapse (Again) -> Re-queue inside current session + short post-lapse stability
  if (rating === 1) {
    const postLapseStability =
      priorStability <= 0
        ? initialStabilityForRating(1, input.recurrenceCount)
        : Number(
            clamp(
              Math.min(
                priorStability * 0.35,
                1.5 *
                  Math.pow(nextDifficulty, -0.4) *
                  Math.pow(priorStability, 0.25)
              ),
              0.5,
              Math.max(1, priorStability * 0.5)
            ).toFixed(3)
          );

    const nextIntervalDays = 1;
    const nextReviewAt = new Date(
      referenceDate.getTime() + nextIntervalDays * MS_PER_DAY
    ).toISOString();

    return {
      stabilityDays: postLapseStability,
      difficulty: nextDifficulty,
      easeFactorCompat: difficultyToCompatEaseFactor(nextDifficulty),
      intervalDays: nextIntervalDays,
      repetitions: 0,
      lapses: input.lapses + 1,
      retrievabilityBeforeReview: retrievability,
      effectiveRating: 1,
      triggeredHypercorrection,
      hypercorrectionCount: nextHypercorrectionCount,
      requeueInSession: true,
      isMastered: false,
      nextReviewAt,
    };
  }

  // Case B: Successful Recall (Hard / Good / Easy)
  let nextStability: number;
  if (priorStability <= 0) {
    nextStability = initialStabilityForRating(rating, input.recurrenceCount);
  } else {
    const ratingMultiplier = rating === 2 ? 0.55 : rating === 4 ? 1.35 : 1.0;
    const recurrenceDampener = input.recurrenceCount >= 4 ? 0.88 : 1.0;
    const growth =
      Math.exp(1.75) *
      (11 - nextDifficulty) *
      Math.pow(priorStability, -0.2) *
      (Math.exp(0.9 * (1 - retrievability)) - 1) *
      ratingMultiplier *
      recurrenceDampener;

    // Ensure Hard still nudges stability slightly, while Good/Easy expand cleanly
    const minFactor = rating === 2 ? 1.15 : rating === 4 ? 2.1 : 1.55;
    nextStability = Number(
      Math.max(priorStability * minFactor, priorStability * (1 + growth)).toFixed(
        3
      )
    );
  }

  const nextRepetitions = input.repetitions + 1;
  const rawInterval = intervalFromStability(nextStability, desiredRetention);
  const nextIntervalDays =
    rating === 2 && confidence === "guess"
      ? Math.min(rawInterval, Math.max(1, input.intervalDays + 1, 2))
      : Math.max(
          nextRepetitions === 1 ? 1 : input.intervalDays + 1,
          rawInterval
        );

  const isMastered =
    nextRepetitions >= 5 &&
    nextStability >= 30 &&
    nextIntervalDays >= 30 &&
    rating >= 3 &&
    confidence !== "guess";

  const nextReviewAt = new Date(
    referenceDate.getTime() + nextIntervalDays * MS_PER_DAY
  ).toISOString();

  return {
    stabilityDays: nextStability,
    difficulty: nextDifficulty,
    easeFactorCompat: difficultyToCompatEaseFactor(nextDifficulty),
    intervalDays: nextIntervalDays,
    repetitions: nextRepetitions,
    lapses: input.lapses,
    retrievabilityBeforeReview: retrievability,
    effectiveRating: rating,
    triggeredHypercorrection: false,
    hypercorrectionCount: nextHypercorrectionCount,
    requeueInSession: false,
    isMastered,
    nextReviewAt,
  };
}

// ============================================================================
// Modified Output / Immediate Self-Repair Evaluator (Swain & Lyster)
// ============================================================================

const STOPWORDS = new Set([
  "a",
  "an",
  "the",
  "to",
  "of",
  "and",
  "or",
  "is",
  "are",
  "am",
  "be",
  "it",
  "this",
  "that",
]);

function tokenizeRepairWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 0);
}

export interface SelfRepairEvaluation {
  passed: boolean;
  recallPercent: number;
  missingKeyTokens: string[];
  coachingNote: string;
}

/**
 * Zero-AI-cost evaluator for the 20-second "Hide & Self-Repair" challenge
 * after corrective feedback in Async Lab and Speaking Lab.
 */
export function evaluateActiveSelfRepair(params: {
  targetRewrite: string;
  repairAttempt: string;
  originalFaultyDraft?: string;
}): SelfRepairEvaluation {
  const targetTokens = tokenizeRepairWords(params.targetRewrite);
  const attemptTokens = tokenizeRepairWords(params.repairAttempt);

  if (targetTokens.length === 0) {
    return {
      passed: true,
      recallPercent: 100,
      missingKeyTokens: [],
      coachingNote: "Self-repair verified.",
    };
  }

  if (attemptTokens.length < Math.min(4, targetTokens.length)) {
    return {
      passed: false,
      recallPercent: 0,
      missingKeyTokens: targetTokens.filter((w) => !STOPWORDS.has(w)).slice(0, 4),
      coachingNote:
        "Write out the full repaired sentence from memory rather than a short fragment.",
    };
  }

  if (
    params.originalFaultyDraft &&
    tokenizeRepairWords(params.originalFaultyDraft).join(" ") ===
      attemptTokens.join(" ") &&
    targetTokens.join(" ") !== attemptTokens.join(" ")
  ) {
    return {
      passed: false,
      recallPercent: 35,
      missingKeyTokens: targetTokens.filter((w) => !STOPWORDS.has(w)).slice(0, 4),
      coachingNote:
        "That matches your original unedited draft—incorporate the upgraded structure you just reviewed.",
    };
  }

  const keyTargets = targetTokens.filter(
    (w) => !STOPWORDS.has(w) && w.length >= 3
  );
  const pool = keyTargets.length > 0 ? keyTargets : targetTokens;
  const attemptSet = new Set(attemptTokens);

  let matched = 0;
  const missing: string[] = [];
  for (const token of pool) {
    if (attemptSet.has(token)) {
      matched += 1;
    } else if (!missing.includes(token)) {
      missing.push(token);
    }
  }

  const recallPercent = Math.round((matched / pool.length) * 100);
  const passed = recallPercent >= 65;

  return {
    passed,
    recallPercent,
    missingKeyTokens: missing.slice(0, 5),
    coachingNote: passed
      ? "Modified output locked in! Generating the upgraded syntax from memory strengthens long-term retention."
      : `Almost there (${recallPercent}% key phrasing recalled). Try weaving in: ${missing.slice(0, 4).join(", ")}.`,
  };
}
