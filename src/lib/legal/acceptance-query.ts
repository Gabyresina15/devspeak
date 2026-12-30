import type { SupabaseClient } from "@supabase/supabase-js";
import {
  ACCOUNT_CONSENT_TYPES,
  LEGAL_DOCUMENT_VERSION,
  hasCurrentAccountAcceptances,
} from "@/lib/legal/constants";
import type { Database } from "@/types/database";

export async function userHasCurrentAccountAcceptances(
  supabase: SupabaseClient<Database>,
  userId: string
): Promise<boolean> {
  const { data, error } = await supabase
    .from("legal_acceptances")
    .select("consent_type, document_version")
    .eq("user_id", userId)
    .eq("document_version", LEGAL_DOCUMENT_VERSION)
    .in("consent_type", [...ACCOUNT_CONSENT_TYPES]);

  if (error || !data) {
    return false;
  }

  return hasCurrentAccountAcceptances(data);
}
