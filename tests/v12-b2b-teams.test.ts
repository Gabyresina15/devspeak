import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  computeCefrStepDelta,
  generateTeamReportCsv,
  sanitizeCsvCell,
  TeamReportPayloadSchema,
} from "@/lib/team/reporting";
import robots from "@/app/robots";

describe("v12 — Multi-Tenant B2B DevSpeak for Teams & Privacy-First CTO/HR Reports", () => {
  it("computes accurate CEFR promotion step deltas", () => {
    expect(computeCefrStepDelta("A1", "A2")).toBe(1);
    expect(computeCefrStepDelta("A2", "B2")).toBe(2);
    expect(computeCefrStepDelta("B1", "B1")).toBe(0);
    expect(computeCefrStepDelta(null, "B1")).toBe(0);
  });

  it("neutralizes spreadsheet CSV formula injection vectors and applies RFC 4180 quoting", () => {
    expect(sanitizeCsvCell("=CMD|' /C calc'!A0")).toBe("'=CMD|' /C calc'!A0");
    expect(sanitizeCsvCell("=HYPERLINK(\"http://evil\",\"click\")")).toBe(
      "\"'=HYPERLINK(\"\"http://evil\"\",\"\"click\"\")\""
    );
    expect(sanitizeCsvCell("+SUM(A1:A5)")).toBe("'+SUM(A1:A5)");
    expect(sanitizeCsvCell("-100")).toBe("'-100");
    expect(sanitizeCsvCell("@HYPERLINK(x)")).toBe("'@HYPERLINK(x)");
    expect(sanitizeCsvCell('Ana "Dev", Sr.')).toBe('"Ana ""Dev"", Sr."');
    expect(sanitizeCsvCell("Gabriel Resina")).toBe("Gabriel Resina");
  });

  it("validates TeamReportPayloadSchema and generates clean executive CSV exports", () => {
    const parsed = TeamReportPayloadSchema.safeParse({
      organization: {
        id: "11111111-1111-4111-8111-111111111111",
        name: "Acme Nearshore Engineering",
        slug: "acme-nearshore-a1b2c3",
        planTier: "pilot",
        seatLimit: 15,
        memberCount: 2,
        inviteCode: "ABC123DEF4",
      },
      viewerRole: "owner",
      summary: {
        activeMembers7d: 2,
        weeklyAdoptionPercent: 100,
        totalCompletedSessions: 14,
        totalExamPasses: 1,
        avgCommunicationScore: 81,
      },
      cefrDistribution: [
        { level: "B1", count: 1 },
        { level: "B2", count: 1 },
      ],
      members: [
        {
          userId: "22222222-2222-4222-8222-222222222222",
          orgRole: "member",
          displayName: "Lucia Gomez",
          devRole: "backend",
          initialCefr: "B1",
          currentCefr: "B2",
          currentStreak: 9,
          longestStreak: 12,
          weeklyXp: 320,
          weeklyXpGoal: 250,
          totalXp: 1480,
          activeDays14d: 10,
          completedSessions: 9,
          avgScore: 84,
          learnUnitsDone: 12,
          listeningCallsPassed: 5,
          examsPassed: 1,
          lastPracticeDate: "2026-12-30",
          joinedAt: "2026-12-01T10:00:00.000Z",
        },
      ],
    });

    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const csv = generateTeamReportCsv(parsed.data);
    const lines = csv.split("\r\n");
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain("Engineer,Track,Org Role,Initial CEFR,Current CEFR,Level Gain");
    expect(lines[1]).toContain("Lucia Gomez,backend,member,B1,B2,'+1,10,9,320,250,9,84,12,5,1,2026-12-30");
  });

  it("blocks /team and /join/ from search engine indexing in robots.ts", () => {
    const rb = robots();
    const firstRule = Array.isArray(rb.rules) ? rb.rules[0] : rb.rules;
    expect(firstRule?.disallow).toContain("/team");
    expect(firstRule?.disallow).toContain("/join/");
  });

  it("hardens 0011_b2b_organizations_and_teams.sql with FORCE RLS, zero client writes, and privacy guarantees", () => {
    const sql = fs.readFileSync(
      path.join(
        process.cwd(),
        "supabase/migrations/0011_b2b_organizations_and_teams.sql"
      ),
      "utf8"
    );

    expect(sql).toContain(
      "alter table public.organizations enable row level security;"
    );
    expect(sql).toContain(
      "alter table public.organizations force row level security;"
    );
    expect(sql).toContain(
      "alter table public.organization_members enable row level security;"
    );
    expect(sql).toContain(
      "alter table public.organization_members force row level security;"
    );
    expect(sql).toContain(
      "revoke all on table public.organizations from anon, public, authenticated;"
    );
    expect(sql).toContain(
      "revoke all on table public.organization_members from anon, public, authenticated;"
    );
    expect(sql).toContain("Team seat limit reached");
    // Privacy guarantee: CTO/HR report NEVER queries private transcripts, raw Vault errors, or user emails
    expect(sql).not.toContain("session_turns");
    expect(sql).not.toContain("original_phrase");
    expect(sql).not.toContain("p.email");
  });
});
