import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Award,
  Bookmark,
  CheckCircle2,
  Compass,
  Flame,
  Lock,
  Settings,
  ShieldCheck,
  Zap,
} from "lucide-react";
import {
  getRequestSupabase,
  getRequestUser,
} from "@/lib/supabase/request-cache";
import { evaluateCefrCanDoCompetencies } from "@/lib/dashboard/progression";
import { canonicalizeScoreGroup } from "@/lib/ai/score-scale";
import {
  CEFR_LEVEL_META,
  DEV_ROLE_OPTIONS,
} from "@/lib/validations/domain";
import { TECHNICAL_MILESTONES } from "@/lib/engagement/habit-engine";
import { SavedChunksList } from "@/components/pedagogy/saved-chunks-list";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

export const metadata: Metadata = {
  title: "Developer Profile & Milestones",
};

function computeAverageScore(
  rows: readonly {
    clarity_score: number | null;
    grammar_score: number | null;
    naturalness_score: number | null;
    vocabulary_score: number | null;
  }[]
): number {
  const scored = rows.filter((r) => r.clarity_score !== null);
  if (scored.length === 0) return 0;

  const total = scored.reduce((acc, r) => {
    const scaled = canonicalizeScoreGroup({
      clarity: r.clarity_score ?? 0,
      grammar: r.grammar_score ?? 0,
      naturalness: r.naturalness_score ?? 0,
      vocabulary: r.vocabulary_score ?? 0,
    });
    const rowAvg =
      (scaled.clarity + scaled.grammar + scaled.naturalness + scaled.vocabulary) /
      4;
    return acc + rowAvg;
  }, 0);

  return Math.round(total / scored.length);
}

export default async function ProfilePage() {
  const supabase = await getRequestSupabase();
  const user = await getRequestUser();

  if (!user) {
    redirect("/login");
  }

  const [
    profileRes,
    sessionsRes,
    vaultRes,
    assessmentsRes,
    milestonesRes,
    chunksRes,
    lessonsRes,
    turnsRes,
  ] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).single(),
    supabase
      .from("practice_sessions")
      .select("*")
      .eq("user_id", user.id)
      .eq("status", "completed")
      .order("completed_at", { ascending: false }),
    supabase.from("error_vault_items").select("*").eq("user_id", user.id),
    supabase
      .from("cefr_assessments")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("user_milestones")
      .select("*")
      .eq("user_id", user.id)
      .order("unlocked_at", { ascending: false }),
    supabase
      .from("saved_chunks")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("lesson_completions")
      .select("unit_slug, drill_score")
      .eq("user_id", user.id),
    supabase
      .from("session_turns")
      .select("session_id, input_modality")
      .eq("user_id", user.id)
      .eq("actor", "user"),
  ]);

  const profile = profileRes.data;
  if (!profile || !profile.cefr_level) {
    redirect("/onboarding");
  }

  const levelMeta = CEFR_LEVEL_META[profile.cefr_level];
  const roleLabel =
    DEV_ROLE_OPTIONS.find((r) => r.value === profile.dev_role)?.label ??
    "Full-Stack";

  const sessions = sessionsRes.data ?? [];
  const vaultItems = vaultRes.data ?? [];
  const assessments = assessmentsRes.data ?? [];
  const unlockedMilestones = milestonesRes.error ? [] : milestonesRes.data ?? [];
  const savedChunks = chunksRes.error ? [] : chunksRes.data ?? [];
  const lessonRows = lessonsRes.error ? [] : lessonsRes.data ?? [];
  const completedLearnSlugs = new Set(
    lessonRows
      .filter((r) => !r.unit_slug.startsWith("listen:"))
      .map((r) => r.unit_slug)
  );
  const approvedListeningCount = lessonRows.filter(
    (r) => r.unit_slug.startsWith("listen:") && r.drill_score >= 75
  ).length;

  const unlockedMap = new Map(
    unlockedMilestones.map((m) => [m.badge_key, m.unlocked_at])
  );

  // 4-Skill Mastery Calculation from real persisted records
  const roleplaySessions = sessions.filter((s) =>
    [
      "standup",
      "pr_review",
      "pair_bug_triage",
      "interview_hr",
      "interview_star",
      "interview_system_design",
    ].includes(s.module)
  );
  const asyncSessions = sessions.filter((s) =>
    ["async_slack", "async_pr", "async_ticket", "async_rfc"].includes(s.module)
  );
  const speakingSessions = sessions.filter(
    (s) => s.module === "speaking_drill"
  );
  const voiceSessionIds = new Set(
    (turnsRes.data ?? [])
      .filter((turn) => turn.input_modality === "voice")
      .map((turn) => turn.session_id)
  );
  const oralSpeakingSessions = speakingSessions.filter((session) => {
    const prompt = session.scenario_prompt;
    const storedModality =
      prompt &&
      typeof prompt === "object" &&
      !Array.isArray(prompt) &&
      "inputModality" in prompt
        ? prompt.inputModality
        : null;
    return storedModality === "voice" || voiceSessionIds.has(session.id);
  });
  const writtenSpeakingSessions =
    speakingSessions.length - oralSpeakingSessions.length;

  const masteredVaultCount = vaultItems.filter((i) => i.is_mastered).length;
  const masteredFalseFriendsCount = vaultItems.filter(
    (i) => i.category === "false_friend" && (i.is_mastered || i.repetitions >= 2)
  ).length;
  const canDoMatrix = evaluateCefrCanDoCompetencies({
    completedLearnSlugs,
    approvedListeningCount,
    completedStandupOrRoleplayCount: roleplaySessions.length,
    completedAsyncCount: asyncSessions.length,
    completedSpeakingCount: oralSpeakingSessions.length,
    masteredOrCleanFalseFriendsCount: masteredFalseFriendsCount,
    highestRoleplayAvgScore: computeAverageScore(roleplaySessions),
  });
  const grammarVocabScore =
    vaultItems.length > 0
      ? Math.min(
          100,
          Math.round(
            (masteredVaultCount / vaultItems.length) * 60 +
              (computeAverageScore(sessions) || 55) * 0.4
          )
        )
      : computeAverageScore(sessions);

  const skillDomains = [
    {
      label: "Meetings & Roleplay",
      score: computeAverageScore(roleplaySessions),
      detail: `${roleplaySessions.length} completed simulation${roleplaySessions.length === 1 ? "" : "s"}`,
    },
    {
      label: "Async Engineering Writing",
      score: computeAverageScore(asyncSessions),
      detail: `${asyncSessions.length} evaluated Slack/PR/RFC draft${asyncSessions.length === 1 ? "" : "s"}`,
    },
    {
      label: "Speaking & Oral Delivery",
      score: computeAverageScore(speakingSessions),
      detail: `${oralSpeakingSessions.length} oral drill${oralSpeakingSessions.length === 1 ? "" : "s"} • ${writtenSpeakingSessions} written submission${writtenSpeakingSessions === 1 ? "" : "s"}`,
    },
    {
      label: "Grammar & Lexical Precision",
      score: grammarVocabScore,
      detail: `${masteredVaultCount}/${vaultItems.length} Vault patterns mastered • ${savedChunks.length} chunks saved`,
    },
  ];

  const displayName = profile.display_name ?? "Developer";
  const initials = displayName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0] ?? "D")
    .join("")
    .toUpperCase();

  const totalXp = profile.total_xp ?? 0;
  const weeklyXp = profile.weekly_xp ?? 0;
  const weeklyXpGoal = profile.weekly_xp_goal ?? 250;
  const weeklyProgressPct = Math.min(
    100,
    Math.round((weeklyXp / Math.max(1, weeklyXpGoal)) * 100)
  );
  const freezeAvailable = profile.streak_freeze_available ?? true;

  return (
    <div className="space-y-8">
      {/* 1. Developer Identity Header */}
      <section className="flex flex-col justify-between gap-4 rounded-xl border border-border/80 bg-card/90 p-6 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-primary/40 bg-primary/15 font-mono text-lg font-bold text-primary">
            {initials || "DV"}
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
                {displayName}
              </h1>
              <Badge variant="indigo" className="font-mono">
                {levelMeta.title}
              </Badge>
              <Badge variant="secondary">{roleLabel} Track</Badge>
            </div>
            <p className="font-mono text-xs text-muted-foreground">
              {user.email} • Member since{" "}
              {new Date(profile.created_at).toLocaleDateString("en-US", {
                month: "short",
                year: "numeric",
              })}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/settings">
              <Settings className="h-3.5 w-3.5" />
              Edit Preferences
            </Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/onboarding">
              <Compass className="h-3.5 w-3.5" />
              Re-calibrate CEFR
            </Link>
          </Button>
        </div>
      </section>

      {/* 2. Habit & Retention Panel */}
      <section className="grid gap-4 md:grid-cols-3">
        <Card className="bg-card/80">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">
              Practice Consistency
            </CardTitle>
            <Flame className="h-4 w-4 text-amber-400" />
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-3">
              <p className="font-mono text-3xl font-semibold">
                {profile.current_streak}d
              </p>
              <span className="text-xs text-muted-foreground">
                Best: <strong className="font-mono">{profile.longest_streak}d</strong>
              </span>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Last practice:{" "}
              {profile.last_practice_date
                ? profile.last_practice_date
                : "Not started yet"}
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card/80">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">
              Weekly Streak Freeze
            </CardTitle>
            <ShieldCheck
              className={`h-4 w-4 ${
                freezeAvailable ? "text-emerald-400" : "text-muted-foreground"
              }`}
            />
          </CardHeader>
          <CardContent>
            <Badge variant={freezeAvailable ? "emerald" : "outline"}>
              {freezeAvailable
                ? "1/1 Protection Armed This Week"
                : "Used This Week (Replenishes Monday)"}
            </Badge>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              {freezeAvailable
                ? "Automatically preserves your active streak if a busy release day causes you to miss 1 day."
                : `Protected your streak on ${profile.streak_freeze_used_on ?? "a missed day"}.`}
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card/80">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">
              Weekly &amp; Lifetime XP
            </CardTitle>
            <Zap className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex items-baseline justify-between">
              <p className="font-mono text-2xl font-semibold">
                {weeklyXp}{" "}
                <span className="text-xs font-normal text-muted-foreground">
                  / {weeklyXpGoal} XP
                </span>
              </p>
              <span className="font-mono text-xs text-primary">
                {totalXp} total XP
              </span>
            </div>
            <Progress value={weeklyProgressPct} />
          </CardContent>
        </Card>
      </section>

      {/* 3. 4-Skill Mastery & CEFR Timeline */}
      <section className="grid gap-6 lg:grid-cols-2">
        <Card className="bg-card/80">
          <CardHeader>
            <CardTitle className="text-base">
              4-Skill Engineering Communication Mastery
            </CardTitle>
            <CardDescription className="text-xs">
              Computed directly from your completed sessions and Error Vault
              retention.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {skillDomains.map((skill) => (
              <div key={skill.label} className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-foreground">
                    {skill.label}
                  </span>
                  <span className="font-mono text-primary">
                    {skill.score > 0 ? `${skill.score}/100` : "No data yet"}
                  </span>
                </div>
                <Progress value={skill.score} />
                <p className="text-[11px] text-muted-foreground">
                  {skill.detail}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="bg-card/80">
          <CardHeader>
            <CardTitle className="text-base">
              CEFR Calibration Timeline
            </CardTitle>
            <CardDescription className="text-xs">
              Official EF SET imports and internal adaptive placement snapshots.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {assessments.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No CEFR assessments recorded yet.
              </p>
            ) : (
              assessments.map((a) => (
                <div
                  key={a.id}
                  className="rounded-lg border border-border/70 bg-background/50 p-3 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Badge variant="indigo">{a.assigned_level}</Badge>
                      <span className="font-medium">
                        {a.source === "ef_set"
                          ? "Official EF SET"
                          : "Internal Technical Placement"}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {new Date(a.created_at).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </span>
                  </div>
                  {a.overall_score !== null && (
                    <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                      Overall: {a.overall_score}/100
                      {a.reading_score !== null
                        ? ` • Reading/Obj: ${a.reading_score}`
                        : ""}
                      {a.writing_score !== null
                        ? ` • Writing: ${a.writing_score}`
                        : ""}
                    </p>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </section>

      {/* 3b. Real-World Engineering CEFR Can-Do Competency Matrix */}
      <section>
        <Card className="bg-card/80">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">
                  Real-World Engineering Can-Do Matrix (A1 → C1)
                </CardTitle>
                <CardDescription className="text-xs">
                  Concrete remote-team capabilities verified from your actual
                  output, blind call comprehension, and Error Vault mastery (
                  {canDoMatrix.filter((c) => c.unlocked).length}/
                  {canDoMatrix.length} verified).
                </CardDescription>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link href="/exam">Open Level Exam</Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            {canDoMatrix.map((item) => (
              <div
                key={item.id}
                className={`flex items-start justify-between gap-3 rounded-xl border p-3.5 text-xs ${
                  item.unlocked
                    ? "border-emerald-500/35 bg-emerald-500/[0.05]"
                    : "border-border/60 bg-background/40"
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {item.unlocked ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  ) : (
                    <Lock className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                  )}
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5">
                      <Badge variant="indigo" className="font-mono text-[10px]">
                        {item.cefrBand}
                      </Badge>
                      <span className="font-medium text-foreground">
                        {item.title}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      {item.evidenceSummary}
                    </p>
                  </div>
                </div>
                {!item.unlocked && (
                  <Link
                    href={item.practiceHref}
                    className="shrink-0 font-medium text-primary hover:underline"
                  >
                    Train →
                  </Link>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      </section>

      {/* 4. Sober Technical Milestones Showcase */}
      <section>
        <Card className="bg-card/80">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base">
                  Engineering Communication Milestones
                </CardTitle>
                <CardDescription className="text-xs">
                  Unlocked automatically through real linguistic milestones and
                  consistent practice ({unlockedMilestones.length}/
                  {TECHNICAL_MILESTONES.length} earned).
                </CardDescription>
              </div>
              <Award className="h-5 w-5 text-primary" />
            </div>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {TECHNICAL_MILESTONES.map((milestone) => {
              const unlockedAt = unlockedMap.get(milestone.key);
              const isUnlocked = Boolean(unlockedAt);

              return (
                <div
                  key={milestone.key}
                  className={`rounded-xl border p-4 text-xs transition-colors ${
                    isUnlocked
                      ? "border-emerald-500/35 bg-emerald-500/5"
                      : "border-border/60 bg-background/35 opacity-75"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge
                      variant={isUnlocked ? "emerald" : "outline"}
                      className="text-[10px]"
                    >
                      {milestone.categoryLabel}
                    </Badge>
                    {isUnlocked ? (
                      <Award className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <Lock className="h-3.5 w-3.5 text-muted-foreground" />
                    )}
                  </div>
                  <p className="mt-2.5 text-sm font-semibold text-foreground">
                    {milestone.title}
                  </p>
                  <p className="mt-1 leading-relaxed text-muted-foreground">
                    {milestone.criteria}
                  </p>
                  {unlockedAt && (
                    <p className="mt-2 font-mono text-[10px] text-emerald-300">
                      Unlocked{" "}
                      {new Date(unlockedAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      })}
                    </p>
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>
      </section>

      {/* 5. Saved i+1 Work Chunks Bank */}
      <section>
        <Card className="bg-card/80">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base">
                  Saved i+1 Work Chunks ({savedChunks.length})
                </CardTitle>
                <CardDescription className="text-xs">
                  High-leverage lexical collocations collected from your
                  roleplays and async rewrites.
                </CardDescription>
              </div>
              <Bookmark className="h-4 w-4 text-primary" />
            </div>
          </CardHeader>
          <CardContent>
            <SavedChunksList
              initialChunks={savedChunks}
              ttsSpeed={Number(profile.tts_speed)}
            />
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
