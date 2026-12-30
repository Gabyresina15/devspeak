import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getPublicListeningClips } from "@/lib/listening/clips";
import {
  ListeningWorkspace,
  type CompletedClipRecord,
} from "@/components/listening/listening-workspace";

export const metadata: Metadata = {
  title: "Listening Lab",
};

export default async function ListeningPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [profileRes, completionsRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("cefr_level, spanish_support_enabled, tts_speed")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("lesson_completions")
      .select("unit_slug, drill_score")
      .eq("user_id", user.id)
      .like("unit_slug", "listen:%"),
  ]);

  const profile = profileRes.data;
  if (!profile?.cefr_level) {
    redirect("/onboarding");
  }

  const completedClips: CompletedClipRecord[] = (completionsRes.data ?? []).map(
    (row) => ({
      clipId: row.unit_slug.replace(/^listen:/, ""),
      bestScore: row.drill_score,
    })
  );

  return (
    <ListeningWorkspace
      cefrLevel={profile.cefr_level}
      spanishSupport={profile.spanish_support_enabled}
      ttsSpeed={Number(profile.tts_speed)}
      clips={getPublicListeningClips()}
      initialCompletions={completedClips}
    />
  );
}
