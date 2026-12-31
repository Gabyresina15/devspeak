export const WEEKLY_XP_EVENT = "devspeak:weekly-xp";

export function publishWeeklyXp(weeklyXp: number): void {
  window.dispatchEvent(
    new CustomEvent<number>(WEEKLY_XP_EVENT, { detail: weeklyXp })
  );
}
