import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isVaultItemDueNow } from "@/lib/srs/scheduler";
import { interleaveDueVaultItems } from "@/lib/srs/interleaving";
import { VaultWorkspace } from "@/components/srs/vault-workspace";

export const metadata: Metadata = {
  title: "Error Vault & Active SRS",
};

export default async function VaultPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [profileRes, vaultRes, chunksRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("cefr_level, spanish_support_enabled, tts_speed")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("error_vault_items")
      .select("*")
      .eq("user_id", user.id)
      .order("recurrence_count", { ascending: false })
      .order("next_review_at", { ascending: true }),
    supabase
      .from("saved_chunks")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
  ]);

  const profile = profileRes.data;
  if (!profile?.cefr_level) {
    redirect("/onboarding");
  }

  const allItems = vaultRes.data ?? [];
  const rawDueItems = allItems.filter((item) =>
    isVaultItemDueNow(item.next_review_at, item.is_mastered)
  );
  const interleavedDueItemIds = interleaveDueVaultItems(rawDueItems).map(
    (item) => item.id
  );
  const savedChunks = chunksRes.error ? [] : chunksRes.data ?? [];

  return (
    <VaultWorkspace
      initialItems={allItems}
      dueItemIds={interleavedDueItemIds}
      initialSavedChunks={savedChunks}
      cefrLevel={profile.cefr_level}
      spanishSupport={profile.spanish_support_enabled}
      ttsSpeed={Number(profile.tts_speed)}
    />
  );
}
