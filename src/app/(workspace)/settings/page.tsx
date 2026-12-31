import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  getRequestProfile,
  getRequestUser,
} from "@/lib/supabase/request-cache";
import { SettingsForm } from "@/components/settings/settings-form";

export const metadata: Metadata = {
  title: "Profile Settings",
};

export default async function SettingsPage() {
  const user = await getRequestUser();

  if (!user) {
    redirect("/login");
  }

  const profile = await getRequestProfile();

  if (!profile?.cefr_level) {
    redirect("/onboarding");
  }

  return (
    <SettingsForm
      initialDisplayName={profile.display_name ?? "Developer"}
      initialDevRole={profile.dev_role}
      initialSpanishSupport={profile.spanish_support_enabled}
      initialTtsSpeed={Number(profile.tts_speed)}
      initialWeeklyXpGoal={profile.weekly_xp_goal ?? 250}
      initialStudyTriggerIf={profile.study_trigger_if ?? ""}
      initialStudyTriggerThen={profile.study_trigger_then ?? ""}
      cefrLevel={profile.cefr_level}
      email={user.email ?? ""}
    />
  );
}
