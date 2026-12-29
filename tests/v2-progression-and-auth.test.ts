import { describe, expect, it } from "vitest";
import { sanitizeNextPath } from "@/lib/auth/redirect";
import {
  buildDailyMission,
  calculateCefrReadiness,
} from "@/lib/dashboard/progression";

describe("OAuth & Login Redirect Sanitization (sanitizeNextPath)", () => {
  it("preserves valid internal workspace paths and query strings", () => {
    expect(sanitizeNextPath("/simulator")).toBe("/simulator");
    expect(sanitizeNextPath("/async-lab?template=pr_description_ship")).toBe(
      "/async-lab?template=pr_description_ship"
    );
  });

  it("blocks external URLs, protocol-relative //evil.com, backslash paths, and auth loops", () => {
    expect(sanitizeNextPath("https://evil.example/phish")).toBe("/dashboard");
    expect(sanitizeNextPath("//evil.example/phish")).toBe("/dashboard");
    expect(sanitizeNextPath("/\\evil.example")).toBe("/dashboard");
    expect(sanitizeNextPath("/login?next=/vault")).toBe("/dashboard");
    expect(sanitizeNextPath("/auth/callback?code=123")).toBe("/dashboard");
    expect(sanitizeNextPath(null, "/onboarding")).toBe("/onboarding");
  });
});

describe("Today's 10-Minute Mission Builder (buildDailyMission)", () => {
  it("guides a new or overdue learner through all 3 daily pillars (0/3 completed)", () => {
    const mission = buildDailyMission({
      dueSrsCount: 4,
      totalVaultCount: 6,
      reviewedSrsTodayCount: 0,
      completedCoreSessionsTodayCount: 0,
      completedSpeakingTodayCount: 0,
    });

    expect(mission.completedCount).toBe(0);
    expect(mission.progressPercent).toBe(0);
    expect(mission.allCompleted).toBe(false);
    expect(mission.steps[0].title).toContain("4 Due SRS Patterns");
    expect(mission.steps[0].primaryHref).toBe("/vault");
    expect(mission.steps[1].primaryHref).toBe("/simulator");
    expect(mission.steps[2].primaryHref).toBe("/speaking");
  });

  it("marks all 3 steps completed (100%) once SRS queue is clear and core + speaking drills finish", () => {
    const mission = buildDailyMission({
      dueSrsCount: 0,
      totalVaultCount: 5,
      reviewedSrsTodayCount: 3,
      completedCoreSessionsTodayCount: 1,
      completedSpeakingTodayCount: 1,
    });

    expect(mission.completedCount).toBe(3);
    expect(mission.progressPercent).toBe(100);
    expect(mission.allCompleted).toBe(true);
  });
});

describe("CEFR Level-Up Readiness Engine (calculateCefrReadiness)", () => {
  it("recommends recalibration when session volume, quality score, and Vault mastery reach threshold", () => {
    const ready = calculateCefrReadiness({
      currentLevel: "B1",
      completedSessionsCount: 8,
      averageSessionScore: 84,
      totalVaultCount: 10,
      masteredVaultCount: 5,
    });

    expect(ready.nextTargetLevel).toBe("B2");
    expect(ready.readinessPercent).toBeGreaterThanOrEqual(85);
    expect(ready.vaultMasteryPercent).toBe(50);
    expect(ready.shouldRecommendRecalibration).toBe(true);
  });

  it("does not recommend recalibration prematurely when volume or scores are low", () => {
    const early = calculateCefrReadiness({
      currentLevel: "A2",
      completedSessionsCount: 2,
      averageSessionScore: 68,
      totalVaultCount: 4,
      masteredVaultCount: 0,
    });

    expect(early.nextTargetLevel).toBe("B1");
    expect(early.shouldRecommendRecalibration).toBe(false);
  });

  it("handles C2 mastery ceiling gracefully with null nextTargetLevel", () => {
    const c2 = calculateCefrReadiness({
      currentLevel: "C2",
      completedSessionsCount: 12,
      averageSessionScore: 92,
      totalVaultCount: 8,
      masteredVaultCount: 6,
    });

    expect(c2.nextTargetLevel).toBeNull();
    expect(c2.readinessPercent).toBe(100);
    expect(c2.shouldRecommendRecalibration).toBe(false);
  });
});
