import "server-only";

import {
  createSupabaseAdminClient,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";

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
 * Consumes one daily AI unit through the server-only RPC.
 * The caller cannot raise the limit: the database reads ai_quota_settings.
 */
export async function consumeUserDailyAiQuota(
  userId: string,
  options?: { tokensDelta?: number; isSpeech?: boolean }
): Promise<QuotaCheckResult> {
  const dailyLimit = getConfiguredDailyQuota();

  if (!isSupabaseAdminConfigured()) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY is required to consume AI quota.");
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.rpc("consume_daily_quota_server", {
    p_user_id: userId,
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
