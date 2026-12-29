import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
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

  const [profileRes, completionsRes, resolvedQuery] = await Promise.all([
    supabase
      .from("profiles")
      .select("cefr_level, spanish_support_enabled, tts_speed")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("lesson_completions")
      .select("unit_slug, drill_score, attempts_count")
      .eq("user_id", user.id),
    searchParams,
  ]);

  const profile = profileRes.data;
  if (!profile?.cefr_level) {
    redirect("/onboarding");
  }

  const completions: CompletedUnitRecord[] = (completionsRes.data ?? []).map(
    (row) => ({
      unitSlug: row.unit_slug,
      drillScore: row.drill_score,
      attemptsCount: row.attempts_count,
    })
  );

  return (
    <LearnWorkspace
      cefrLevel={profile.cefr_level}
      spanishSupport={profile.spanish_support_enabled}
      ttsSpeed={Number(profile.tts_speed)}
      initialCompletions={completions}
      initialUnitSlug={resolvedQuery.unit ?? null}
    />
  );
}
