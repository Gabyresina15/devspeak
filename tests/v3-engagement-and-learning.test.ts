import { describe, expect, it } from "vitest";
import {
  calculateXpAward,
  computeNewlyUnlockedBadges,
  computeWeeklyAndTotalXp,
  evaluateStreakWithFreeze,
} from "@/lib/engagement/habit-engine";
import { interleaveDueVaultItems } from "@/lib/srs/interleaving";
import { scoreShadowingSimilarity } from "@/lib/speaking/shadowing";
import type { ErrorCategory } from "@/types/database";

describe("Habit Loop: Streak Preservation with Weekly Streak Freeze", () => {
  it("increments streak when 0 days are missed (consecutive calendar day) and stays idempotent same day", () => {
    const consecutive = evaluateStreakWithFreeze({
      currentStreak: 5,
      longestStreak: 5,
      lastPracticeDate: "2026-12-22",
      streakFreezeAvailable: true,
      streakFreezeUsedOn: null,
      streakFreezeWeekStart: "2026-12-21",
      todayIso: "2026-12-23",
    });

    expect(consecutive.currentStreak).toBe(6);
    expect(consecutive.longestStreak).toBe(6);
    expect(consecutive.freezeConsumedToday).toBe(false);
    expect(consecutive.streakFreezeAvailable).toBe(true);

    const sameDay = evaluateStreakWithFreeze({
      ...consecutive,
      todayIso: "2026-12-23",
    });
    expect(sameDay.currentStreak).toBe(6);
  });

  it("consumes weekly Streak Freeze and preserves streak when exactly 1 day is missed", () => {
    const protectedStreak = evaluateStreakWithFreeze({
      currentStreak: 9,
      longestStreak: 12,
      lastPracticeDate: "2026-12-21",
      streakFreezeAvailable: true,
      streakFreezeUsedOn: null,
      streakFreezeWeekStart: "2026-12-21",
      todayIso: "2026-12-23", // missed 2026-12-22 (1 day)
    });

    expect(protectedStreak.currentStreak).toBe(9);
    expect(protectedStreak.freezeConsumedToday).toBe(true);
    expect(protectedStreak.streakFreezeAvailable).toBe(false);
    expect(protectedStreak.streakFreezeUsedOn).toBe("2026-12-22");
  });

  it("resets streak to 1 when 1 day is missed and no Streak Freeze is available", () => {
    const unshielded = evaluateStreakWithFreeze({
      currentStreak: 9,
      longestStreak: 12,
      lastPracticeDate: "2026-12-23",
      streakFreezeAvailable: false,
      streakFreezeUsedOn: "2026-12-22",
      streakFreezeWeekStart: "2026-12-21",
      todayIso: "2026-12-25", // missed 2026-12-24 without freeze
    });

    expect(unshielded.currentStreak).toBe(1);
    expect(unshielded.longestStreak).toBe(12);
    expect(unshielded.freezeConsumedToday).toBe(false);
  });

  it("resets streak to 1 when 2+ days are missed and replenishes freeze on a new ISO week", () => {
    const twoPlusMissed = evaluateStreakWithFreeze({
      currentStreak: 14,
      longestStreak: 14,
      lastPracticeDate: "2026-12-21",
      streakFreezeAvailable: true,
      streakFreezeUsedOn: null,
      streakFreezeWeekStart: "2026-12-21",
      todayIso: "2026-12-25", // missed 3 days (22, 23, 24)
    });

    expect(twoPlusMissed.currentStreak).toBe(1);
    expect(twoPlusMissed.freezeConsumedToday).toBe(false);

    // Crossing into next ISO week (Monday 2026-12-28) replenishes used freeze
    const nextWeekReplenished = evaluateStreakWithFreeze({
      currentStreak: 2,
      longestStreak: 14,
      lastPracticeDate: "2026-12-27",
      streakFreezeAvailable: false,
      streakFreezeUsedOn: "2026-12-22",
      streakFreezeWeekStart: "2026-12-21",
      todayIso: "2026-12-28",
    });

    expect(nextWeekReplenished.currentStreak).toBe(3);
    expect(nextWeekReplenished.streakFreezeAvailable).toBe(true);
  });
});

describe("Smart Category Interleaving in SRS Queue", () => {
  it("alternates error categories instead of grouping consecutive blocks while prioritizing high recurrence", () => {
    const rawQueue: {
      id: string;
      category: ErrorCategory;
      recurrence_count: number;
      next_review_at: string;
    }[] = [
      {
        id: "g1",
        category: "grammar",
        recurrence_count: 5,
        next_review_at: "2026-12-25T10:00:00Z",
      },
      {
        id: "g2",
        category: "grammar",
        recurrence_count: 4,
        next_review_at: "2026-12-25T11:00:00Z",
      },
      {
        id: "ff1",
        category: "false_friend",
        recurrence_count: 3,
        next_review_at: "2026-12-25T09:00:00Z",
      },
      {
        id: "ff2",
        category: "false_friend",
        recurrence_count: 2,
        next_review_at: "2026-12-25T12:00:00Z",
      },
      {
        id: "p1",
        category: "phrasing",
        recurrence_count: 4,
        next_review_at: "2026-12-25T08:00:00Z",
      },
    ];

    const interleaved = interleaveDueVaultItems(rawQueue);

    expect(interleaved).toHaveLength(5);
    // Highest recurrence item overall ("g1" with 5x) leads
    expect(interleaved[0]?.id).toBe("g1");

    // Verify no two adjacent items share a category when 3 categories have 2, 2, 1 items
    for (let i = 1; i < interleaved.length; i++) {
      expect(interleaved[i]?.category).not.toBe(interleaved[i - 1]?.category);
    }
  });
});

describe("XP Calculation, Idempotent Milestones & Guided Shadowing Scorer", () => {
  it("awards Active Retrieval bonus XP and resets weekly XP cleanly across ISO weeks", () => {
    const autonomousTurn = calculateXpAward("simulator_turn", {
      autonomousResolution: true,
    });
    const peekedTurn = calculateXpAward("simulator_turn", {
      autonomousResolution: false,
    });

    expect(autonomousTurn.xpEarned).toBe(25);
    expect(peekedTurn.xpEarned).toBe(20);

    const sameWeek = computeWeeklyAndTotalXp({
      previousTotalXp: 100,
      previousWeeklyXp: 60,
      previousResetDateIso: "2026-12-21",
      xpDelta: 25,
      todayIso: "2026-12-24",
    });
    expect(sameWeek.totalXp).toBe(125);
    expect(sameWeek.weeklyXp).toBe(85);

    const nextWeek = computeWeeklyAndTotalXp({
      previousTotalXp: 125,
      previousWeeklyXp: 85,
      previousResetDateIso: "2026-12-21",
      xpDelta: 30,
      todayIso: "2026-12-29",
    });
    expect(nextWeek.totalXp).toBe(155);
    expect(nextWeek.weeklyXp).toBe(30);
  });

  it("unlocks technical badges idempotently without re-emitting already earned badges", () => {
    const snapshot = {
      completedSimulatorSessions: 1,
      passedFalseFriendReview: true,
      usedVoiceOrCompletedSpeaking: true,
      totalSrsReviewsCompleted: 6,
      masteredVaultItemsCount: 1,
      currentStreak: 7,
      longestStreak: 7,
      savedChunksCount: 3,
    };

    const firstPass = computeNewlyUnlockedBadges(snapshot, [
      "first_standup_shipped",
    ]);

    expect(firstPass).not.toContain("first_standup_shipped");
    expect(firstPass).toContain("false_friend_slayer");
    expect(firstPass).toContain("voice_unlocked");
    expect(firstPass).toContain("vault_maintainer");
    expect(firstPass).toContain("streak_7_days");
    expect(firstPass).toContain("chunk_collector");

    // Second pass with all unlocked returns empty array
    const secondPass = computeNewlyUnlockedBadges(snapshot, [
      "first_standup_shipped",
      ...firstPass,
    ]);
    expect(secondPass).toEqual([]);
  });

  it("scores Guided Shadowing lexical and sequential similarity accurately", () => {
    const target =
      "First, we rolled back the release to protect users, and now I am checking the error logs.";

    const strong = scoreShadowingSimilarity(
      target,
      "First we rolled back the release to protect users and now I am checking the error logs"
    );
    expect(strong.similarityScore).toBe(100);
    expect(strong.passedWarmup).toBe(true);
    expect(strong.missedTokens).toHaveLength(0);

    const partial = scoreShadowingSimilarity(
      target,
      "First we rolled back the release and now checking"
    );
    expect(partial.similarityScore).toBeGreaterThan(40);
    expect(partial.similarityScore).toBeLessThan(85);
    expect(partial.missedTokens).toContain("protect");
  });
});
