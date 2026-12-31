import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { redirect } from "next/navigation";
import { getPublicListeningClips } from "@/lib/listening/clips";
import {
  getRequestProfile,
  getRequestSupabase,
  getRequestUser,
} from "@/lib/supabase/request-cache";
import { type CompletedClipRecord } from "@/components/listening/listening-workspace";

const ListeningWorkspace = dynamic(() =>
  import("@/components/listening/listening-workspace").then(
    (mod) => mod.ListeningWorkspace
  )
);

export const metadata: Metadata = {
  title: "Listening Lab",
};

export default async function ListeningPage() {
  const supabase = await getRequestSupabase();
  const user = await getRequestUser();

  if (!user) {
    redirect("/login");
  }

  const [profile, completionsRes] = await Promise.all([
    getRequestProfile(),
    supabase
      .from("lesson_completions")
      .select("unit_slug, drill_score")
      .eq("user_id", user.id)
      .like("unit_slug", "listen:%"),
  ]);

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
