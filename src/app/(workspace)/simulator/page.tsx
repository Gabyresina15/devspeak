import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSimulatorScenarios } from "@/lib/simulator/scenarios";
import { SimulatorWorkspace } from "@/components/simulator/simulator-workspace";

export const metadata: Metadata = {
  title: "Remote Work Simulator",
};

export default async function SimulatorPage({
  searchParams,
}: {
  searchParams: Promise<{ scenario?: string }>;
}) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [{ data: profile }, resolvedSearch] = await Promise.all([
    supabase
      .from("profiles")
      .select("cefr_level, dev_role, spanish_support_enabled, tts_speed")
      .eq("id", user.id)
      .maybeSingle(),
    searchParams,
  ]);

  if (!profile?.cefr_level) {
    redirect("/onboarding");
  }

  const scenarios = getSimulatorScenarios(profile.dev_role);

  return (
    <SimulatorWorkspace
      scenarios={scenarios}
      cefrLevel={profile.cefr_level}
      devRole={profile.dev_role}
      spanishSupport={profile.spanish_support_enabled}
      ttsSpeed={Number(profile.tts_speed)}
      recommendedScenarioId={resolvedSearch.scenario ?? null}
    />
  );
}
