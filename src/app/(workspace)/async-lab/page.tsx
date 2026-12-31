import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { redirect } from "next/navigation";
import { getAsyncWritingTemplates } from "@/lib/async-lab/templates";
import {
  getRequestProfile,
  getRequestUser,
} from "@/lib/supabase/request-cache";

const AsyncWorkspace = dynamic(() =>
  import("@/components/async-lab/async-workspace").then(
    (mod) => mod.AsyncWorkspace
  )
);

export const metadata: Metadata = {
  title: "Async Writing Lab",
};

export default async function AsyncLabPage() {
  const user = await getRequestUser();

  if (!user) {
    redirect("/login");
  }

  const profile = await getRequestProfile();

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
