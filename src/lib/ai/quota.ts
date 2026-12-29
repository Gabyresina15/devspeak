import type { createSupabaseServerClient } from "@/lib/supabase/server";

export interface QuotaCheckResult {
  allowed: boolean;
  currentCount: number;
  remaining: number;
  dailyLimit: number;
}

export function getConfiguredDailyQuota(): number {
  const raw = Number.parseInt(process.env.DAILY_AI_QUOTA_PER_USER ?? "60", 10);
  if (Number.isNaN(raw) || raw < 5 || raw > 1000) {
    return 60;
  }
  return raw;
}

/**
 * Atomically verifies and consumes 1 daily AI request unit for the authenticated user
 * via PostgreSQL RPC (`consume_daily_quota`), suitable for serverless deployments.
 */
export async function consumeUserDailyAiQuota(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  options?: { tokensDelta?: number; isSpeech?: boolean }
): Promise<QuotaCheckResult> {
  const dailyLimit = getConfiguredDailyQuota();

  const { data, error } = await supabase.rpc("consume_daily_quota", {
    p_daily_limit: dailyLimit,
    p_tokens_delta: options?.tokensDelta ?? 0,
    p_is_speech: options?.isSpeech ?? false,
  });

  if (error) {
    throw new Error(`Failed to verify daily usage quota: ${error.message}`);
  }

  const row = Array.isArray(data) ? data[0] : undefined;

  if (!row) {
    return {
      allowed: false,
      currentCount: dailyLimit,
      remaining: 0,
      dailyLimit,
    };
  }

  return {
    allowed: row.allowed,
    currentCount: row.current_count,
    remaining: row.remaining,
    dailyLimit,
  };
}
