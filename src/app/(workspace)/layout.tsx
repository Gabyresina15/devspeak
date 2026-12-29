import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/env";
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

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const nowIso = new Date().toISOString();

  const [profileRes, dueCountRes] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase
      .from("error_vault_items")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("is_mastered", false)
      .lte("next_review_at", nowIso),
  ]);

  const profile = profileRes.data;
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
        dueCount={dueCount}
        currentStreak={profile.current_streak}
        streakFreezeAvailable={profile.streak_freeze_available ?? true}
        weeklyXp={profile.weekly_xp ?? 0}
        weeklyXpGoal={profile.weekly_xp_goal ?? 250}
      />

      <div className="md:pl-60">
        <main className="mx-auto w-full max-w-5xl px-4 pb-24 pt-6 sm:px-8 md:pb-12 md:pt-8">
          {children}
        </main>
      </div>
    </div>
  );
}
