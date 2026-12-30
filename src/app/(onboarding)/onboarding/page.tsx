import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { OnboardingHub } from "@/components/onboarding/onboarding-hub";
import { getPublicPlacementObjectiveItems } from "@/lib/onboarding/placement-items";
import type { CefrLevel, DevRole } from "@/types/database";

export const metadata: Metadata = {
  title: "CEFR Onboarding & Calibration",
};

export default async function OnboardingPage() {
  const { isConfigured } = getSupabaseEnv();

  if (!isConfigured) {
    redirect("/login?error=unconfigured");
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/onboarding");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, dev_role, cefr_level, onboarding_completed")
    .eq("id", user.id)
    .maybeSingle();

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
