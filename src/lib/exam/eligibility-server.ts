import type { createSupabaseServerClient } from "@/lib/supabase/server";
import type { CefrLevel } from "@/types/database";
import {
  evaluateExamEligibility,
  EXAM_POLICY,
  type ExamEligibilitySummary,
} from "@/lib/exam/cefr-exam";

type ServerSupabase = Awaited<ReturnType<typeof createSupabaseServerClient>>;

export interface ExamAttemptHistoryRow {
  id: string;
  fromLevel: CefrLevel;
  targetLevel: CefrLevel;
  readingScore: number;
  listeningScore: number;
  writingScore: number;
  speakingScore: number;
  overallScore: number;
  efSetEquivalent: number;
  passed: boolean;
  blockingSkills: string[];
  speakingModality: "voice" | "text";
  cooldownUntil: string | null;
  publicShareToken: string | null;
  isPublicShared: boolean;
  createdAt: string;
}

export async function loadUserExamContext(params: {
  supabase: ServerSupabase;
  userId: string;
  currentLevel: CefrLevel;
}): Promise<{
  eligibility: ExamEligibilitySummary;
  attempts: ExamAttemptHistoryRow[];
}> {
  const [
    sessionsRes,
    lessonsRes,
    srsLogsRes,
    masteredVaultRes,
    quotasRes,
    attemptsRes,
  ] = await Promise.all([
    params.supabase
      .from("practice_sessions")
      .select(
        "completed_at, created_at, clarity_score, grammar_score, naturalness_score, vocabulary_score"
      )
      .eq("user_id", params.userId)
      .eq("status", "completed"),
    params.supabase
      .from("lesson_completions")
      .select("unit_slug, drill_score, completed_at")
      .eq("user_id", params.userId),
    params.supabase
      .from("srs_review_logs")
      .select("reviewed_at")
      .eq("user_id", params.userId),
    params.supabase
      .from("error_vault_items")
      .select("id", { count: "exact", head: true })
      .eq("user_id", params.userId)
      .eq("is_mastered", true),
    params.supabase
      .from("daily_usage_quotas")
      .select("usage_date")
      .eq("user_id", params.userId),
    params.supabase
      .from("cefr_exam_attempts")
      .select("*")
      .eq("user_id", params.userId)
      .order("created_at", { ascending: false })
      .limit(10),
  ]);

  const distinctDates = new Set<string>();

  const sessions = sessionsRes.data ?? [];
  for (const s of sessions) {
    const iso = (s.completed_at ?? s.created_at).slice(0, 10);
    if (iso) distinctDates.add(iso);
  }

  const completedLearnSlugs = new Set<string>();
  const approvedListeningSlugs = new Set<string>();
  for (const l of lessonsRes.data ?? []) {
    const iso = l.completed_at.slice(0, 10);
    if (iso) distinctDates.add(iso);

    if (l.unit_slug.startsWith("listen:")) {
      if (l.drill_score >= EXAM_POLICY.minListeningApprovalScore) {
        approvedListeningSlugs.add(l.unit_slug);
      }
    } else {
      completedLearnSlugs.add(l.unit_slug);
    }
  }

  const srsLogs = srsLogsRes.data ?? [];
  for (const r of srsLogs) {
    const iso = r.reviewed_at.slice(0, 10);
    if (iso) distinctDates.add(iso);
  }

  for (const q of quotasRes.data ?? []) {
    if (q.usage_date) distinctDates.add(q.usage_date.slice(0, 10));
  }

  const scoredSessions = sessions.filter(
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

  const vaultReviewedOrMasteredCount =
    srsLogs.length + (masteredVaultRes.count ?? 0);

  const attempts: ExamAttemptHistoryRow[] = (attemptsRes.data ?? []).map(
    (a) => ({
      id: a.id,
      fromLevel: a.from_level,
      targetLevel: a.target_level,
      readingScore: a.reading_score,
      listeningScore: a.listening_score,
      writingScore: a.writing_score,
      speakingScore: a.speaking_score,
      overallScore: a.overall_score,
      efSetEquivalent: a.ef_set_equivalent,
      passed: a.passed,
      blockingSkills: a.blocking_skills ?? [],
      speakingModality: a.speaking_modality,
      cooldownUntil: a.cooldown_until,
      publicShareToken: a.public_share_token ?? null,
      isPublicShared: Boolean(a.is_public_shared),
      createdAt: a.created_at,
    })
  );

  const latestFailedCooldown =
    attempts.find((a) => !a.passed && a.cooldownUntil)?.cooldownUntil ?? null;

  const eligibility = evaluateExamEligibility({
    currentLevel: params.currentLevel,
    distinctPracticeDates: distinctDates,
    completedLearnSlugs,
    approvedListeningSlugs,
    completedSessionsCount: sessions.length,
    averageSessionScore,
    vaultReviewedOrMasteredCount,
    activeCooldownUntilIso: latestFailedCooldown,
  });

  return { eligibility, attempts };
}
