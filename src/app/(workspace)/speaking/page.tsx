import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSpeakingDrillPrompts } from "@/lib/speaking/prompts";
import { SpeakingWorkspace } from "@/components/speaking/speaking-workspace";

export const metadata: Metadata = {
  title: "Speaking & Oral Drills",
};

export default async function SpeakingPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("cefr_level, dev_role, spanish_support_enabled, tts_speed")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile?.cefr_level) {
    redirect("/onboarding");
  }

  const prompts = getSpeakingDrillPrompts(profile.dev_role);

  return (
    <SpeakingWorkspace
      prompts={prompts}
      devRole={profile.dev_role}
      cefrLevel={profile.cefr_level}
      spanishSupport={profile.spanish_support_enabled}
      ttsSpeed={Number(profile.tts_speed)}
    />
  );
}
