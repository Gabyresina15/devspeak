const WINDOW_MS = 15 * 60 * 1000;
const MAX_CHECKS_PER_WINDOW = 10;
const MAX_TRACKED_KEYS = 5000;

export const MAX_DRILL_ATTEMPTS_BEFORE_REVEAL = 3;

interface AttemptBucket {
  timestamps: number[];
  failedAttempts: number;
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
  attemptNumber: number;
  remainingInWindow: number;
}

export function consumeDrillCheckQuota(params: {
  userId: string;
  unitSlug: string;
  drillId: string;
  nowMs?: number;
}): DrillRateLimitResult {
  const now = params.nowMs ?? Date.now();
  pruneStaleBuckets(now);

  const key = `${params.userId}::${params.unitSlug}::${params.drillId}`;
  const existing = buckets.get(key) ?? { timestamps: [], failedAttempts: 0 };
  existing.timestamps = existing.timestamps.filter((ts) => now - ts < WINDOW_MS);

  if (existing.timestamps.length >= MAX_CHECKS_PER_WINDOW) {
    buckets.set(key, existing);
    return {
      allowed: false,
      attemptNumber: existing.timestamps.length,
      remainingInWindow: 0,
    };
  }

  existing.timestamps.push(now);
  buckets.set(key, existing);

  return {
    allowed: true,
    attemptNumber: existing.timestamps.length,
    remainingInWindow: Math.max(
      0,
      MAX_CHECKS_PER_WINDOW - existing.timestamps.length
    ),
  };
}

export function resetDrillCheckLimiterForTests(): void {
  buckets.clear();
}
