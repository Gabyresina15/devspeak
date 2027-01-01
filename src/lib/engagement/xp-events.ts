export const WEEKLY_XP_EVENT = "devspeak:weekly-xp";
export const STREAK_EVENT = "devspeak:streak";

export function publishWeeklyXp(weeklyXp: number): void {
  window.dispatchEvent(
    new CustomEvent<number>(WEEKLY_XP_EVENT, { detail: weeklyXp })
  );
}

export function publishEngagementNav(update: {
  weeklyXp: number;
  currentStreak: number;
}): void {
  publishWeeklyXp(update.weeklyXp);
  window.dispatchEvent(
    new CustomEvent<number>(STREAK_EVENT, { detail: update.currentStreak })
  );
}
