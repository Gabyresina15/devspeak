import type { Metadata } from "next";
import { redirect } from "next/navigation";
import dynamic from "next/dynamic";
import { getSupabaseEnv } from "@/lib/supabase/env";
import {
  getRequestProfile,
  getRequestUser,
} from "@/lib/supabase/request-cache";

import { getPublicPlacementObjectiveItems } from "@/lib/onboarding/placement-items";
import type { CefrLevel, DevRole } from "@/types/database";

const OnboardingHub = dynamic(() =>
  import("@/components/onboarding/onboarding-hub").then(
    (mod) => mod.OnboardingHub
  )
);

export const metadata: Metadata = {
  title: "CEFR Onboarding & Calibration",
};

export default async function OnboardingPage() {
  const { isConfigured } = getSupabaseEnv();

  if (!isConfigured) {
    redirect("/login?error=unconfigured");
  }

  const user = await getRequestUser();

  if (!user) {
    redirect("/login?next=/onboarding");
  }

  const profile = await getRequestProfile();

  const initialDevRole: DevRole = profile?.dev_role ?? "full_stack";
  const existingLevel: CefrLevel | null = profile?.cefr_level ?? null;
  const isRecalibration = Boolean(profile?.onboarding_completed);
  const displayName =
    profile?.display_name ||
    (typeof user.user_metadata?.display_name === "string"
      ? user.user_metadata.display_name
      : null) ||
    user.email?.split("@")[0] ||
    "Developer";

  return (
    <OnboardingHub
      initialDevRole={initialDevRole}
      existingLevel={existingLevel}
      isRecalibration={isRecalibration}
      displayName={displayName}
      objectiveItems={getPublicPlacementObjectiveItems()}
    />
  );
}
