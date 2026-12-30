import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { getSupabaseEnv } from "@/lib/supabase/env";

/**
 * Checks whether the server-only Supabase service role key is configured.
 * NEVER expose this key under any NEXT_PUBLIC_ variable.
 */
export function isSupabaseAdminConfigured(): boolean {
  const { isConfigured } = getSupabaseEnv();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";
  return (
    isConfigured &&
    serviceKey.length > 20 &&
    !serviceKey.includes("your-service-role-key")
  );
}

/**
 * Creates a server-only Supabase client using SUPABASE_SERVICE_ROLE_KEY.
 *
 * SECURITY CONTRACT (NON-NEGOTIABLE):
 * 1. ONLY import this module in verified server-side Route Handlers after
 *    confirming identity with `await userSupabase.auth.getUser()`.
 * 2. ONLY use it to write server-authoritative metrics whose direct writes
 *    are revoked from `authenticated`:
 *    - `profiles` CEFR calibration (`cefr_level`, `cefr_level_source`, `onboarding_completed`)
 *    - `cefr_assessments`, `practice_sessions`, `session_turns`, `lesson_completions`
 *    - `record_cefr_exam_attempt_server`, `record_lesson_completion_server`
 *    - `legal_acceptances` inserts after the authenticated user submits the required consents
 * 3. NEVER use it for general reads — all reads must go through the user JWT
 *    client so PostgreSQL FORCE ROW LEVEL SECURITY protects every query.
 * 4. Because `service_role` bypasses RLS, EVERY single query executed via this
 *    client MUST explicitly filter by the authenticated `user.id`.
 */
export function createSupabaseAdminClient(): SupabaseClient<Database> {
  const { url, isConfigured } = getSupabaseEnv();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";

  if (!isConfigured || !isSupabaseAdminConfigured()) {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY is required on the server to persist verified learning metrics."
    );
  }

  return createClient<Database>(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
}
