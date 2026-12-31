import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  getRequestProfile,
  getRequestSupabase,
  getRequestUser,
} from "@/lib/supabase/request-cache";
import {
  TeamReportPayloadSchema,
  type TeamReportPayload,
} from "@/lib/team/reporting";
import {
  TeamWorkspace,
  type TeamMembershipOption,
} from "@/components/team/team-workspace";

export const metadata: Metadata = {
  title: "Teams (B2B Reporting)",
};

function resolveAppOrigin(): string {
  const raw = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (raw) {
    try {
      return new URL(raw).origin;
    } catch {
      // Fallback
    }
  }
  return "https://devspeak-five.vercel.app";
}

export default async function TeamPage({
  searchParams,
}: {
  searchParams: Promise<{ org?: string }>;
}) {
  const supabase = await getRequestSupabase();
  const user = await getRequestUser();

  if (!user) {
    redirect("/login");
  }

  const params = await searchParams;

  const [profile, membershipsRes, orgsRes] = await Promise.all([
    getRequestProfile(),
    supabase
      .from("organization_members")
      .select("organization_id, role")
      .eq("user_id", user.id),
    supabase.from("organizations").select("id, name"),
  ]);

  if (!profile?.cefr_level) {
    redirect("/onboarding");
  }

  const orgNameById = new Map<string, string>(
    (orgsRes.data ?? []).map((o) => [o.id, o.name])
  );

  const memberships: TeamMembershipOption[] = (membershipsRes.data ?? []).map(
    (m) => ({
      organizationId: m.organization_id,
      name: orgNameById.get(m.organization_id) ?? "Team Workspace",
      role: m.role,
    })
  );

  const selectedOrgId =
    (params.org && memberships.some((m) => m.organizationId === params.org)
      ? params.org
      : memberships[0]?.organizationId) ?? null;

  let activeReport: TeamReportPayload | null = null;
  if (selectedOrgId) {
    const { data: rawReport, error } = await supabase.rpc(
      "get_organization_team_report",
      { p_organization_id: selectedOrgId }
    );
    if (!error && rawReport) {
      const parsed = TeamReportPayloadSchema.safeParse(rawReport);
      if (parsed.success) {
        activeReport = parsed.data;
      }
    }
  }

  const isBeginner = profile.cefr_level === "A1" || profile.cefr_level === "A2";

  return (
    <TeamWorkspace
      currentUserId={user.id}
      memberships={memberships}
      activeReport={activeReport}
      appOrigin={resolveAppOrigin()}
      spanishSupport={profile.spanish_support_enabled || isBeginner}
    />
  );
}
