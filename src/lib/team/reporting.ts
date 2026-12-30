import { z } from "zod";
import { CEFR_LEVELS } from "@/lib/validations/domain";
import type { CefrLevel } from "@/types/database";

export const FORBIDDEN_REPORT_KEYS = [
  "activeDays14d",
  "lastPracticeDate",
  "weeklyXp",
  "weeklyXpGoal",
  "currentStreak",
  "longestStreak",
  "totalXp",
  "listeningCallsPassed",
  "learnUnitsDone",
  "email",
  "transcript",
  "practiceMinutes",
  "weakAreas",
] as const;

export const TeamMemberReportSchema = z
  .object({
    userId: z.string().uuid(),
    orgRole: z.enum(["owner", "admin", "member"]),
    displayName: z.string(),
    devRole: z.string(),
    track: z.string(),
    initialCefr: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]).nullable(),
    currentCefr: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]).nullable(),
    completedSessions: z.number(),
    scoredSessions: z.number(),
    avgScore: z.number().nullable(),
    scoreStart: z.number().nullable(),
    clarityScore: z.number().nullable(),
    grammarScore: z.number().nullable(),
    naturalnessScore: z.number().nullable(),
    vocabularyScore: z.number().nullable(),
    unitsCompleted: z.number(),
    listeningCompleted: z.number(),
    examsCompleted: z.number(),
    activeLast7Days: z.boolean(),
  })
  .strict();

export type TeamMemberReport = z.infer<typeof TeamMemberReportSchema>;

export const TeamInvitationSchema = z.union([
  z
    .object({
      id: z.string().uuid(),
      status: z.literal("pending"),
      email: z.string(),
    })
    .strict(),
  z
    .object({
      id: z.string().uuid(),
      status: z.literal("accepted"),
      displayName: z.string(),
    })
    .strict(),
]);

export const TeamReportPayloadSchema = z
  .object({
    organization: z
      .object({
        id: z.string().uuid(),
        name: z.string(),
        slug: z.string(),
        planTier: z.enum(["pilot", "team", "enterprise"]),
        seatLimit: z.number(),
        memberCount: z.number(),
        inviteCode: z.string().nullable(),
        inviteExpiresAt: z.string().nullable(),
        pilotStartsAt: z.string(),
        pilotEndsAt: z.string(),
        pilotActive: z.boolean(),
      })
      .strict(),
    viewerRole: z.enum(["owner", "admin", "member"]),
    summary: z
      .object({
        totalCompletedSessions: z.number(),
        scoredSessionCount: z.number(),
        avgCommunicationScore: z.number().nullable(),
      })
      .strict()
      .nullable(),
    cefrDistribution: z.array(
      z.object({
        level: z.string(),
        count: z.number(),
      })
    ),
    members: z.array(TeamMemberReportSchema),
    teamWeakAreas: z.array(
      z.object({
        category: z.string(),
        count: z.number(),
      })
    ),
    teamWeakAreasHidden: z.boolean(),
    invitations: z.array(TeamInvitationSchema),
    headline: z.string().nullable(),
  })
  .strict();

export type TeamReportPayload = z.infer<typeof TeamReportPayloadSchema>;

export function reportContainsForbiddenFields(payload: unknown): string[] {
  const found: string[] = [];
  const visit = (value: unknown, path: string) => {
    if (Array.isArray(value)) {
      value.forEach((item, index) => visit(item, `${path}[${index}]`));
      return;
    }
    if (value && typeof value === "object") {
      for (const [key, child] of Object.entries(value)) {
        const pendingInviteEmail =
          key === "email" &&
          value &&
          typeof value === "object" &&
          "status" in value &&
          (value as { status?: string }).status === "pending";
        if (
          (FORBIDDEN_REPORT_KEYS as readonly string[]).includes(key) &&
          !pendingInviteEmail
        ) {
          found.push(path ? `${path}.${key}` : key);
        }
        visit(child, path ? `${path}.${key}` : key);
      }
    }
  };
  visit(payload, "");
  return found;
}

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
    "Display Name",
    "Track",
    "Role",
    "Initial CEFR",
    "Current CEFR",
    "CEFR Change",
    "Average Score",
    "Score At Pilot Start",
    "Clarity",
    "Grammar",
    "Naturalness",
    "Vocabulary",
    "Completed Sessions",
    "Units Completed",
    "Listening Completed",
    "Exams Completed",
    "Active Last 7 Days",
  ];

  const rows = report.members.map((m) => {
    const delta = computeCefrStepDelta(m.initialCefr, m.currentCefr);
    return [
      m.displayName,
      m.track,
      m.devRole,
      m.initialCefr ?? "",
      m.currentCefr ?? "",
      delta,
      m.avgScore ?? "",
      m.scoreStart ?? "",
      m.clarityScore ?? "",
      m.grammarScore ?? "",
      m.naturalnessScore ?? "",
      m.vocabularyScore ?? "",
      m.completedSessions,
      m.unitsCompleted,
      m.listeningCompleted,
      m.examsCompleted,
      m.activeLast7Days ? "yes" : "no",
    ].map(sanitizeCsvCell);
  });

  return [headers.map(sanitizeCsvCell).join(","), ...rows.map((r) => r.join(","))].join(
    "\r\n"
  );
}
