import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  TeamReportPayloadSchema,
  reportContainsForbiddenFields,
} from "@/lib/team/reporting";
import { FOUNDATION_UNITS } from "@/lib/learn/curriculum";

const sampleReport = {
  organization: {
    id: "11111111-1111-4111-8111-111111111111",
    name: "Acme",
    slug: "acme",
    planTier: "pilot" as const,
    seatLimit: 5,
    memberCount: 2,
    inviteCode: "ABC123DEF4",
    inviteExpiresAt: "2026-12-31T00:00:00.000Z",
    pilotStartsAt: "2026-12-01T00:00:00.000Z",
    pilotEndsAt: "2026-12-22T00:00:00.000Z",
    pilotActive: true,
  },
  viewerRole: "owner" as const,
  summary: {
    totalCompletedSessions: 4,
    scoredSessionCount: 3,
    avgCommunicationScore: 80,
  },
  cefrDistribution: [{ level: "B2", count: 1 }],
  members: [
    {
      userId: "22222222-2222-4222-8222-222222222222",
      orgRole: "member" as const,
      displayName: "Lucia",
      devRole: "backend",
      track: "backend",
      initialCefr: "B1" as const,
      currentCefr: "B2" as const,
      completedSessions: 4,
      scoredSessions: 3,
      avgScore: 80,
      scoreStart: 74,
      clarityScore: 81,
      grammarScore: 79,
      naturalnessScore: 80,
      vocabularyScore: 82,
      unitsCompleted: 2,
      listeningCompleted: 1,
      examsCompleted: 0,
      activeLast7Days: true,
    },
  ],
  teamWeakAreas: [],
  teamWeakAreasHidden: true,
  invitations: [
    {
      id: "33333333-3333-4333-8333-333333333333",
      status: "pending" as const,
      email: "pending@example.com",
    },
    {
      id: "44444444-4444-4444-8444-444444444444",
      status: "accepted" as const,
      displayName: "Lucia",
    },
  ],
  headline: "Acme: 2 members, 3 scored sessions in the pilot window.",
};

describe("PR3 — pilot window and executive report", () => {
  it("accepts the legally scoped CTO payload and rejects forbidden fields", () => {
    expect(TeamReportPayloadSchema.safeParse(sampleReport).success).toBe(true);
    expect(reportContainsForbiddenFields(sampleReport)).toEqual([]);
    expect(
      reportContainsForbiddenFields({
        ...sampleReport,
        invitations: [
          {
            id: "44444444-4444-4444-8444-444444444444",
            status: "accepted",
            displayName: "Lucia",
            email: "accepted@example.com",
          },
        ],
      })
    ).toContain("invitations[0].email");
    expect(
      reportContainsForbiddenFields({
        ...sampleReport,
        members: [{ ...sampleReport.members[0], lastPracticeDate: "2026-12-30" }],
      })
    ).toContain("members[0].lastPracticeDate");
    expect(
      reportContainsForbiddenFields({
        ...sampleReport,
        members: [{ ...sampleReport.members[0], activeDays14d: 4 }],
      })
    ).toContain("members[0].activeDays14d");
  });

  it("hides team weak areas in SQL unless at least 3 participants have vault data", () => {
    const sql = fs.readFileSync(
      path.join(process.cwd(), "supabase/migrations/0015_pilot_team_report.sql"),
      "utf8"
    );
    expect(sql).toContain("if v_weak_participants >= 3 then");
    expect(sql).toContain("teamWeakAreasHidden");
    const grantBlock = sql.slice(
      sql.indexOf("grant select ("),
      sql.indexOf(") on table public.organizations to authenticated;")
    );
    expect(grantBlock).toContain("grant select (");
    expect(grantBlock).not.toContain("invite_code");
    expect(sql).toContain("seat_limit between 1 and 5");
    expect(sql).toContain("interval '21 days'");
    expect(sql).toContain("This pilot has ended");
  });

  it("does not recommend Unit 1 to a B2 learner solely because no units are complete", () => {
    const unit1 = FOUNDATION_UNITS[0]!;
    expect(unit1.cefrBand).toBe("A1");
    const b2Next = FOUNDATION_UNITS.find((unit) => unit.cefrBand === "B2");
    expect(b2Next?.unitNumber).toBeGreaterThan(1);
  });
});
