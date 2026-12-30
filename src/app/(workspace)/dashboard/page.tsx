import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  Flame,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isVaultItemDueNow } from "@/lib/srs/scheduler";
import {
  buildDailyMission,
  buildMinimumViableRescuePlan,
  calculateCefrReadiness,
} from "@/lib/dashboard/progression";
import type { ModuleType } from "@/types/database";
import {
  CEFR_LEVEL_META,
  DEV_ROLE_OPTIONS,
} from "@/lib/validations/domain";
import { getConfiguredDailyQuota } from "@/lib/ai/quota";
import { FOUNDATION_UNITS } from "@/lib/learn/curriculum";
import {
  SessionHistoryList,
  type SessionHistoryEntry,
} from "@/components/dashboard/session-history-list";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";

export const metadata: Metadata = {
  title: "Training Dashboard",
};

const MODULE_LABELS: Record<ModuleType, string> = {
  standup: "Daily Standup",
  pr_review: "PR Code Defense",
  pair_bug_triage: "Pair Bug Triage",
  interview_hr: "HR Screening",
  interview_star: "Behavioral STAR",
  interview_system_design: "System Design Interview",
  async_slack: "Async Slack",
  async_pr: "Async PR Description",
  async_ticket: "Async Ticket",
  async_rfc: "Async Mini-RFC",
  speaking_drill: "Speaking 60s Drill",
};

function profile_levelIsBeginner(level: string | null | undefined): boolean {
  return level === "A1" || level === "A2";
}

export default async function DashboardPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const nowIso = new Date().toISOString();
  const todayIso = nowIso.slice(0, 10);
  const todayStartIso = `${todayIso}T00:00:00.000Z`;

  const [
    profileRes,
    allVaultRes,
    sessionsRes,
    srsTodayRes,
    quotaRes,
    lessonsRes,
  ] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).single(),
    supabase
      .from("error_vault_items")
      .select("*")
      .eq("user_id", user.id)
      .order("recurrence_count", { ascending: false }),
    supabase
      .from("practice_sessions")
      .select("*")
      .eq("user_id", user.id)
      .eq("status", "completed")
      .order("completed_at", { ascending: false })
      .limit(12),
    supabase
      .from("srs_review_logs")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .gte("reviewed_at", todayStartIso),
    supabase
      .from("daily_usage_quotas")
      .select("ai_requests_count")
      .eq("user_id", user.id)
      .eq("usage_date", todayIso)
      .maybeSingle(),
    supabase
      .from("lesson_completions")
      .select("unit_slug")
      .eq("user_id", user.id),
  ]);

  const completedUnitSlugs = new Set(
    (lessonsRes.data ?? [])
      .map((r) => r.unit_slug)
      .filter((slug) => !slug.startsWith("listen:"))
  );
  const nextFoundationUnit =
    FOUNDATION_UNITS.find((u) => !completedUnitSlugs.has(u.slug)) ?? null;
  const needsFoundations =
    nextFoundationUnit !== null &&
    (profile_levelIsBeginner(profileRes.data?.cefr_level) ||
      completedUnitSlugs.size === 0);

  const profile = profileRes.data;
  if (!profile || !profile.cefr_level) {
    redirect("/onboarding");
  }

  const levelMeta = CEFR_LEVEL_META[profile.cefr_level];
  const roleLabel =
    DEV_ROLE_OPTIONS.find((r) => r.value === profile.dev_role)?.label ??
    "Full-Stack";

  const vaultItems = allVaultRes.data ?? [];
  const completedSessions = sessionsRes.data ?? [];
  const reviewedSrsTodayCount = srsTodayRes.count ?? 0;

  const dueSrsCount = vaultItems.filter((item) =>
    isVaultItemDueNow(item.next_review_at, item.is_mastered)
  ).length;
  const masteredCount = vaultItems.filter((item) => item.is_mastered).length;

  const todaysSessions = completedSessions.filter((s) =>
    (s.completed_at ?? s.created_at).startsWith(todayIso)
  );
  const completedCoreSessionsTodayCount = todaysSessions.filter(
    (s) => s.module !== "speaking_drill"
  ).length;
  const completedSpeakingTodayCount = todaysSessions.filter(
    (s) => s.module === "speaking_drill"
  ).length;

  const dailyMission = buildDailyMission({
    dueSrsCount,
    totalVaultCount: vaultItems.length,
    reviewedSrsTodayCount,
    completedCoreSessionsTodayCount,
    completedSpeakingTodayCount,
  });

  const scoredSessions = completedSessions.filter(
    (s) =>
      s.clarity_score !== null &&
      s.grammar_score !== null &&
      s.naturalness_score !== null
  );
  const averageSessionScore =
    scoredSessions.length > 0
      ? Math.round(
          scoredSessions.reduce((acc, s) => {
            const avg =
              ((s.clarity_score ?? 0) +
                (s.grammar_score ?? 0) +
                (s.naturalness_score ?? 0) +
                (s.vocabulary_score ?? 0)) /
              4;
            return acc + avg;
          }, 0) / scoredSessions.length
        )
      : null;

  const cefrReadiness = calculateCefrReadiness({
    currentLevel: profile.cefr_level,
    completedSessionsCount: completedSessions.length,
    averageSessionScore,
    totalVaultCount: vaultItems.length,
    masteredVaultCount: masteredCount,
  });

  // Resolve the single highest-priority Hero Next Action
  let heroEyebrow = "Recommended Next Action";
  let heroTitle = "Run Today's Core Engineering Simulation";
  let heroDescription =
    "Practice a realistic Daily Standup or Pull Request Code Defense tailored to your active CEFR band.";
  let heroPrimaryHref = "/simulator";
  let heroPrimaryLabel = "Start Simulation";
  let heroSecondaryHref: string | null = "/async-lab";
  let heroSecondaryLabel: string | null = "or Async Writing Lab";

  if (needsFoundations && nextFoundationUnit && dueSrsCount === 0) {
    heroEyebrow = `Guided Path • Unit ${nextFoundationUnit.unitNumber} (${nextFoundationUnit.cefrBand})`;
    heroTitle = nextFoundationUnit.title;
    heroDescription = profile.spanish_support_enabled
      ? nextFoundationUnit.goalEs
      : nextFoundationUnit.goalEn;
    heroPrimaryHref = `/learn?unit=${nextFoundationUnit.slug}`;
    heroPrimaryLabel = "Start 5-Minute Unit";
    heroSecondaryHref = "/simulator";
    heroSecondaryLabel = "or jump to Simulator";
  } else if (cefrReadiness.shouldRecommendRecalibration) {
    heroEyebrow = "CEFR Promotion Threshold Reached";
    heroTitle = `Take Official Promotion Exam for CEFR ${cefrReadiness.nextTargetLevel}`;
    heroDescription = cefrReadiness.recommendationMessage;
    heroPrimaryHref = "/exam";
    heroPrimaryLabel = "Open Promotion Exam";
    heroSecondaryHref = "/profile";
    heroSecondaryLabel = "View Skill Matrix";
  } else if (dueSrsCount > 0) {
    heroEyebrow = "Spaced Repetition Due";
    heroTitle = `Clear ${dueSrsCount} Overdue Pattern${dueSrsCount === 1 ? "" : "s"} in Your Error Vault`;
    heroDescription =
      "Interleaved active recall strengthens your recurring grammar and false-friend patterns before live practice.";
    heroPrimaryHref = "/vault";
    heroPrimaryLabel = "Start Interleaved Review";
    heroSecondaryHref = "/simulator";
    heroSecondaryLabel = "Skip to Simulator";
  } else if (!dailyMission.steps[1].completed) {
    heroEyebrow = "Daily Mission • Core Practice";
    heroTitle = "Complete 1 Standup, PR Defense, or Async Draft";
    heroDescription = profile.spanish_support_enabled
      ? levelMeta.summaryEs
      : levelMeta.summaryEn;
    heroPrimaryHref = "/simulator";
    heroPrimaryLabel = "Launch Roleplay";
    heroSecondaryHref = "/async-lab";
    heroSecondaryLabel = "or Write Async Draft";
  } else if (!dailyMission.steps[2].completed) {
    heroEyebrow = "Daily Mission • Final Step (~2 min)";
    heroTitle = "Deliver 1 Timed 45–60s Speaking Drill";
    heroDescription =
      "Warm up with 15s Guided Shadowing and check your spoken pacing and filler-word density.";
    heroPrimaryHref = "/speaking";
    heroPrimaryLabel = "Open Speaking Lab";
    heroSecondaryHref = null;
    heroSecondaryLabel = null;
  } else if (dailyMission.allCompleted) {
    heroEyebrow = "Daily Mission Complete";
    heroTitle = "All 3 Fluency Pillars Finished Today";
    heroDescription =
      "Consistency locked in. Run an optional mock interview or inspect your saved i+1 Work Chunks.";
    heroPrimaryHref = "/simulator";
    heroPrimaryLabel = "Bonus Mock Interview";
    heroSecondaryHref = "/profile";
    heroSecondaryLabel = "Open Profile";
  }

  const historyEntries: SessionHistoryEntry[] = completedSessions
    .slice(0, 8)
    .map((session) => ({
      id: session.id,
      module: session.module,
      moduleLabel: MODULE_LABELS[session.module],
      cefrLevelAtSession: session.cefr_level_at_session,
      scenarioTitle: session.scenario_title,
      clarityScore: session.clarity_score,
      grammarScore: session.grammar_score,
      naturalnessScore: session.naturalness_score,
      vocabularyScore: session.vocabulary_score,
      durationSeconds: session.duration_seconds,
      completedAt: session.completed_at ?? session.created_at,
      evaluationReport: session.evaluation_report,
      linkedErrors: vaultItems
        .filter((v) => v.source_session_id === session.id)
        .map((v) => ({
          id: v.id,
          patternKey: v.pattern_key,
          category: v.category,
          originalPhrase: v.original_phrase,
          correctedPhrase: v.corrected_phrase,
          recurrenceCount: v.recurrence_count,
        })),
    }));

  const weeklyXp = profile.weekly_xp ?? 0;
  const weeklyXpGoal = profile.weekly_xp_goal ?? 250;
  const freezeAvailable = profile.streak_freeze_available ?? true;
  const dailyLimit = getConfiguredDailyQuota();
  const usedToday = quotaRes.data?.ai_requests_count ?? 0;
  const practicedToday =
    profile.last_practice_date === todayIso ||
    reviewedSrsTodayCount > 0 ||
    todaysSessions.length > 0;
  const rescuePlan = buildMinimumViableRescuePlan({
    practicedToday,
    dueSrsCount,
  });

  return (
    <div className="space-y-10">
      {/* Subtle Top Greeting */}
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
            Welcome back, {profile.display_name ?? "Developer"}
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {levelMeta.title} • {roleLabel} Track •{" "}
            {profile.spanish_support_enabled
              ? "Spanish Scaffolding ON"
              : "100% English Immersion"}
          </p>
        </div>
      </header>

      {/* TIER 1: Single Hero Next Action Card */}
      <section aria-label="Primary Next Action">
        <div className="rounded-2xl border border-primary/30 bg-gradient-to-br from-primary/[0.09] via-card/90 to-card/60 p-6 shadow-sm sm:p-7">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-2xl space-y-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium uppercase tracking-wider text-primary">
                <Sparkles className="h-3.5 w-3.5" />
                {heroEyebrow}
              </span>
              <h2 className="text-lg font-semibold tracking-tight text-foreground sm:text-xl">
                {heroTitle}
              </h2>
              <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                {heroDescription}
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-3">
              <Button asChild size="lg">
                <Link href={heroPrimaryHref}>
                  {heroPrimaryLabel}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              {heroSecondaryHref && heroSecondaryLabel && (
                <Button asChild variant="ghost" size="sm">
                  <Link href={heroSecondaryHref}>{heroSecondaryLabel}</Link>
                </Button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* TIER 2: Single Compact Metrics Strip (Vertical Dividers, Zero Carditis) */}
      <section
        aria-label="Key Progress Metrics"
        className="grid grid-cols-2 gap-y-5 border-y border-border/45 py-5 sm:grid-cols-4 sm:gap-y-0 sm:divide-x sm:divide-border/45"
      >
        <div className="pr-4 sm:px-5 sm:first:pl-0">
          <span className="text-[11px] font-medium text-muted-foreground">
            Active Streak
          </span>
          <div className="mt-1 flex items-center gap-2">
            <Flame className="h-4 w-4 text-amber-400" />
            <span className="font-mono text-2xl font-semibold tabular-nums">
              {profile.current_streak}d
            </span>
            <span
              title={
                freezeAvailable
                  ? "Weekly Streak Freeze Armed"
                  : "Streak Freeze Used This Week"
              }
            >
              <ShieldCheck
                className={`h-3.5 w-3.5 ${
                  freezeAvailable
                    ? "text-emerald-400"
                    : "text-muted-foreground/40"
                }`}
              />
            </span>
          </div>
          <p className="mt-0.5 font-mono text-[11px] tabular-nums text-muted-foreground">
            Best {profile.longest_streak}d
          </p>
        </div>

        <div className="pl-4 sm:px-5">
          <Link
            href="/exam"
            className="group block rounded-md transition-opacity hover:opacity-90"
          >
            <span className="text-[11px] font-medium text-muted-foreground group-hover:text-foreground">
              CEFR Readiness
            </span>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
              {cefrReadiness.readinessPercent}%
            </p>
            <p className="mt-0.5 font-mono text-[11px] text-primary group-hover:underline">
              {profile.cefr_level} → {cefrReadiness.nextTargetLevel ?? "C2"} Exam →
            </p>
          </Link>
        </div>

        <div className="pr-4 sm:px-5">
          <span className="text-[11px] font-medium text-muted-foreground">
            Due SRS
          </span>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
            {dueSrsCount}
          </p>
          <p className="mt-0.5 font-mono text-[11px] tabular-nums text-muted-foreground">
            {masteredCount}/{vaultItems.length} mastered
          </p>
        </div>

        <div className="pl-4 sm:px-5 sm:last:pr-0">
          <span className="text-[11px] font-medium text-muted-foreground">
            Weekly XP
          </span>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
            {weeklyXp}
            <span className="text-sm font-normal text-muted-foreground">
              /{weeklyXpGoal}
            </span>
          </p>
          <p className="mt-0.5 font-mono text-[11px] tabular-nums text-muted-foreground">
            Quota {usedToday}/{dailyLimit} today
          </p>
        </div>
      </section>

      {/* TIER 3: Airy Daily Mission Checklist + Recent Session History */}
      <div className="grid gap-10 lg:grid-cols-12">
        {/* Daily 10-Minute Mission (5 cols) */}
        <section className="space-y-4 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold tracking-tight">
              Today&apos;s 10-Minute Mission
            </h2>
            <span className="font-mono text-xs tabular-nums text-muted-foreground">
              {dailyMission.completedCount}/{dailyMission.totalCount}
            </span>
          </div>

          <Progress value={dailyMission.progressPercent} className="h-1.5" />

          <div className="divide-y divide-border/40">
            {dailyMission.steps.map((step) => (
              <div
                key={step.id}
                className="flex items-start justify-between gap-3 py-3.5 first:pt-1"
              >
                <div className="flex items-start gap-2.5">
                  {step.completed ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  ) : (
                    <Circle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                  )}
                  <div className="space-y-0.5">
                    <p
                      className={`text-xs font-medium ${
                        step.completed
                          ? "text-muted-foreground line-through"
                          : "text-foreground"
                      }`}
                    >
                      {step.title}
                    </p>
                    <p className="text-[11px] leading-snug text-muted-foreground">
                      ~{step.estimatedMinutes}m • {step.description}
                    </p>
                  </div>
                </div>

                <Link
                  href={step.primaryHref}
                  className="shrink-0 text-xs font-medium text-primary hover:underline"
                >
                  {step.completed ? "Open" : "Start"}
                </Link>
              </div>
            ))}
          </div>

          {/* BJ Fogg 2-Minute Minimum Viable Day + Gollwitzer If-Then Anchor */}
          <div className="space-y-2 border-t border-border/40 pt-3.5 text-xs">
            {!rescuePlan.practicedToday && (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-500/25 bg-amber-500/[0.05] px-3 py-2">
                <span className="text-[11px] text-amber-100/90">
                  <strong>Heavy workday?</strong> {rescuePlan.title}
                </span>
                <Link
                  href={rescuePlan.href}
                  className="shrink-0 font-mono text-[11px] font-semibold text-amber-300 hover:underline"
                >
                  2m Rescue →
                </Link>
              </div>
            )}

            {profile.study_trigger_if && profile.study_trigger_then ? (
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                <strong className="font-mono text-foreground">IF</strong>{" "}
                {profile.study_trigger_if} →{" "}
                <strong className="font-mono text-primary">THEN</strong>{" "}
                {profile.study_trigger_then}
              </p>
            ) : (
              <p className="text-[11px] text-muted-foreground">
                Double weekly consistency:{" "}
                <Link
                  href="/settings"
                  className="font-medium text-primary hover:underline"
                >
                  set an If → Then daily habit cue
                </Link>
              </p>
            )}
          </div>
        </section>

        {/* Recent History & Report Inspector (7 cols) */}
        <section className="space-y-4 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold tracking-tight">
              Recent Sessions &amp; Reports
            </h2>
            <Link
              href="/profile"
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              Full profile →
            </Link>
          </div>

          <SessionHistoryList
            sessions={historyEntries}
            ttsSpeed={Number(profile.tts_speed)}
          />
        </section>
      </div>
    </div>
  );
}
