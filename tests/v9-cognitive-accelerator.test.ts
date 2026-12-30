import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  calculateNextFsrsState,
  computeFsrsRetrievability,
  evaluateActiveSelfRepair,
  intervalFromStability,
} from "@/lib/srs/fsrs";
import {
  buildUnitPretestChallenge,
  FOUNDATION_UNITS,
} from "@/lib/learn/curriculum";
import {
  CONNECTED_SPEECH_DRILLS,
  scoreConnectedSpeechDecode,
} from "@/lib/listening/clips";
import {
  analyzeFluencySprintProgression,
  FLUENCY_SPRINT_ROUNDS,
} from "@/lib/speaking/fluency-sprint";
import {
  buildMinimumViableRescuePlan,
  evaluateCefrCanDoCompetencies,
} from "@/lib/dashboard/progression";

describe("v9 — Cognitive Psychology & SLA Accelerator", () => {
  it("models exact FSRS-4.5 90% retention curve and rewards spaced recall over cramming", () => {
    // At t = S days, R(S, S) = (1 + 19/81)^(-0.5) = 0.90 exact
    expect(computeFsrsRetrievability(10, 10)).toBe(0.9);
    expect(intervalFromStability(14, 0.9)).toBe(14);

    const refNow = new Date("2026-12-30T12:00:00.000Z");

    // Early cramming (1 day after review on a 6-day stability card)
    const crammed = calculateNextFsrsState(
      {
        stabilityDays: 6,
        difficulty: 5.0,
        intervalDays: 6,
        repetitions: 2,
        lapses: 0,
        recurrenceCount: 1,
        hypercorrectionCount: 0,
        lastReviewedAtIso: "2026-12-29T12:00:00.000Z",
      },
      4,
      "confident",
      refNow
    );

    // True spaced retrieval (12 days after review on the same 6-day stability card)
    const spaced = calculateNextFsrsState(
      {
        stabilityDays: 6,
        difficulty: 5.0,
        intervalDays: 6,
        repetitions: 2,
        lapses: 0,
        recurrenceCount: 1,
        hypercorrectionCount: 0,
        lastReviewedAtIso: "2026-12-18T12:00:00.000Z",
      },
      4,
      "confident",
      refNow
    );

    expect(spaced.retrievabilityBeforeReview).toBeLessThan(
      crammed.retrievabilityBeforeReview
    );
    expect(spaced.stabilityDays).toBeGreaterThan(crammed.stabilityDays);
  });

  it("applies metacognitive confidence calibration and triggers Hypercorrection on confident errors", () => {
    const refNow = new Date("2026-12-30T12:00:00.000Z");
    const baseMemory = {
      stabilityDays: 5,
      difficulty: 5.5,
      intervalDays: 5,
      repetitions: 2,
      lapses: 0,
      recurrenceCount: 2,
      hypercorrectionCount: 0,
      lastReviewedAtIso: "2026-12-25T12:00:00.000Z",
    };

    // Lucky guess must NOT explode interval compared to confident mastery
    const luckyGuess = calculateNextFsrsState(
      baseMemory,
      5,
      "guess",
      refNow
    );
    const confidentPass = calculateNextFsrsState(
      baseMemory,
      5,
      "confident",
      refNow
    );
    expect(luckyGuess.effectiveRating).toBe(2);
    expect(confidentPass.effectiveRating).toBe(4);
    expect(luckyGuess.intervalDays).toBeLessThan(confidentPass.intervalDays);

    // High-confidence error triggers Metcalfe Hypercorrection + intra-session requeue
    const confidentFail = calculateNextFsrsState(
      baseMemory,
      1,
      "confident",
      refNow
    );
    expect(confidentFail.triggeredHypercorrection).toBe(true);
    expect(confidentFail.hypercorrectionCount).toBe(1);
    expect(confidentFail.requeueInSession).toBe(true);
    expect(confidentFail.difficulty).toBeGreaterThanOrEqual(1);
    expect(confidentFail.difficulty).toBeLessThanOrEqual(10);

    // Low-confidence error still requeues in session, without hypercorrection flag
    const guessFail = calculateNextFsrsState(baseMemory, 1, "guess", refNow);
    expect(guessFail.triggeredHypercorrection).toBe(false);
    expect(guessFail.requeueInSession).toBe(true);
  });

  it("evaluates Modified Output / Immediate Self-Repair without accepting copy-pasted faulty drafts", () => {
    const original = "Actually I work in the login bug since two days.";
    const target =
      "Right now I've been working on the login bug for two days.";

    const unchangedAttempt = evaluateActiveSelfRepair({
      targetRewrite: target,
      repairAttempt: original,
      originalFaultyDraft: original,
    });
    expect(unchangedAttempt.passed).toBe(false);

    const genuineRepair = evaluateActiveSelfRepair({
      targetRewrite: target,
      repairAttempt:
        "Right now I have been working on the login bug for two days.",
      originalFaultyDraft: original,
    });
    expect(genuineRepair.passed).toBe(true);
    expect(genuineRepair.recallPercent).toBeGreaterThanOrEqual(65);
  });

  it("generates 10s Forward-Testing Pretests across all 16 curriculum units", () => {
    expect(FOUNDATION_UNITS).toHaveLength(16);
    for (const unit of FOUNDATION_UNITS) {
      const pretest = buildUnitPretestChallenge(unit);
      expect(pretest.options).toHaveLength(2);
      expect(pretest.options[pretest.correctIndex]).toBe(
        unit.teach.hispanicTrap.naturalEn
      );
    }
  });

  it("decodes Connected Speech & Reduced Forms accurately (accepting full and contracted forms)", () => {
    expect(CONNECTED_SPEECH_DRILLS.length).toBeGreaterThanOrEqual(8);
    const gonnaDrill = CONNECTED_SPEECH_DRILLS.find(
      (d) => d.id === "cs-gonna-rollback"
    )!;
    const res = scoreConnectedSpeechDecode(
      gonnaDrill,
      "We're going to have to roll it back before five."
    );
    expect(res.passed).toBe(true);
    expect(res.accuracyPercent).toBe(100);
  });

  it("tracks Paul Nation 90->60->45s Fluency Sprint WPM acceleration and filler drop", () => {
    expect(FLUENCY_SPRINT_ROUNDS.map((r) => r.targetSeconds)).toEqual([
      90, 60, 45,
    ]);

    const storyBase =
      "Yesterday I profiled the checkout endpoint found an unindexed foreign key added a composite index in staging and cut p95 latency from two seconds to two hundred milliseconds";

    const report = analyzeFluencySprintProgression([
      {
        round: 1,
        transcript: `Um uh ${storyBase} basically you know`,
        durationSeconds: 30,
      },
      {
        round: 2,
        transcript: `Um ${storyBase}`,
        durationSeconds: 22,
      },
      {
        round: 3,
        transcript: storyBase,
        durationSeconds: 15,
      },
    ]);

    expect(report.wpmRound3).toBeGreaterThan(report.wpmRound1 ?? 0);
    expect(report.fillerDeltaRound1To3).toBeLessThan(0);
    expect(report.automatizationAchieved).toBe(true);
  });

  it("builds 2-Minute Rescue Plans, Can-Do Competencies, and safe column-level SQL grants in 0009", () => {
    const rescueDue = buildMinimumViableRescuePlan({
      practicedToday: false,
      dueSrsCount: 4,
    });
    expect(rescueDue.practicedToday).toBe(false);
    expect(rescueDue.href).toBe("/vault");

    const canDos = evaluateCefrCanDoCompetencies({
      completedLearnSlugs: new Set(["a1-u2-standup-past"]),
      approvedListeningCount: 2,
      completedStandupOrRoleplayCount: 3,
      completedAsyncCount: 2,
      completedSpeakingCount: 2,
      masteredOrCleanFalseFriendsCount: 1,
      highestRoleplayAvgScore: 84,
    });
    expect(canDos).toHaveLength(6);
    expect(canDos.every((c) => c.unlocked)).toBe(true);

    const sql0009 = fs.readFileSync(
      path.join(
        process.cwd(),
        "supabase/migrations/0009_cognitive_accelerator.sql"
      ),
      "utf8"
    );
    expect(sql0009).toContain("fsrs_stability");
    expect(sql0009).toContain("triggered_hypercorrection");
    expect(sql0009).toContain("study_trigger_if");
    expect(sql0009).not.toMatch(/grant\s+update\s*\([^)]*total_xp/i);
    expect(sql0009).not.toMatch(/grant\s+update\s*\([^)]*current_streak/i);
  });
});
