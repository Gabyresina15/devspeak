import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getPublicFoundationUnits } from "@/lib/learn/curriculum";
import { selectTopVaultItemsForRemediation } from "@/lib/learn/remediation";
import {
  LearnWorkspace,
  type CompletedUnitRecord,
} from "@/components/learn/learn-workspace";

export const metadata: Metadata = {
  title: "Guided Learning Path",
};

export default async function LearnPage({
  searchParams,
}: {
  searchParams: Promise<{ unit?: string }>;
}) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [profileRes, completionsRes, vaultRes, resolvedQuery] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("cefr_level, dev_role, spanish_support_enabled, tts_speed")
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("lesson_completions")
        .select("unit_slug, drill_score, attempts_count")
        .eq("user_id", user.id),
      supabase
        .from("error_vault_items")
        .select(
          "id, pattern_key, category, original_phrase, corrected_phrase, explanation, technical_context, recurrence_count"
        )
        .eq("user_id", user.id)
        .eq("is_mastered", false)
        .order("recurrence_count", { ascending: false })
        .limit(6),
      searchParams,
    ]);

  const profile = profileRes.data;
  if (!profile?.cefr_level) {
    redirect("/onboarding");
  }

  const completions: CompletedUnitRecord[] = (completionsRes.data ?? [])
    .filter((row) => !row.unit_slug.startsWith("listen:"))
    .map((row) => ({
      unitSlug: row.unit_slug,
      drillScore: row.drill_score,
      attemptsCount: row.attempts_count,
    }));

  const vaultMicroLessons = selectTopVaultItemsForRemediation(
    vaultRes.data ?? [],
    3
  );

  return (
    <LearnWorkspace
      cefrLevel={profile.cefr_level}
      devRole={profile.dev_role}
      spanishSupport={profile.spanish_support_enabled}
      ttsSpeed={Number(profile.tts_speed)}
      units={getPublicFoundationUnits()}
      initialCompletions={completions}
      vaultMicroLessons={vaultMicroLessons}
      initialUnitSlug={resolvedQuery.unit ?? null}
    />
  );
}
