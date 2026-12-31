import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { redirect } from "next/navigation";
import { getSpeakingDrillPrompts } from "@/lib/speaking/prompts";
import {
  getRequestProfile,
  getRequestUser,
} from "@/lib/supabase/request-cache";

const SpeakingWorkspace = dynamic(() =>
  import("@/components/speaking/speaking-workspace").then(
    (mod) => mod.SpeakingWorkspace
  )
);

export const metadata: Metadata = {
  title: "Speaking & Oral Drills",
};

export default async function SpeakingPage() {
  const user = await getRequestUser();

  if (!user) {
    redirect("/login");
  }

  const profile = await getRequestProfile();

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
