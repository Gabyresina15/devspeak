import {
  SessionHistoryList,
  type SessionHistoryEntry,
} from "@/components/dashboard/session-history-list";
import { getRequestSupabase, getRequestUser } from "@/lib/supabase/request-cache";
import type { ModuleType } from "@/types/database";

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

export async function DashboardHistory({
  spanishSupport,
  ttsSpeed,
}: {
  spanishSupport: boolean;
  ttsSpeed: number;
}) {
  const user = await getRequestUser();
  if (!user) {
    return null;
  }

  const supabase = await getRequestSupabase();
  const { data: sessions } = await supabase
    .from("practice_sessions")
    .select(
      "id, module, cefr_level_at_session, scenario_title, clarity_score, grammar_score, naturalness_score, vocabulary_score, duration_seconds, completed_at, created_at, evaluation_report"
    )
    .eq("user_id", user.id)
    .eq("status", "completed")
    .order("completed_at", { ascending: false })
    .limit(6);

  const sessionRows = sessions ?? [];
  if (sessionRows.length === 0) {
    return null;
  }

  const sessionIds = sessionRows.map((session) => session.id);
  const { data: vaultRows } = await supabase
    .from("error_vault_items")
    .select(
      "id, pattern_key, category, original_phrase, corrected_phrase, recurrence_count, source_session_id"
    )
    .eq("user_id", user.id)
    .in("source_session_id", sessionIds);

  const historyEntries: SessionHistoryEntry[] = sessionRows.map((session) => ({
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
    linkedErrors: (vaultRows ?? [])
      .filter((item) => item.source_session_id === session.id)
      .map((item) => ({
        id: item.id,
        patternKey: item.pattern_key,
        category: item.category,
        originalPhrase: item.original_phrase,
        correctedPhrase: item.corrected_phrase,
        recurrenceCount: item.recurrence_count,
      })),
  }));

  return (
    <details className="group border-t border-border/45 pt-4">
      <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-medium text-muted-foreground hover:text-foreground">
        <span>
          {spanishSupport
            ? `Ver tus últimas ${historyEntries.length} prácticas y reportes`
            : `View your last ${historyEntries.length} completed sessions & reports`}
        </span>
        <span className="font-mono text-[11px] text-primary group-open:hidden">
          {spanishSupport ? "Mostrar" : "Expand"}
        </span>
        <span className="hidden font-mono text-[11px] text-primary group-open:inline">
          {spanishSupport ? "Ocultar" : "Hide"}
        </span>
      </summary>
      <div className="mt-4">
        <SessionHistoryList sessions={historyEntries} ttsSpeed={ttsSpeed} />
      </div>
    </details>
  );
}
