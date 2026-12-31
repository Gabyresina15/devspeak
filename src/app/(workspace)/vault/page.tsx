import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { redirect } from "next/navigation";
import { isVaultItemDueNow } from "@/lib/srs/scheduler";
import { interleaveDueVaultItems } from "@/lib/srs/interleaving";
import {
  getRequestProfile,
  getRequestSupabase,
  getRequestUser,
} from "@/lib/supabase/request-cache";

const VaultWorkspace = dynamic(() =>
  import("@/components/srs/vault-workspace").then((mod) => mod.VaultWorkspace)
);

export const metadata: Metadata = {
  title: "Error Vault & Active SRS",
};

export default async function VaultPage() {
  const supabase = await getRequestSupabase();
  const user = await getRequestUser();

  if (!user) {
    redirect("/login");
  }

  const [profile, vaultRes, chunksRes] = await Promise.all([
    getRequestProfile(),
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
