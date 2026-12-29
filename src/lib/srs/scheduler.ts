export type SrsGrade = 0 | 1 | 2 | 3 | 4 | 5;

export interface SrsItemState {
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  lapses: number;
  recurrenceCount: number;
}

export interface SrsScheduleUpdate {
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  lapses: number;
  isMastered: boolean;
  nextReviewAt: string;
}

const MIN_EASE_FACTOR = 1.3;
const MAX_EASE_FACTOR = 3.5;
const MS_PER_DAY = 86_400_000;

export function clampSrsGrade(rawGrade: number): SrsGrade {
  const rounded = Math.round(rawGrade);
  if (rounded <= 0) return 0;
  if (rounded === 1) return 1;
  if (rounded === 2) return 2;
  if (rounded === 3) return 3;
  if (rounded === 4) return 4;
  return 5;
}

export function getCurrentTimestampMs(): number {
  return Date.now();
}

export function isVaultItemDueNow(
  nextReviewAtIso: string,
  isMastered: boolean,
  referenceMs: number = Date.now()
): boolean {
  if (isMastered) return false;
  return new Date(nextReviewAtIso).getTime() <= referenceMs;
}

/**
 * Pure, deterministic SM-2 scheduler calibrated for recurring linguistic error patterns:
 * - Grades 3..5 advance repetitions (1d -> 3d -> round(interval * easeFactor)).
 * - High recurrence items (recurrenceCount >= 3) apply conservative early intervals
 *   to extinguish fossilized errors before expanding to multi-week intervals.
 * - Grades 0..2 record a lapse, reset repetitions to 0, schedule for 1 day, and penalize EF.
 * - Mastery triggers at >= 6 consecutive successful repetitions and interval >= 30 days.
 */
export function calculateNextSrsState(
  current: SrsItemState,
  rawGrade: number,
  referenceDate: Date = new Date()
): SrsScheduleUpdate {
  const grade = clampSrsGrade(rawGrade);
  const safeCurrentEf = Math.min(
    MAX_EASE_FACTOR,
    Math.max(MIN_EASE_FACTOR, current.easeFactor)
  );

  if (grade < 3) {
    const penalizedEf = Math.max(
      MIN_EASE_FACTOR,
      Number((safeCurrentEf - 0.2).toFixed(2))
    );
    const nextIntervalDays = 1;
    const nextReviewAt = new Date(
      referenceDate.getTime() + nextIntervalDays * MS_PER_DAY
    ).toISOString();

    return {
      easeFactor: penalizedEf,
      intervalDays: nextIntervalDays,
      repetitions: 0,
      lapses: current.lapses + 1,
      isMastered: false,
      nextReviewAt,
    };
  }

  const efDelta = 0.1 - (5 - grade) * (0.08 + (5 - grade) * 0.02);
  const updatedEf = Math.min(
    MAX_EASE_FACTOR,
    Math.max(MIN_EASE_FACTOR, Number((safeCurrentEf + efDelta).toFixed(2)))
  );

  const nextRepetitions = current.repetitions + 1;
  let nextIntervalDays: number;

  if (nextRepetitions === 1) {
    nextIntervalDays = 1;
  } else if (nextRepetitions === 2) {
    nextIntervalDays = current.recurrenceCount >= 3 ? 2 : 3;
  } else {
    const baseInterval = Math.max(2, current.intervalDays);
    const recurrenceDampener = current.recurrenceCount >= 4 ? 0.85 : 1.0;
    nextIntervalDays = Math.max(
      baseInterval + 1,
      Math.round(baseInterval * updatedEf * recurrenceDampener)
    );
  }

  const isMastered =
    nextRepetitions >= 6 && nextIntervalDays >= 30 && grade >= 4;

  const nextReviewAt = new Date(
    referenceDate.getTime() + nextIntervalDays * MS_PER_DAY
  ).toISOString();

  return {
    easeFactor: updatedEf,
    intervalDays: nextIntervalDays,
    repetitions: nextRepetitions,
    lapses: current.lapses,
    isMastered,
    nextReviewAt,
  };
}
