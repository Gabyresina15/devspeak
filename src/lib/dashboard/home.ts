import { cache } from "react";
import { getRequestSupabase, getRequestUser } from "@/lib/supabase/request-cache";
import type { ModuleType } from "@/types/database";

export interface DashboardSessionSummary {
  id: string;
  module: ModuleType;
  cefr_level_at_session: string;
  scenario_title: string;
  clarity_score: number | null;
  grammar_score: number | null;
  naturalness_score: number | null;
  vocabulary_score: number | null;
  duration_seconds: number | null;
  completed_at: string | null;
  created_at: string;
}

export interface DashboardHomePayload {
  dueCount: number;
  isFounder: boolean;
  vaultCount: number;
  masteredCount: number;
  dueSrsCount: number;
  reviewedSrsTodayCount: number;
  completedUnitSlugs: string[];
  recentSessions: DashboardSessionSummary[];
}

function asNumber(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

export function parseDashboardHomePayload(value: unknown): DashboardHomePayload {
  const record =
    value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};

  const sessions = Array.isArray(record.recentSessions)
    ? record.recentSessions
    : [];

  return {
    dueCount: asNumber(record.dueCount),
    isFounder: record.isFounder === true,
    vaultCount: asNumber(record.vaultCount),
    masteredCount: asNumber(record.masteredCount),
    dueSrsCount: asNumber(record.dueSrsCount),
    reviewedSrsTodayCount: asNumber(record.reviewedSrsTodayCount),
    completedUnitSlugs: Array.isArray(record.completedUnitSlugs)
      ? record.completedUnitSlugs.filter(
          (slug): slug is string => typeof slug === "string"
        )
      : [],
    recentSessions: sessions.flatMap((row) => {
      if (!row || typeof row !== "object" || Array.isArray(row)) {
        return [];
      }
      const session = row as Record<string, unknown>;
      if (typeof session.id !== "string" || typeof session.module !== "string") {
        return [];
      }
      return [
        {
          id: session.id,
          module: session.module as ModuleType,
          cefr_level_at_session:
            typeof session.cefr_level_at_session === "string"
              ? session.cefr_level_at_session
              : "",
          scenario_title:
            typeof session.scenario_title === "string"
              ? session.scenario_title
              : "",
          clarity_score:
            typeof session.clarity_score === "number"
              ? session.clarity_score
              : null,
          grammar_score:
            typeof session.grammar_score === "number"
              ? session.grammar_score
              : null,
          naturalness_score:
            typeof session.naturalness_score === "number"
              ? session.naturalness_score
              : null,
          vocabulary_score:
            typeof session.vocabulary_score === "number"
              ? session.vocabulary_score
              : null,
          duration_seconds:
            typeof session.duration_seconds === "number"
              ? session.duration_seconds
              : null,
          completed_at:
            typeof session.completed_at === "string"
              ? session.completed_at
              : null,
          created_at:
            typeof session.created_at === "string" ? session.created_at : "",
        },
      ];
    }),
  };
}

export const getDashboardHome = cache(async (): Promise<DashboardHomePayload> => {
  const user = await getRequestUser();
  if (!user) {
    throw new Error("Authentication required");
  }

  const supabase = await getRequestSupabase();
  const { data, error } = await supabase.rpc("get_dashboard_home");
  if (error) {
    throw new Error(error.message);
  }
  return parseDashboardHomePayload(data);
});
