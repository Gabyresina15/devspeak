import { Award, Flame, ShieldCheck, Zap } from "lucide-react";
import type { EngagementRewardSummary } from "@/lib/engagement/service";

interface RewardToastProps {
  reward: EngagementRewardSummary | null;
}

export function RewardToast({ reward }: RewardToastProps) {
  if (!reward) return null;

  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 pb-2.5 text-xs"
    >
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="inline-flex items-center gap-1 font-mono font-medium tabular-nums text-primary">
          <Zap className="h-3.5 w-3.5" />+{reward.xpEarned} XP
        </span>

        {reward.bonusLabel && (
          <span className="text-emerald-300">{reward.bonusLabel}</span>
        )}

        {reward.freezeConsumedToday && (
          <span className="inline-flex items-center gap-1 text-amber-200">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            Streak Freeze protected ({reward.currentStreak}d)
          </span>
        )}

        {reward.newlyUnlockedBadges.map((badge) => (
          <span
            key={badge.key}
            className="inline-flex items-center gap-1 font-medium text-emerald-300"
          >
            <Award className="h-3.5 w-3.5" />
            {badge.title}
          </span>
        ))}
      </div>

      <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums text-muted-foreground">
        <span>
          {reward.weeklyXp}/{reward.weeklyXpGoal} XP wk
        </span>
        <span className="inline-flex items-center gap-1 text-amber-300">
          <Flame className="h-3 w-3" />
          {reward.currentStreak}d
        </span>
      </div>
    </div>
  );
}
