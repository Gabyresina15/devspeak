import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAsyncWritingTemplates } from "@/lib/async-lab/templates";
import { AsyncWorkspace } from "@/components/async-lab/async-workspace";

export const metadata: Metadata = {
  title: "Async Writing Lab",
};

export default async function AsyncLabPage() {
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

  const templates = getAsyncWritingTemplates(profile.dev_role);

  return (
    <AsyncWorkspace
      templates={templates}
      cefrLevel={profile.cefr_level}
      spanishSupport={profile.spanish_support_enabled}
      ttsSpeed={Number(profile.tts_speed)}
    />
  );
}
