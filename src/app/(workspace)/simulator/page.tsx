import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { redirect } from "next/navigation";
import { getSimulatorScenarios } from "@/lib/simulator/scenarios";
import {
  getRequestProfile,
  getRequestUser,
} from "@/lib/supabase/request-cache";

const SimulatorWorkspace = dynamic(() =>
  import("@/components/simulator/simulator-workspace").then(
    (mod) => mod.SimulatorWorkspace
  )
);

export const metadata: Metadata = {
  title: "Remote Work Simulator",
};

export default async function SimulatorPage({
  searchParams,
}: {
  searchParams: Promise<{ scenario?: string }>;
}) {
  const user = await getRequestUser();

  if (!user) {
    redirect("/login");
  }

  const [profile, resolvedSearch] = await Promise.all([
    getRequestProfile(),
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
