const WINDOW_MS = 15 * 60 * 1000;
const MAX_CHECKS_PER_WINDOW = 10;
const MAX_TRACKED_KEYS = 5000;

interface AttemptBucket {
  timestamps: number[];
}

const buckets = new Map<string, AttemptBucket>();

function pruneStaleBuckets(now: number) {
  if (buckets.size <= MAX_TRACKED_KEYS) return;
  for (const [key, bucket] of buckets) {
    const recent = bucket.timestamps.filter((ts) => now - ts < WINDOW_MS);
    if (recent.length === 0) {
      buckets.delete(key);
    } else {
      bucket.timestamps = recent;
    }
    if (buckets.size <= MAX_TRACKED_KEYS) break;
  }
  while (buckets.size > MAX_TRACKED_KEYS) {
    const oldestKey = buckets.keys().next().value;
    if (!oldestKey) break;
    buckets.delete(oldestKey);
  }
}

export interface DrillRateLimitResult {
  allowed: boolean;
  remainingInWindow: number;
}

/**
 * Per-(userId, unitSlug, drillId) in-memory abuse brake for `/api/learn/check-drill`.
 * Does NOT control answer disclosure (answers are only revealed after persistence
 * in `/api/learn/complete`).
 */
export function consumeDrillCheckQuota(params: {
  userId: string;
  unitSlug: string;
  drillId: string;
  nowMs?: number;
}): DrillRateLimitResult {
  const now = params.nowMs ?? Date.now();
  pruneStaleBuckets(now);

  const key = `${params.userId}::${params.unitSlug}::${params.drillId}`;
  const existing = buckets.get(key) ?? { timestamps: [] };
  existing.timestamps = existing.timestamps.filter((ts) => now - ts < WINDOW_MS);

  if (existing.timestamps.length >= MAX_CHECKS_PER_WINDOW) {
    buckets.set(key, existing);
    return {
      allowed: false,
      remainingInWindow: 0,
    };
  }

  existing.timestamps.push(now);
  buckets.set(key, existing);

  return {
    allowed: true,
    remainingInWindow: Math.max(
      0,
      MAX_CHECKS_PER_WINDOW - existing.timestamps.length
    ),
  };
}

export function resetDrillCheckLimiterForTests(): void {
  buckets.clear();
}
