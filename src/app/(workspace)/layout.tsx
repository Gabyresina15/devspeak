import { redirect } from "next/navigation";
import { getSupabaseEnv } from "@/lib/supabase/env";
import {
  getRequestProfile,
  getRequestSupabase,
  getRequestUser,
} from "@/lib/supabase/request-cache";
import { WorkspaceNav } from "@/components/layout/workspace-nav";

export default async function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isConfigured } = getSupabaseEnv();

  if (!isConfigured) {
    redirect("/login?error=unconfigured");
  }

  const supabase = await getRequestSupabase();
  const user = await getRequestUser();

  if (!user) {
    redirect("/login");
  }

  const nowIso = new Date().toISOString();

  const [profile, dueCountRes, founderRes] = await Promise.all([
    getRequestProfile(),
    supabase
      .from("error_vault_items")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("is_mastered", false)
      .lte("next_review_at", nowIso),
    supabase
      .from("app_founders")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);
  if (!profile || !profile.onboarding_completed || !profile.cefr_level) {
    redirect("/onboarding");
  }

  const dueCount = dueCountRes.count ?? 0;

  return (
    <div className="min-h-screen overflow-x-hidden bg-background">
      <WorkspaceNav
        displayName={profile.display_name ?? "Developer"}
        email={user.email ?? ""}
        cefrLevel={profile.cefr_level}
        spanishSupport={profile.spanish_support_enabled}
        dueCount={dueCount}
        currentStreak={profile.current_streak}
        streakFreezeAvailable={profile.streak_freeze_available ?? true}
        weeklyXp={profile.weekly_xp ?? 0}
        weeklyXpGoal={profile.weekly_xp_goal ?? 250}
        isFounder={Boolean(!founderRes.error && founderRes.data)}
      />

      <div className="md:pl-60 print:pl-0">
        <main className="mx-auto w-full max-w-5xl px-4 pb-24 pt-6 sm:px-8 md:pb-12 md:pt-8">
          {children}
        </main>
      </div>
    </div>
  );
}
