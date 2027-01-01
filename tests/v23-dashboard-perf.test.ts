import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseDashboardHomePayload } from "@/lib/dashboard/home";
import { FOUNDATION_UNITS } from "@/lib/learn/curriculum";
import { FOUNDATION_UNIT_INDEX } from "@/lib/learn/unit-index";
import { calculateXpAward } from "@/lib/engagement/habit-engine";

describe("dashboard home payload", () => {
  it("keeps only typed session summaries and numeric counts", () => {
    const parsed = parseDashboardHomePayload({
      dueCount: 4,
      isFounder: false,
      vaultCount: 30,
      masteredCount: 2,
      dueSrsCount: 4,
      reviewedSrsTodayCount: 1,
      completedUnitSlugs: ["a1-u1-present-work", 12],
      recentSessions: [
        {
          id: "session-1",
          module: "standup",
          scenario_title: "Standup",
          clarity_score: 80,
          grammar_score: 70,
          naturalness_score: 75,
          vocabulary_score: 72,
          completed_at: "2027-01-01T00:00:00.000Z",
          created_at: "2027-01-01T00:00:00.000Z",
        },
        { module: "standup" },
      ],
    });

    expect(parsed.dueCount).toBe(4);
    expect(parsed.completedUnitSlugs).toEqual(["a1-u1-present-work"]);
    expect(parsed.recentSessions).toHaveLength(1);
    expect(parsed.recentSessions[0]?.clarity_score).toBe(80);
  });

  it("keeps the dashboard unit index aligned with the curriculum", () => {
    expect(FOUNDATION_UNIT_INDEX.map((unit) => unit.slug)).toEqual(
      FOUNDATION_UNITS.map((unit) => unit.slug)
    );
    expect(FOUNDATION_UNIT_INDEX.map((unit) => unit.title)).toEqual(
      FOUNDATION_UNITS.map((unit) => unit.title)
    );
  });

  it("does not import the full curriculum from the dashboard page", () => {
    const source = fs.readFileSync(
      path.join(process.cwd(), "src/app/(workspace)/dashboard/page.tsx"),
      "utf8"
    );
    expect(source).toContain("FOUNDATION_UNIT_INDEX");
    expect(source).not.toContain("@/lib/learn/curriculum");
    expect(source).toContain("getDashboardHome");
    expect(source).toContain("<Suspense");
  });
});

describe("dashboard migration", () => {
  it("adds the dashboard RPC as security invoker and the matching indexes", () => {
    const sql = fs.readFileSync(
      path.join(
        process.cwd(),
        "supabase/migrations/0019_dashboard_home_reads.sql"
      ),
      "utf8"
    );
    expect(sql).toContain("security invoker");
    expect(sql).toContain("get_dashboard_home");
    expect(sql).toContain("idx_practice_sessions_user_status_completed");
    expect(sql).toContain("idx_error_vault_items_user_recurrence");
    expect(sql).toContain(
      "grant execute on function public.get_dashboard_home() to authenticated"
    );
  });
});

describe("speaking reward label", () => {
  it("keeps the oral bonus label on the speaking XP award", () => {
    expect(calculateXpAward("speaking_evaluate").bonusLabel).toBe(
      "Oral Delivery Evaluated"
    );
  });
});
