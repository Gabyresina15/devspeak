import type { SupabaseClient } from "@supabase/supabase-js";
import type { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";
import type { LlmExtractedError } from "@/lib/validations/ai";
import { computeErrorFingerprint } from "@/lib/srs/deduplication";

type ServerSupabase = Awaited<ReturnType<typeof createSupabaseServerClient>>;
type AdminRpcClient = Pick<SupabaseClient<Database>, "rpc">;
type ErrorVaultRow = Database["public"]["Tables"]["error_vault_items"]["Row"];

export interface PersistedVaultErrorSummary {
  id: string;
  patternKey: string;
  category: ErrorVaultRow["category"];
  originalPhrase: string;
  correctedPhrase: string;
  explanation: string;
  recurrenceCount: number;
  isRecurring: boolean;
}

/**
 * Deduplicates and persists extracted linguistic errors into `error_vault_items`
 * via the server-only `upsert_error_vault_item_server` PostgreSQL RPC.
 * Logs and propagates any persistence error so callers never silently return 200.
 */
export async function persistExtractedErrorsToVault(params: {
  adminSupabase: AdminRpcClient;
  userId: string;
  errors: readonly LlmExtractedError[];
  sourceSessionId: string | null;
  defaultContext: string;
}): Promise<PersistedVaultErrorSummary[]> {
  const saved: PersistedVaultErrorSummary[] = [];

  for (const err of params.errors.slice(0, 6)) {
    const orig = err.originalPhrase.trim();
    const corr = err.correctedPhrase.trim();
    if (!orig || !corr || orig.toLowerCase() === corr.toLowerCase()) {
      continue;
    }

    const { normalizedPatternKey, fingerprint } = computeErrorFingerprint(
      err.category,
      err.patternKey
    );

    const { data, error } = await params.adminSupabase.rpc(
      "upsert_error_vault_item_server",
      {
        p_user_id: params.userId,
        p_pattern_key: normalizedPatternKey,
        p_fingerprint: fingerprint,
        p_category: err.category,
        p_original_phrase: orig.slice(0, 400),
        p_corrected_phrase: corr.slice(0, 400),
        p_explanation: err.explanation.trim().slice(0, 650),
        p_technical_context: (
          err.technicalContext?.trim() || params.defaultContext
        ).slice(0, 240),
        p_source_session_id: params.sourceSessionId,
      }
    );

    if (error || !data) {
      console.error(
        "[vault-service] upsert_error_vault_item_server failed:",
        error ?? "Empty RPC response"
      );
      throw new Error(
        error?.message
          ? `Failed to persist extracted error to Vault: ${error.message}`
          : "Failed to persist extracted error to Vault."
      );
    }

    saved.push({
      id: data.id,
      patternKey: data.pattern_key,
      category: data.category,
      originalPhrase: data.original_phrase,
      correctedPhrase: data.corrected_phrase,
      explanation: data.explanation,
      recurrenceCount: data.recurrence_count,
      isRecurring: data.recurrence_count > 1,
    });
  }

  return saved;
}

/**
 * Updates the authenticated user's daily practice streak in `profiles`
 * using UTC calendar dates (idempotent within the same calendar day).
 */
export async function touchUserPracticeStreak(
  supabase: ServerSupabase,
  userId: string
): Promise<{ currentStreak: number; longestStreak: number }> {
  const { data: rpcRows, error: rpcError } = await supabase.rpc(
    "apply_profile_engagement",
    {
      p_xp_delta: 0,
      p_action: "practice_touch",
      p_used_voice: false,
    }
  );

  const rpcRow = !rpcError && Array.isArray(rpcRows) ? rpcRows[0] : undefined;
  if (rpcRow) {
    return {
      currentStreak: rpcRow.out_current_streak,
      longestStreak: rpcRow.out_longest_streak,
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("current_streak, longest_streak, last_practice_date")
    .eq("id", userId)
    .maybeSingle();

  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);
  const yesterdayIso = new Date(now.getTime() - 86_400_000)
    .toISOString()
    .slice(0, 10);

  const prevCurrent = profile?.current_streak ?? 0;
  const prevLongest = profile?.longest_streak ?? 0;
  const lastDate = profile?.last_practice_date ?? null;

  if (lastDate === todayIso && prevCurrent > 0) {
    return { currentStreak: prevCurrent, longestStreak: prevLongest };
  }

  const nextCurrent =
    lastDate === yesterdayIso ? prevCurrent + 1 : 1;
  const nextLongest = Math.max(prevLongest, nextCurrent);

  await supabase
    .from("profiles")
    .update({
      current_streak: nextCurrent,
      longest_streak: nextLongest,
      last_practice_date: todayIso,
    })
    .eq("id", userId);

  return { currentStreak: nextCurrent, longestStreak: nextLongest };
}
