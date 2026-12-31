import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Circle,
  Flame,
  Headphones,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  getRequestProfile,
  getRequestSupabase,
  getRequestUser,
} from "@/lib/supabase/request-cache";
import { isVaultItemDueNow } from "@/lib/srs/scheduler";
import {
  buildDailyMission,
  buildMinimumViableRescuePlan,
  calculateCefrReadiness,
} from "@/lib/dashboard/progression";
import type { ModuleType } from "@/types/database";
import { DEV_ROLE_OPTIONS } from "@/lib/validations/domain";
import { FOUNDATION_UNITS } from "@/lib/learn/curriculum";
import {
  SessionHistoryList,
  type SessionHistoryEntry,
} from "@/components/dashboard/session-history-list";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";

export const metadata: Metadata = {
  title: "Today",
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

export default async function DashboardPage() {
  const supabase = await getRequestSupabase();
  const user = await getRequestUser();

  if (!user) {
    redirect("/login");
  }

  const nowIso = new Date().toISOString();
  const todayIso = nowIso.slice(0, 10);
  const todayStartIso = `${todayIso}T00:00:00.000Z`;

  const [profile, allVaultRes, sessionsRes, srsTodayRes, lessonsRes] =
    await Promise.all([
      getRequestProfile(),
      supabase
        .from("error_vault_items")
        .select(
          "id, pattern_key, category, original_phrase, corrected_phrase, recurrence_count, next_review_at, is_mastered, source_session_id"
        )
        .eq("user_id", user.id)
        .order("recurrence_count", { ascending: false }),
      supabase
        .from("practice_sessions")
        .select(
          "id, module, cefr_level_at_session, scenario_title, clarity_score, grammar_score, naturalness_score, vocabulary_score, duration_seconds, completed_at, created_at, evaluation_report"
        )
        .eq("user_id", user.id)
        .eq("status", "completed")
        .order("completed_at", { ascending: false })
        .limit(10),
      supabase
        .from("srs_review_logs")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .gte("reviewed_at", todayStartIso),
      supabase
        .from("lesson_completions")
        .select("unit_slug")
        .eq("user_id", user.id),
    ]);

  if (!profile || !profile.cefr_level) {
    redirect("/onboarding");
  }

  const isBeginner = profile.cefr_level === "A1" || profile.cefr_level === "A2";
  const es = profile.spanish_support_enabled || isBeginner;

  const completedUnitSlugs = new Set(
    (lessonsRes.data ?? [])
      .map((r) => r.unit_slug)
      .filter((slug) => !slug.startsWith("listen:"))
  );
  const nextFoundationUnit =
    FOUNDATION_UNITS.find(
      (u) =>
        !completedUnitSlugs.has(u.slug) && u.cefrBand === profile.cefr_level
    ) ??
    (isBeginner
      ? (FOUNDATION_UNITS.find((u) => !completedUnitSlugs.has(u.slug)) ?? null)
      : null);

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
  const quickBatchSize = Math.min(5, dueSrsCount);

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

  // =========================================================================
  // SINGLE CLEAR NEXT STEP (Zero Paralysis, Friendly Copy for A1-A2)
  // =========================================================================
  let heroEyebrow = es ? "Tu paso de hoy" : "Your next step";
  let heroTitle = es
    ? "Practicá un Daily Standup de 5 minutos"
    : "Run Today's 5-Minute Engineering Simulation";
  let heroDescription = es
    ? "Contá en inglés simple qué hiciste ayer y en qué trabajás hoy, con ayuda paso a paso."
    : "Practice a realistic Daily Standup or PR Code Defense calibrated to your level.";
  let heroPrimaryHref = "/simulator";
  let heroPrimaryLabel = es ? "Empezar ahora" : "Start Now";
  let heroSecondaryHref: string | null = "/learn";
  let heroSecondaryLabel: string | null = es
    ? "o ver el curso paso a paso"
    : "or open Learning Path";

  // Priority 1 for beginners who haven't completed Unit 1 yet: ALWAYS start with a calm guided unit!
  if (
    nextFoundationUnit &&
    isBeginner &&
    (completedUnitSlugs.size === 0 || reviewedSrsTodayCount > 0)
  ) {
    heroEyebrow = es
      ? `Paso guiado • Unidad ${nextFoundationUnit.unitNumber} (~${nextFoundationUnit.estimatedMinutes} min)`
      : `Guided Path • Unit ${nextFoundationUnit.unitNumber} (~${nextFoundationUnit.estimatedMinutes} min)`;
    heroTitle = nextFoundationUnit.title;
    heroDescription = es
      ? nextFoundationUnit.goalEs
      : nextFoundationUnit.goalEn;
    heroPrimaryHref = `/learn?unit=${nextFoundationUnit.slug}`;
    heroPrimaryLabel = es ? "Empezar esta lección" : "Start This Lesson";
    heroSecondaryHref = dueSrsCount > 0 ? "/vault" : "/listening";
    heroSecondaryLabel =
      dueSrsCount > 0
        ? es
          ? `o repasar ${quickBatchSize} errores (2 min)`
          : `or quick ${quickBatchSize}-card review (2 min)`
        : es
          ? "o entrenar el oído"
          : "or train listening";
  } else if (cefrReadiness.shouldRecommendRecalibration) {
    heroEyebrow = es ? "¡Listo para subir de nivel!" : "Ready to Level Up";
    heroTitle = es
      ? `Rendí el examen para pasar a ${cefrReadiness.nextTargetLevel}`
      : `Take the Promotion Exam for CEFR ${cefrReadiness.nextTargetLevel}`;
    heroDescription = es
      ? "Ya acumulaste buena práctica. Revisá tus 5 requisitos y probá subir de nivel oficialmente."
      : cefrReadiness.recommendationMessage;
    heroPrimaryHref = "/exam";
    heroPrimaryLabel = es ? "Ir al Examen" : "Open Level Exam";
    heroSecondaryHref = "/profile";
    heroSecondaryLabel = es ? "Ver mi progreso" : "View Profile";
  } else if (dueSrsCount > 0 && reviewedSrsTodayCount < 5) {
    heroEyebrow = es ? "Calentamiento rápido (~2 min)" : "Quick Warm-Up (~2 min)";
    heroTitle = es
      ? `Repasá ${quickBatchSize} error${quickBatchSize === 1 ? "" : "es"} clave de tus prácticas`
      : `Review ${quickBatchSize} Key Pattern${quickBatchSize === 1 ? "" : "s"}`;
    heroDescription = es
      ? "Es una ronda corta de solo 5 tarjetas para fijar lo que ya practicaste antes de seguir avanzando."
      : "A bite-sized 5-card round to lock in your recurring mistakes before new scenarios.";
    heroPrimaryHref = "/vault";
    heroPrimaryLabel = es ? `Empezar ronda (${quickBatchSize})` : `Start ${quickBatchSize}-Card Round`;
    heroSecondaryHref = nextFoundationUnit
      ? `/learn?unit=${nextFoundationUnit.slug}`
      : "/simulator";
    heroSecondaryLabel = nextFoundationUnit
      ? es
        ? `o ir directo a Unidad ${nextFoundationUnit.unitNumber}`
        : `or jump to Unit ${nextFoundationUnit.unitNumber}`
      : es
        ? "o ir al Simulador"
        : "or open Simulator";
  } else if (nextFoundationUnit && isBeginner) {
    heroEyebrow = es
      ? `Tu próxima lección • Unidad ${nextFoundationUnit.unitNumber}`
      : `Next Guided Unit • Unit ${nextFoundationUnit.unitNumber}`;
    heroTitle = nextFoundationUnit.title;
    heroDescription = es
      ? nextFoundationUnit.goalEs
      : nextFoundationUnit.goalEn;
    heroPrimaryHref = `/learn?unit=${nextFoundationUnit.slug}`;
    heroPrimaryLabel = es ? "Continuar curso" : "Continue Lesson";
    heroSecondaryHref = "/simulator";
    heroSecondaryLabel = es ? "o practicar en el Simulador" : "or open Simulator";
  } else if (!dailyMission.steps[1].completed) {
    heroEyebrow = es ? "Práctica principal (~5 min)" : "Core Practice (~5 min)";
    heroTitle = es
      ? "Hacé 1 escenario en el Simulador o escribí un mensaje real"
      : "Complete 1 Live Roleplay or Async Draft";
    heroDescription = es
      ? "Elegí un Daily Standup, una PR Review o pegá tus tareas reales de hoy para ensayar."
      : "Practice a Standup, PR Code Defense, or paste your real commits for tomorrow's sync.";
    heroPrimaryHref = "/simulator";
    heroPrimaryLabel = es ? "Abrir Simulador" : "Open Simulator";
    heroSecondaryHref = "/async-lab";
    heroSecondaryLabel = es ? "o practicar escritura" : "or Writing Lab";
  } else if (!dailyMission.steps[2].completed) {
    heroEyebrow = es ? "Último paso de hoy (~2 min)" : "Final Step Today (~2 min)";
    heroTitle = es
      ? "Practicá hablar en voz alta 1 minuto"
      : "Deliver 1 Quick Speaking Exercise";
    heroDescription = es
      ? "Repetí primero una frase modelo de 15 segundos para soltarte y después hablás a tu ritmo."
      : "Warm up with 15s shadowing and check your spoken fluency and pacing.";
    heroPrimaryHref = "/speaking";
    heroPrimaryLabel = es ? "Ir a Hablar" : "Open Speaking";
    heroSecondaryHref = null;
    heroSecondaryLabel = null;
  } else {
    heroEyebrow = es ? "¡Objetivo de hoy cumplido!" : "Today's Goal Complete";
    heroTitle = es
      ? "Ya cumpliste tu práctica diaria"
      : "All Daily Fluency Steps Finished";
    heroDescription = es
      ? "Si querés seguir un rato más, podés entrenar el oído con llamadas reales o avanzar otra unidad."
      : "Consistency locked in. Optionally train your ear on real calls or advance another guided unit.";
    heroPrimaryHref = "/listening";
    heroPrimaryLabel = es ? "Entrenar el oído" : "Open Listening";
    heroSecondaryHref = "/learn";
    heroSecondaryLabel = es ? "o avanzar otra unidad" : "or next lesson";
  }

  // Clean, human 3-step daily checklist (localized)
  const simpleDailySteps = [
    {
      id: "step-1",
      done:
        dailyMission.steps[0].completed ||
        reviewedSrsTodayCount > 0 ||
        completedUnitSlugs.size > 0,
      title: es
        ? nextFoundationUnit && isBeginner
          ? `1. Aprender o repasar (${quickBatchSize > 0 ? `${quickBatchSize} tarjetas` : "1 unidad"})`
          : "1. Repasar 5 errores clave"
        : `1. Quick Review (${quickBatchSize > 0 ? `${quickBatchSize} cards` : "done"})`,
      minutes: "2–4 min",
      href:
        completedUnitSlugs.size === 0 && nextFoundationUnit
          ? `/learn?unit=${nextFoundationUnit.slug}`
          : "/vault",
    },
    {
      id: "step-2",
      done: dailyMission.steps[1].completed,
      title: es
        ? "2. Practicar una situación real (Simulador o Escribir)"
        : "2. Practice 1 real scenario (Simulator or Writing)",
      minutes: "5 min",
      href: "/simulator",
    },
    {
      id: "step-3",
      done: dailyMission.steps[2].completed,
      title: es
        ? "3. Hablar 1 minuto en voz alta (o calentamiento 15s)"
        : "3. Speak for 1 minute (or 15s warm-up)",
      minutes: "2 min",
      href: "/speaking",
    },
  ];
  const simpleDoneCount = simpleDailySteps.filter((s) => s.done).length;
  const simpleProgressPct = Math.round((simpleDoneCount / 3) * 100);

  const historyEntries: SessionHistoryEntry[] = completedSessions
    .slice(0, 6)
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

  const freezeAvailable = profile.streak_freeze_available ?? true;
  const practicedToday =
    profile.last_practice_date === todayIso ||
    reviewedSrsTodayCount > 0 ||
    todaysSessions.length > 0;
  const rescuePlan = buildMinimumViableRescuePlan({
    practicedToday,
    dueSrsCount,
  });

  const firstName = (profile.display_name ?? "Developer").trim().split(/\s+/)[0];

  return (
    <div className="mx-auto max-w-4xl space-y-9">
      {/* Calm Greeting */}
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
            {es ? `Hola, ${firstName}` : `Welcome back, ${firstName}`}
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {es
              ? `Nivel ${profile.cefr_level} • Perfil ${roleLabel} • Ayuda en español activa`
              : `CEFR ${profile.cefr_level} • ${roleLabel} Track • Full English Mode`}
          </p>
        </div>
      </header>

      {/* TIER 1: ONE CLEAR NEXT STEP (Zero Choice Paralysis) */}
      <section aria-label="Next Action">
        <div className="rounded-2xl border border-primary/35 bg-gradient-to-br from-primary/[0.11] via-card/90 to-card/65 p-6 shadow-sm sm:p-7">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-xl space-y-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium uppercase tracking-wider text-primary">
                <Sparkles className="h-3.5 w-3.5" />
                {heroEyebrow}
              </span>
              <h2 className="text-lg font-semibold tracking-tight text-foreground sm:text-2xl">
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

      {/* TIER 2: 3 SIMPLE PROGRESS SIGNALS (Zero Technical Noise) */}
      <section
        aria-label="Simple Progress Summary"
        className="grid grid-cols-3 divide-x divide-border/45 border-y border-border/45 py-4"
      >
        <div className="pr-3 sm:px-4 sm:first:pl-0">
          <span className="text-[11px] text-muted-foreground">
            {es ? "Racha" : "Streak"}
          </span>
          <div className="mt-1 flex items-center gap-1.5">
            <Flame className="h-4 w-4 text-amber-400" />
            <span className="font-mono text-xl font-semibold tabular-nums sm:text-2xl">
              {profile.current_streak}d
            </span>
            <ShieldCheck
              className={`h-3.5 w-3.5 ${
                freezeAvailable
                  ? "text-emerald-400"
                  : "text-muted-foreground/40"
              }`}
            />
          </div>
        </div>

        <div className="px-3 sm:px-4">
          <Link href="/exam" className="group block">
            <span className="text-[11px] text-muted-foreground group-hover:text-foreground">
              {es ? "Tu Nivel" : "Your Level"}
            </span>
            <p className="mt-1 font-mono text-xl font-semibold tabular-nums sm:text-2xl">
              {profile.cefr_level} → {cefrReadiness.nextTargetLevel ?? "C2"}
            </p>
            <p className="text-[11px] text-primary group-hover:underline">
              {es ? "Ver examen →" : "Level exam →"}
            </p>
          </Link>
        </div>

        <div className="pl-3 sm:px-4 sm:last:pr-0">
          <span className="text-[11px] text-muted-foreground">
            {es ? "Curso guiado" : "Guided Units"}
          </span>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums sm:text-2xl">
            {completedUnitSlugs.size}/{FOUNDATION_UNITS.length}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {es ? "completadas" : "completed"}
          </p>
        </div>
      </section>

      {/* TIER 3: SIMPLE 3-STEP DAILY PLAN + QUICK EXTRAS */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold tracking-tight">
            {es ? "Plan simple de hoy (~10 min)" : "Today's Simple 10-Min Plan"}
          </h2>
          <span className="font-mono text-xs tabular-nums text-muted-foreground">
            {simpleDoneCount}/3
          </span>
        </div>

        <Progress value={simpleProgressPct} className="h-1.5" />

        <div className="divide-y divide-border/40 rounded-xl border border-border/55 bg-card/30">
          {simpleDailySteps.map((step) => (
            <Link
              key={step.id}
              href={step.href}
              className="flex items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-white/[0.03]"
            >
              <div className="flex items-center gap-3">
                {step.done ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                ) : (
                  <Circle className="h-4 w-4 shrink-0 text-muted-foreground" />
                )}
                <div>
                  <p
                    className={`text-xs font-medium sm:text-sm ${
                      step.done
                        ? "text-muted-foreground line-through"
                        : "text-foreground"
                    }`}
                  >
                    {step.title}
                  </p>
                  <p className="font-mono text-[11px] text-muted-foreground">
                    ~{step.minutes}
                  </p>
                </div>
              </div>

              <span className="shrink-0 text-xs font-medium text-primary">
                {step.done ? (es ? "Listo" : "Done") : es ? "Ir →" : "Start →"}
              </span>
            </Link>
          ))}
        </div>

        {/* Optional 2-Minute Rescue on heavy workdays */}
        {!rescuePlan.practicedToday && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/25 bg-amber-500/[0.05] px-4 py-2.5 text-xs">
            <span className="text-amber-100/90">
              {es ? (
                <>
                  <strong>¿Día muy pesado hoy?</strong> Hacé solo 2 minutos para
                  mantener tu racha sin esfuerzo.
                </>
              ) : (
                <>
                  <strong>Exhausted today?</strong> Do a 2-minute rescue to keep
                  your streak alive.
                </>
              )}
            </span>
            <Link
              href={rescuePlan.href}
              className="shrink-0 font-mono text-xs font-semibold text-amber-300 hover:underline"
            >
              {es ? "Modo 2 min →" : "2-Min Rescue →"}
            </Link>
          </div>
        )}

        {/* Quick 2-Link Shortcuts for Exploring */}
        <div className="grid gap-3 pt-2 sm:grid-cols-2">
          <Link
            href="/learn"
            className="flex items-center justify-between rounded-xl border border-border/55 bg-card/30 px-4 py-3 text-xs transition-colors hover:border-primary/40 hover:bg-card/50"
          >
            <span className="flex items-center gap-2.5">
              <BookOpen className="h-4 w-4 text-primary" />
              <span className="font-medium text-foreground">
                {es ? "Ver todas las lecciones (A1 → C1)" : "Browse All 16 Lessons"}
              </span>
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
          </Link>

          <Link
            href="/listening"
            className="flex items-center justify-between rounded-xl border border-border/55 bg-card/30 px-4 py-3 text-xs transition-colors hover:border-primary/40 hover:bg-card/50"
          >
            <span className="flex items-center gap-2.5">
              <Headphones className="h-4 w-4 text-primary" />
              <span className="font-medium text-foreground">
                {es
                  ? "Entrenar el oído con llamadas reales"
                  : "Train Your Ear on Real Calls"}
              </span>
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
          </Link>
        </div>

        {/* Discreet Habit Anchor */}
        {profile.study_trigger_if && profile.study_trigger_then && (
          <p className="text-[11px] text-muted-foreground">
            <strong className="font-mono text-foreground">
              {es ? "Tu rutina:" : "Habit cue:"}
            </strong>{" "}
            {profile.study_trigger_if} → {profile.study_trigger_then}
          </p>
        )}
      </section>

      {/* Collapsible Recent Sessions (Out of the Way Until Wanted) */}
      {historyEntries.length > 0 && (
        <details className="group border-t border-border/45 pt-4">
          <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-medium text-muted-foreground hover:text-foreground">
            <span>
              {es
                ? `Ver tus últimas ${historyEntries.length} prácticas y reportes`
                : `View your last ${historyEntries.length} completed sessions & reports`}
            </span>
            <span className="font-mono text-[11px] text-primary group-open:hidden">
              {es ? "Mostrar" : "Expand"}
            </span>
            <span className="hidden font-mono text-[11px] text-primary group-open:inline">
              {es ? "Ocultar" : "Hide"}
            </span>
          </summary>
          <div className="mt-4">
            <SessionHistoryList
              sessions={historyEntries}
              ttsSpeed={Number(profile.tts_speed)}
            />
          </div>
        </details>
      )}
    </div>
  );
}
