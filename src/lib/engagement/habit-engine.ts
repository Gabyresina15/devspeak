import type { TechnicalBadgeKey } from "@/types/database";

const MS_PER_DAY = 86_400_000;

export type EngagementActionType =
  | "srs_review"
  | "simulator_turn"
  | "simulator_complete"
  | "async_evaluate"
  | "speaking_shadowing"
  | "speaking_evaluate"
  | "chunk_saved"
  | "foundation_lesson";

export interface StreakEvaluationInput {
  currentStreak: number;
  longestStreak: number;
  lastPracticeDate: string | null;
  streakFreezeAvailable: boolean;
  streakFreezeUsedOn: string | null;
  streakFreezeWeekStart: string | null;
  todayIso: string;
}

export interface StreakEvaluationResult {
  currentStreak: number;
  longestStreak: number;
  lastPracticeDate: string;
  streakFreezeAvailable: boolean;
  streakFreezeUsedOn: string | null;
  streakFreezeWeekStart: string;
  freezeConsumedToday: boolean;
}

function parseUtcDateOnly(isoDate: string): Date {
  const clean = isoDate.slice(0, 10);
  return new Date(`${clean}T00:00:00.000Z`);
}

function formatUtcDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Returns the Monday (YYYY-MM-DD) of the ISO week containing `isoDate`.
 */
export function getIsoWeekMonday(isoDate: string): string {
  const dt = parseUtcDateOnly(isoDate);
  const day = dt.getUTCDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  return formatUtcDateOnly(new Date(dt.getTime() + diffToMonday * MS_PER_DAY));
}

export function daysBetweenUtcDates(fromIso: string, toIso: string): number {
  const fromMs = parseUtcDateOnly(fromIso).getTime();
  const toMs = parseUtcDateOnly(toIso).getTime();
  return Math.round((toMs - fromMs) / MS_PER_DAY);
}

/**
 * Evaluates daily practice streak with 1 automatic weekly Streak Freeze:
 * - 0 days missed (consecutive day, delta === 1): increments streak + 1.
 * - Same calendar day (delta <= 0): idempotent, keeps active streak (min 1).
 * - Exactly 1 day missed (delta === 2):
 *     * If weekly freeze is available and streak > 0: consumes freeze and preserves streak!
 *     * If no freeze available: resets streak to 1.
 * - 2+ days missed (delta >= 3): resets streak to 1 without wasting an available freeze.
 */
export function evaluateStreakWithFreeze(
  input: StreakEvaluationInput
): StreakEvaluationResult {
  const todayClean = input.todayIso.slice(0, 10);
  const currentWeekMonday = getIsoWeekMonday(todayClean);
  const previousFreezeWeek = input.streakFreezeWeekStart
    ? getIsoWeekMonday(input.streakFreezeWeekStart)
    : null;

  // Replenish 1 Streak Freeze automatically at the start of every new ISO week
  let freezeAvailable =
    previousFreezeWeek !== null && previousFreezeWeek < currentWeekMonday
      ? true
      : input.streakFreezeAvailable;
  let freezeUsedOn = input.streakFreezeUsedOn;

  if (!input.lastPracticeDate) {
    const nextStreak = Math.max(1, input.currentStreak);
    return {
      currentStreak: nextStreak,
      longestStreak: Math.max(input.longestStreak, nextStreak),
      lastPracticeDate: todayClean,
      streakFreezeAvailable: freezeAvailable,
      streakFreezeUsedOn: freezeUsedOn,
      streakFreezeWeekStart: currentWeekMonday,
      freezeConsumedToday: false,
    };
  }

  const deltaDays = daysBetweenUtcDates(input.lastPracticeDate, todayClean);

  // Same day (or clock skew) -> idempotent
  if (deltaDays <= 0) {
    const safeCurrent = Math.max(1, input.currentStreak);
    return {
      currentStreak: safeCurrent,
      longestStreak: Math.max(input.longestStreak, safeCurrent),
      lastPracticeDate: todayClean,
      streakFreezeAvailable: freezeAvailable,
      streakFreezeUsedOn: freezeUsedOn,
      streakFreezeWeekStart: currentWeekMonday,
      freezeConsumedToday: false,
    };
  }

  // Consecutive calendar day (0 days missed)
  if (deltaDays === 1) {
    const nextStreak = Math.max(1, input.currentStreak + 1);
    return {
      currentStreak: nextStreak,
      longestStreak: Math.max(input.longestStreak, nextStreak),
      lastPracticeDate: todayClean,
      streakFreezeAvailable: freezeAvailable,
      streakFreezeUsedOn: freezeUsedOn,
      streakFreezeWeekStart: currentWeekMonday,
      freezeConsumedToday: false,
    };
  }

  // Missed exactly 1 calendar day (delta === 2)
  if (deltaDays === 2 && freezeAvailable && input.currentStreak > 0) {
    const missedDayDate = new Date(
      parseUtcDateOnly(todayClean).getTime() - MS_PER_DAY
    );
    freezeAvailable = false;
    freezeUsedOn = formatUtcDateOnly(missedDayDate);

    // Preserve existing streak so the learner isn't demotivated by a single missed day
    const preservedStreak = input.currentStreak;
    return {
      currentStreak: preservedStreak,
      longestStreak: Math.max(input.longestStreak, preservedStreak),
      lastPracticeDate: todayClean,
      streakFreezeAvailable: false,
      streakFreezeUsedOn: freezeUsedOn,
      streakFreezeWeekStart: currentWeekMonday,
      freezeConsumedToday: true,
    };
  }

  // Missed 1 day without freeze OR missed 2+ days -> fresh start at 1
  return {
    currentStreak: 1,
    longestStreak: Math.max(input.longestStreak, 1),
    lastPracticeDate: todayClean,
    streakFreezeAvailable: freezeAvailable,
    streakFreezeUsedOn: freezeUsedOn,
    streakFreezeWeekStart: currentWeekMonday,
    freezeConsumedToday: false,
  };
}

export function calculateXpAward(
  action: EngagementActionType,
  options?: { autonomousResolution?: boolean; highAccuracy?: boolean }
): { xpEarned: number; bonusLabel: string | null } {
  switch (action) {
    case "srs_review": {
      const bonus = options?.highAccuracy ? 5 : 0;
      return {
        xpEarned: 15 + bonus,
        bonusLabel: bonus > 0 ? "High-Accuracy Recall (+5 XP)" : null,
      };
    }
    case "simulator_turn": {
      const bonus = options?.autonomousResolution ? 5 : 0;
      return {
        xpEarned: 20 + bonus,
        bonusLabel:
          bonus > 0 ? "Active Retrieval (No Model Peek • +5 XP)" : null,
      };
    }
    case "simulator_complete":
      return { xpEarned: 35, bonusLabel: "Session Report Completed" };
    case "async_evaluate": {
      const bonus = options?.autonomousResolution ? 5 : 0;
      return {
        xpEarned: 30 + bonus,
        bonusLabel: bonus > 0 ? "Autonomous Draft (+5 XP)" : null,
      };
    }
    case "speaking_shadowing":
      return { xpEarned: 15, bonusLabel: "Shadowing Warm-Up" };
    case "speaking_evaluate":
      return { xpEarned: 30, bonusLabel: "Oral Delivery Evaluated" };
    case "chunk_saved":
      return { xpEarned: 5, bonusLabel: "Work Chunk Saved" };
    case "foundation_lesson": {
      const bonus = options?.highAccuracy ? 5 : 0;
      return {
        xpEarned: 25 + bonus,
        bonusLabel:
          bonus > 0
            ? "Perfect Foundation Drills (+5 XP)"
            : "Foundation Unit Completed",
      };
    }
  }
}

export function computeWeeklyAndTotalXp(params: {
  previousTotalXp: number;
  previousWeeklyXp: number;
  previousResetDateIso: string | null;
  xpDelta: number;
  todayIso: string;
}): {
  totalXp: number;
  weeklyXp: number;
  weeklyXpResetDate: string;
} {
  const safeDelta = Math.max(0, Math.round(params.xpDelta));
  const currentMonday = getIsoWeekMonday(params.todayIso);
  const previousMonday = params.previousResetDateIso
    ? getIsoWeekMonday(params.previousResetDateIso)
    : null;

  const isNewWeek = previousMonday === null || previousMonday < currentMonday;
  const baseWeekly = isNewWeek ? 0 : Math.max(0, params.previousWeeklyXp);

  return {
    totalXp: Math.max(0, params.previousTotalXp) + safeDelta,
    weeklyXp: baseWeekly + safeDelta,
    weeklyXpResetDate: currentMonday,
  };
}

export interface TechnicalMilestoneMeta {
  key: TechnicalBadgeKey;
  title: string;
  criteria: string;
  categoryLabel: string;
}

export const TECHNICAL_MILESTONES: readonly TechnicalMilestoneMeta[] = [
  {
    key: "first_standup_shipped",
    title: "First Standup Shipped",
    criteria: "Complete your first interactive Remote Work Simulator session.",
    categoryLabel: "Roleplay",
  },
  {
    key: "false_friend_slayer",
    title: "False-Friend Slayer",
    criteria:
      "Pass an active SRS recall check (grade 4+) on a Hispanic false-friend pattern.",
    categoryLabel: "Lexical Precision",
  },
  {
    key: "voice_unlocked",
    title: "Voice Unlocked",
    criteria:
      "Dictate a Speaking Drill, shadowing attempt, or Simulator turn with the microphone.",
    categoryLabel: "Oral Fluency",
  },
  {
    key: "vault_maintainer",
    title: "Vault Maintainer",
    criteria:
      "Complete 5+ active SM-2 SRS reviews or master an Error Vault pattern.",
    categoryLabel: "Spaced Repetition",
  },
  {
    key: "streak_7_days",
    title: "7-Day Consistency",
    criteria: "Maintain a 7-day engineering communication training streak.",
    categoryLabel: "Habit Loop",
  },
  {
    key: "chunk_collector",
    title: "Lexical Chunk Collector",
    criteria: "Save 3+ reusable i+1 Work Chunks to your personal phrase bank.",
    categoryLabel: "i+1 Chunking",
  },
];

export interface MilestoneEvaluationSnapshot {
  completedSimulatorSessions: number;
  passedFalseFriendReview: boolean;
  usedVoiceOrCompletedSpeaking: boolean;
  totalSrsReviewsCompleted: number;
  masteredVaultItemsCount: number;
  currentStreak: number;
  longestStreak: number;
  savedChunksCount: number;
}

/**
 * Pure, idempotent badge evaluation returning only newly earned milestone keys.
 */
export function computeNewlyUnlockedBadges(
  snapshot: MilestoneEvaluationSnapshot,
  alreadyUnlocked: readonly TechnicalBadgeKey[]
): TechnicalBadgeKey[] {
  const existing = new Set<TechnicalBadgeKey>(alreadyUnlocked);
  const unlockedNow: TechnicalBadgeKey[] = [];

  function maybeUnlock(key: TechnicalBadgeKey, condition: boolean) {
    if (condition && !existing.has(key)) {
      unlockedNow.push(key);
      existing.add(key);
    }
  }

  maybeUnlock(
    "first_standup_shipped",
    snapshot.completedSimulatorSessions >= 1
  );
  maybeUnlock("false_friend_slayer", snapshot.passedFalseFriendReview);
  maybeUnlock("voice_unlocked", snapshot.usedVoiceOrCompletedSpeaking);
  maybeUnlock(
    "vault_maintainer",
    snapshot.totalSrsReviewsCompleted >= 5 ||
      snapshot.masteredVaultItemsCount >= 1
  );
  maybeUnlock(
    "streak_7_days",
    snapshot.currentStreak >= 7 || snapshot.longestStreak >= 7
  );
  maybeUnlock("chunk_collector", snapshot.savedChunksCount >= 3);

  return unlockedNow;
}
