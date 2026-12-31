/**
 * Canonical score scale for every evaluator: integer 0–100.
 * Some model responses arrive on a 0–10 scale. A single value of 8 is
 * ambiguous, but an evaluation whose scores are all <= 10 is treated as 0–10
 * and multiplied by 10. Values already above 10 stay on the 0–100 scale.
 */
export function canonicalizePercentScore(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function scoresLookLikeTenPointScale(
  scores: readonly number[]
): boolean {
  if (scores.length === 0) {
    return false;
  }
  return scores.every(
    (score) => Number.isFinite(score) && score >= 0 && score <= 10
  );
}

export function canonicalizeScoreGroup<T extends Record<string, number>>(
  scores: T
): T {
  const values = Object.values(scores);
  const scale = scoresLookLikeTenPointScale(values) ? 10 : 1;
  const next = { ...scores };
  for (const key of Object.keys(next) as Array<keyof T>) {
    next[key] = canonicalizePercentScore(Number(next[key]) * scale) as T[keyof T];
  }
  return next;
}
