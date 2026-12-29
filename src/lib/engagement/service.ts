import type { createSupabaseServerClient } from "@/lib/supabase/server";
import type { TechnicalBadgeKey } from "@/types/database";
import {
  calculateXpAward,
  computeNewlyUnlockedBadges,
  computeWeeklyAndTotalXp,
  evaluateStreakWithFreeze,
  TECHNICAL_MILESTONES,
  type EngagementActionType,
} from "@/lib/engagement/habit-engine";

type ServerSupabase = Awaited<ReturnType<typeof createSupabaseServerClient>>;

export interface EngagementRewardSummary {
  xpEarned: number;
  bonusLabel: string | null;
  totalXp: number;
  weeklyXp: number;
  weeklyXpGoal: number;
  currentStreak: number;
  longestStreak: number;
  streakFreezeAvailable: boolean;
  freezeConsumedToday: boolean;
  newlyUnlockedBadges: {
    key: TechnicalBadgeKey;
    title: string;
  }[];
}

const VALID_BADGE_KEYS = new Set<string>(
  TECHNICAL_MILESTONES.map((item) => item.key)
);

function isTechnicalBadgeKey(value: string): value is TechnicalBadgeKey {
  return VALID_BADGE_KEYS.has(value);
}

function mapBadgeKeysToMeta(
  keys: readonly string[]
): { key: TechnicalBadgeKey; title: string }[] {
  const mapped: { key: TechnicalBadgeKey; title: string }[] = [];
  for (const rawKey of keys) {
    if (!isTechnicalBadgeKey(rawKey)) continue;
    mapped.push({
      key: rawKey,
      title:
        TECHNICAL_MILESTONES.find((m) => m.key === rawKey)?.title ?? rawKey,
    });
  }
  return mapped;
}

export async function recordEngagementEvent(params: {
  supabase: ServerSupabase;
  userId: string;
  action: EngagementActionType;
  autonomousResolution?: boolean;
  highAccuracy?: boolean;
  usedVoice?: boolean;
  passedFalseFriend?: boolean;
}): Promise<EngagementRewardSummary> {
  const award = calculateXpAward(params.action, {
    autonomousResolution: params.autonomousResolution,
    highAccuracy: params.highAccuracy,
  });

  // Primary v5 path: single atomic SECURITY DEFINER RPC (`0005_security_hardening.sql`)
  const { data: rpcRows, error: rpcError } = await params.supabase.rpc(
    "apply_profile_engagement",
    {
      p_xp_delta: award.xpEarned,
      p_action: params.action,
      p_used_voice: Boolean(params.usedVoice),
    }
  );

  const rpcRow = !rpcError && Array.isArray(rpcRows) ? rpcRows[0] : undefined;
  if (rpcRow) {
    return {
      xpEarned: award.xpEarned,
      bonusLabel: award.bonusLabel,
      totalXp: rpcRow.out_total_xp,
      weeklyXp: rpcRow.out_weekly_xp,
      weeklyXpGoal: rpcRow.out_weekly_xp_goal,
      currentStreak: rpcRow.out_current_streak,
      longestStreak: rpcRow.out_longest_streak,
      streakFreezeAvailable: rpcRow.out_streak_freeze_available,
      freezeConsumedToday: rpcRow.out_freeze_consumed_today,
      newlyUnlockedBadges: mapBadgeKeysToMeta(
        rpcRow.out_newly_unlocked_badges ?? []
      ),
    };
  }

  // Backward-compatible fallback for local dev databases prior to running `0005`
  const todayIso = new Date().toISOString().slice(0, 10);

  const { data: profile } = await params.supabase
    .from("profiles")
    .select("*")
    .eq("id", params.userId)
    .maybeSingle();

  const streakUpdate = evaluateStreakWithFreeze({
    currentStreak: profile?.current_streak ?? 0,
    longestStreak: profile?.longest_streak ?? 0,
    lastPracticeDate: profile?.last_practice_date ?? null,
    streakFreezeAvailable: profile?.streak_freeze_available ?? true,
    streakFreezeUsedOn: profile?.streak_freeze_used_on ?? null,
    streakFreezeWeekStart: profile?.streak_freeze_week_start ?? null,
    todayIso,
  });

  const xpUpdate = computeWeeklyAndTotalXp({
    previousTotalXp: profile?.total_xp ?? 0,
    previousWeeklyXp: profile?.weekly_xp ?? 0,
    previousResetDateIso: profile?.weekly_xp_reset_date ?? null,
    xpDelta: award.xpEarned,
    todayIso,
  });

  const weeklyXpGoal = profile?.weekly_xp_goal ?? 250;

  const { error: fullUpdateError } = await params.supabase
    .from("profiles")
    .update({
      current_streak: streakUpdate.currentStreak,
      longest_streak: streakUpdate.longestStreak,
      last_practice_date: streakUpdate.lastPracticeDate,
      total_xp: xpUpdate.totalXp,
      weekly_xp: xpUpdate.weeklyXp,
      weekly_xp_reset_date: xpUpdate.weeklyXpResetDate,
      streak_freeze_available: streakUpdate.streakFreezeAvailable,
      streak_freeze_used_on: streakUpdate.streakFreezeUsedOn,
      streak_freeze_week_start: streakUpdate.streakFreezeWeekStart,
    })
    .eq("id", params.userId);

  if (fullUpdateError) {
    await params.supabase
      .from("profiles")
      .update({
        current_streak: streakUpdate.currentStreak,
        longest_streak: streakUpdate.longestStreak,
        last_practice_date: streakUpdate.lastPracticeDate,
      })
      .eq("id", params.userId);
  }

  let newlyUnlockedBadges: { key: TechnicalBadgeKey; title: string }[] = [];

  try {
    const [
      existingMilestonesRes,
      simSessionsRes,
      srsReviewsCountRes,
      masteredCountRes,
      chunksCountRes,
    ] = await Promise.all([
      params.supabase
        .from("user_milestones")
        .select("badge_key")
        .eq("user_id", params.userId),
      params.supabase
        .from("practice_sessions")
        .select("id", { count: "exact", head: true })
        .eq("user_id", params.userId)
        .eq("status", "completed")
        .in("module", [
          "standup",
          "pr_review",
          "pair_bug_triage",
          "interview_hr",
          "interview_star",
          "interview_system_design",
        ]),
      params.supabase
        .from("srs_review_logs")
        .select("id", { count: "exact", head: true })
        .eq("user_id", params.userId),
      params.supabase
        .from("error_vault_items")
        .select("id", { count: "exact", head: true })
        .eq("user_id", params.userId)
        .eq("is_mastered", true),
      params.supabase
        .from("saved_chunks")
        .select("id", { count: "exact", head: true })
        .eq("user_id", params.userId),
    ]);

    if (!existingMilestonesRes.error) {
      const alreadyKeys = (existingMilestonesRes.data ?? []).map(
        (row) => row.badge_key
      );

      const newKeys = computeNewlyUnlockedBadges(
        {
          completedSimulatorSessions:
            (simSessionsRes.count ?? 0) +
            (params.action === "simulator_complete" ? 1 : 0),
          passedFalseFriendReview: Boolean(params.passedFalseFriend),
          usedVoiceOrCompletedSpeaking:
            Boolean(params.usedVoice) ||
            params.action === "speaking_evaluate" ||
            params.action === "speaking_shadowing",
          totalSrsReviewsCompleted: srsReviewsCountRes.count ?? 0,
          masteredVaultItemsCount: masteredCountRes.count ?? 0,
          currentStreak: streakUpdate.currentStreak,
          longestStreak: streakUpdate.longestStreak,
          savedChunksCount: chunksCountRes.count ?? 0,
        },
        alreadyKeys
      );

      if (newKeys.length > 0) {
        await params.supabase.from("user_milestones").upsert(
          newKeys.map((key) => ({
            user_id: params.userId,
            badge_key: key,
            metadata: { triggerAction: params.action },
          })),
          { onConflict: "user_id,badge_key", ignoreDuplicates: true }
        );

        newlyUnlockedBadges = mapBadgeKeysToMeta(newKeys);
      }
    }
  } catch {
    // Non-blocking if user_milestones migration hasn't been executed yet
  }

  return {
    xpEarned: award.xpEarned,
    bonusLabel: award.bonusLabel,
    totalXp: xpUpdate.totalXp,
    weeklyXp: xpUpdate.weeklyXp,
    weeklyXpGoal,
    currentStreak: streakUpdate.currentStreak,
    longestStreak: streakUpdate.longestStreak,
    streakFreezeAvailable: streakUpdate.streakFreezeAvailable,
    freezeConsumedToday: streakUpdate.freezeConsumedToday,
    newlyUnlockedBadges,
  };
}
