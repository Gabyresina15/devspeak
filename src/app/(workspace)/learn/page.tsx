import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { redirect } from "next/navigation";
import { getPublicFoundationUnits } from "@/lib/learn/curriculum";
import { selectTopVaultItemsForRemediation } from "@/lib/learn/remediation";
import {
  getRequestProfile,
  getRequestSupabase,
  getRequestUser,
} from "@/lib/supabase/request-cache";
import { type CompletedUnitRecord } from "@/components/learn/learn-workspace";

const LearnWorkspace = dynamic(() =>
  import("@/components/learn/learn-workspace").then((mod) => mod.LearnWorkspace)
);

export const metadata: Metadata = {
  title: "Guided Learning Path",
};

export default async function LearnPage({
  searchParams,
}: {
  searchParams: Promise<{ unit?: string }>;
}) {
  const supabase = await getRequestSupabase();
  const user = await getRequestUser();

  if (!user) {
    redirect("/login");
  }

  const [profile, completionsRes, vaultRes, resolvedQuery] =
    await Promise.all([
      getRequestProfile(),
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
