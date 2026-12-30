import { z } from "zod";
import { CEFR_LEVELS } from "@/lib/validations/domain";
import type { CefrLevel } from "@/types/database";

export const TeamMemberReportSchema = z.object({
  userId: z.string().uuid(),
  orgRole: z.enum(["owner", "admin", "member"]),
  displayName: z.string(),
  devRole: z.string(),
  initialCefr: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]).nullable(),
  currentCefr: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]).nullable(),
  cefrLevelSource: z
    .enum(["placement_test", "verified_exam", "self_reported_ef_set"])
    .optional()
    .default("placement_test"),
  currentStreak: z.number(),
  longestStreak: z.number(),
  weeklyXp: z.number(),
  weeklyXpGoal: z.number(),
  totalXp: z.number(),
  activeDays14d: z.number(),
  completedSessions: z.number(),
  avgScore: z.number().nullable(),
  learnUnitsDone: z.number(),
  listeningCallsPassed: z.number(),
  examsPassed: z.number(),
  lastPracticeDate: z.string().nullable(),
  joinedAt: z.string(),
});

export type TeamMemberReport = z.infer<typeof TeamMemberReportSchema>;

export const TeamReportPayloadSchema = z.object({
  organization: z.object({
    id: z.string().uuid(),
    name: z.string(),
    slug: z.string(),
    planTier: z.enum(["pilot", "team", "enterprise"]),
    seatLimit: z.number(),
    memberCount: z.number(),
    inviteCode: z.string().nullable(),
  }),
  viewerRole: z.enum(["owner", "admin", "member"]),
  summary: z
    .object({
      activeMembers7d: z.number(),
      weeklyAdoptionPercent: z.number(),
      totalCompletedSessions: z.number(),
      totalExamPasses: z.number(),
      avgCommunicationScore: z.number().nullable(),
    })
    .nullable(),
  cefrDistribution: z.array(
    z.object({
      level: z.string(),
      count: z.number(),
    })
  ),
  members: z.array(TeamMemberReportSchema),
});

export type TeamReportPayload = z.infer<typeof TeamReportPayloadSchema>;

export function computeCefrStepDelta(
  initial: CefrLevel | null,
  current: CefrLevel | null
): number {
  if (!initial || !current) return 0;
  const startIdx = CEFR_LEVELS.indexOf(initial);
  const endIdx = CEFR_LEVELS.indexOf(current);
  if (startIdx < 0 || endIdx < 0) return 0;
  return endIdx - startIdx;
}

/**
 * Neutralizes spreadsheet CSV formula injection (leading =, +, -, @, tab, CR)
 * and applies RFC 4180 quoting so CTO/HR Excel/Sheets exports are always safe.
 */
export function sanitizeCsvCell(raw: string | number | null | undefined): string {
  const str = raw === null || raw === undefined ? "" : String(raw);
  const trimmedFormula = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(trimmedFormula)) {
    return `"${trimmedFormula.replace(/"/g, '""')}"`;
  }
  return trimmedFormula;
}

export function generateTeamReportCsv(report: TeamReportPayload): string {
  const headers = [
    "Engineer",
    "Track",
    "Org Role",
    "Initial CEFR",
    "Current CEFR",
    "Level Gain",
    "Active Days (14d)",
    "Current Streak (d)",
    "Weekly XP",
    "Weekly XP Goal",
    "Completed Sessions",
    "Avg Score (/100)",
    "Guided Units (/16)",
    "Listening Calls (/6)",
    "CEFR Exams Passed",
    "Last Active Date",
    "Level Verification",
  ];

  const rows = report.members.map((m) => {
    const delta = computeCefrStepDelta(m.initialCefr, m.currentCefr);
    return [
      m.displayName,
      m.devRole,
      m.orgRole,
      m.initialCefr ?? "pending",
      m.currentCefr ?? "pending",
      delta > 0 ? `+${delta}` : String(delta),
      m.activeDays14d,
      m.currentStreak,
      m.weeklyXp,
      m.weeklyXpGoal,
      m.completedSessions,
      m.avgScore ?? "",
      m.learnUnitsDone,
      m.listeningCallsPassed,
      m.examsPassed,
      m.lastPracticeDate ?? "never",
      m.cefrLevelSource === "verified_exam"
        ? "Verified Exam"
        : m.cefrLevelSource === "self_reported_ef_set"
          ? "Self-reported (EF SET)"
          : "Internal Placement",
    ].map(sanitizeCsvCell);
  });

  return [headers.map(sanitizeCsvCell).join(","), ...rows.map((r) => r.join(","))].join(
    "\r\n"
  );
}
