import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SettingsForm } from "@/components/settings/settings-form";

export const metadata: Metadata = {
  title: "Profile Settings",
};

export default async function SettingsPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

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
