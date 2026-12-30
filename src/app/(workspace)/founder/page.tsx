import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { z } from "zod";
import { Activity, MessageSquare, ShieldCheck, Star, Users } from "lucide-react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Progress } from "@/components/ui/progress";

export const metadata: Metadata = {
  title: "Founder Pulse & Feedback Inbox",
  robots: { index: false, follow: false },
};

const FounderPulseSchema = z.object({
  totalUsers: z.number(),
  onboardedUsers: z.number(),
  activeUsersLast7d: z.number(),
  totalCompletedSessions: z.number(),
  totalLearnCompletions: z.number(),
  totalListeningCompletions: z.number(),
  totalSrsReviews: z.number(),
  totalExamAttempts: z.number(),
  totalExamPasses: z.number(),
  globalAiRequestsToday: z.number(),
  globalAiDailyCap: z.number(),
  cefrBreakdown: z.array(
    z.object({
      level: z.string(),
      count: z.number(),
    })
  ),
  recentFeedback: z.array(
    z.object({
      id: z.string(),
      rating: z.number(),
      category: z.string(),
      route_path: z.string(),
      cefr_level: z.string().nullable(),
      message: z.string(),
      created_at: z.string(),
    })
  ),
  recentLearners: z.array(
    z.object({
      learner_ref: z.string(),
      dev_role: z.string(),
      cefr_level: z.string().nullable(),
      onboarding_completed: z.boolean(),
      current_streak: z.number(),
      total_xp: z.number(),
      last_practice_date: z.string().nullable(),
      created_at: z.string(),
    })
  ),
});

export default async function FounderPulsePage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: rawPulse, error } = await supabase.rpc(
    "get_founder_dashboard_pulse"
  );

  // Strictly restricted at SQL level via `public.app_founders`
  if (error || !rawPulse) {
    redirect("/dashboard");
  }

  const parsed = FounderPulseSchema.safeParse(rawPulse);
  if (!parsed.success) {
    redirect("/dashboard");
  }

  const pulse = parsed.data;
  const onboardingRatePct =
    pulse.totalUsers > 0
      ? Math.round((pulse.onboardedUsers / pulse.totalUsers) * 100)
      : 0;
  const aiCapPct = Math.min(
    100,
    Math.round(
      (pulse.globalAiRequestsToday / Math.max(1, pulse.globalAiDailyCap)) * 100
    )
  );

  return (
    <div className="space-y-9">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-border/45 pb-5">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            Founder-Only Telemetry • Enforced by PostgreSQL app_founders
          </span>
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
            Product Pulse &amp; LinkedIn Beta Feedback
          </h1>
          <p className="text-xs text-muted-foreground">
            Privacy-safe funnel metrics, global AI circuit-breaker usage, and
            tester feedback without exposing user emails or private transcripts.
          </p>
        </div>
      </header>

      {/* Tier 1: Key Product Funnel Strip */}
      <section className="grid grid-cols-2 gap-y-5 border-b border-border/45 pb-6 sm:grid-cols-4 sm:gap-y-0 sm:divide-x sm:divide-border/45">
        <div className="pr-4 sm:px-5 sm:first:pl-0">
          <span className="text-[11px] font-medium text-muted-foreground">
            Registered Users
          </span>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
            {pulse.totalUsers}
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-emerald-300">
            {pulse.onboardedUsers} onboarded ({onboardingRatePct}%)
          </p>
        </div>

        <div className="pl-4 sm:px-5">
          <span className="text-[11px] font-medium text-muted-foreground">
            Active (Last 7d)
          </span>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
            {pulse.activeUsersLast7d}
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
            {pulse.totalSrsReviews} FSRS reviews logged
          </p>
        </div>

        <div className="pr-4 sm:px-5">
          <span className="text-[11px] font-medium text-muted-foreground">
            Learning Volume
          </span>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
            {pulse.totalCompletedSessions}
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
            {pulse.totalLearnCompletions} units •{" "}
            {pulse.totalListeningCompletions} calls • {pulse.totalExamPasses}/
            {pulse.totalExamAttempts} exams
          </p>
        </div>

        <div className="pl-4 sm:px-5 sm:last:pr-0">
          <span className="text-[11px] font-medium text-muted-foreground">
            Global AI Shield Today
          </span>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
            {pulse.globalAiRequestsToday}
            <span className="text-sm font-normal text-muted-foreground">
              /{pulse.globalAiDailyCap}
            </span>
          </p>
          <Progress value={aiCapPct} className="mt-2 h-1.5" />
        </div>
      </section>

      {/* Tier 2: Private Feedback Inbox + CEFR Cohort Breakdown */}
      <div className="grid gap-8 lg:grid-cols-12">
        <section className="space-y-4 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <MessageSquare className="h-4 w-4 text-primary" />
              Tester Feedback Inbox ({pulse.recentFeedback.length})
            </h2>
          </div>

          {pulse.recentFeedback.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border/70 bg-card/30 p-6 text-xs text-muted-foreground">
              No feedback notes submitted yet via the sidebar{" "}
              <strong className="text-foreground">Send Feedback</strong> dialog.
              Any message left by a beta tester will appear here immediately.
            </div>
          ) : (
            <div className="divide-y divide-border/45 rounded-xl border border-border/60 bg-card/40">
              {pulse.recentFeedback.map((fb) => (
                <div key={fb.id} className="space-y-2 p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-mono">
                      <span className="inline-flex items-center gap-1 text-amber-300">
                        <Star className="h-3.5 w-3.5 fill-current" />
                        {fb.rating}/5
                      </span>
                      <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[10px] uppercase text-primary">
                        {fb.category}
                      </span>
                      {fb.cefr_level && (
                        <span className="text-muted-foreground">
                          CEFR {fb.cefr_level}
                        </span>
                      )}
                      <span className="text-muted-foreground">
                        on {fb.route_path}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {fb.created_at.slice(0, 16).replace("T", " ")}
                    </span>
                  </div>
                  <p className="leading-relaxed text-foreground">
                    {fb.message}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-6 lg:col-span-5">
          <div className="space-y-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <Activity className="h-4 w-4 text-primary" />
              CEFR Cohort Distribution
            </h2>
            <div className="grid grid-cols-3 gap-2">
              {pulse.cefrBreakdown.map((b) => (
                <div
                  key={b.level}
                  className="rounded-xl border border-border/60 bg-card/40 p-3 font-mono text-xs"
                >
                  <span className="text-[11px] text-muted-foreground">
                    CEFR {b.level}
                  </span>
                  <p className="mt-0.5 text-lg font-semibold text-foreground">
                    {b.count}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <Users className="h-4 w-4 text-primary" />
              Recent Learners (Anonymized)
            </h2>
            <div className="divide-y divide-border/40 rounded-xl border border-border/60 bg-card/40 text-xs">
              {pulse.recentLearners.map((lr) => (
                <div
                  key={lr.learner_ref + lr.created_at}
                  className="flex items-center justify-between gap-2 px-3.5 py-2.5 font-mono text-[11px]"
                >
                  <div>
                    <span className="text-foreground">#{lr.learner_ref}</span>{" "}
                    <span className="text-primary">
                      {lr.cefr_level ?? "pending"}
                    </span>{" "}
                    <span className="text-muted-foreground">
                      ({lr.dev_role})
                    </span>
                  </div>
                  <div className="text-right text-muted-foreground">
                    <span>{lr.total_xp} XP</span> •{" "}
                    <span>{lr.current_streak}d</span> •{" "}
                    <span>{lr.created_at.slice(5, 10)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
