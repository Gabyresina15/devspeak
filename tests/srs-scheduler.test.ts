import { describe, expect, it } from "vitest";
import { calculateNextSrsState } from "@/lib/srs/scheduler";
import {
  buildTechnicalCloze,
  scoreDeterministicSrsAttempt,
} from "@/lib/srs/exercises";

describe("SM-2 Spaced Repetition Scheduler", () => {
  const fixedNow = new Date("2026-12-26T12:00:00.000Z");

  it("advances intervals 1d -> 3d -> round(I * EF) on strong active recall", () => {
    const initial = {
      easeFactor: 2.5,
      intervalDays: 0,
      repetitions: 0,
      lapses: 0,
      recurrenceCount: 1,
    };

    const rep1 = calculateNextSrsState(initial, 5, fixedNow);
    expect(rep1.intervalDays).toBe(1);
    expect(rep1.repetitions).toBe(1);
    expect(rep1.easeFactor).toBe(2.6);

    const rep2 = calculateNextSrsState(
      { ...rep1, recurrenceCount: 1 },
      4,
      fixedNow
    );
    expect(rep2.intervalDays).toBe(3);
    expect(rep2.repetitions).toBe(2);

    const rep3 = calculateNextSrsState(
      { ...rep2, recurrenceCount: 1 },
      5,
      fixedNow
    );
    expect(rep3.intervalDays).toBeGreaterThanOrEqual(7);
    expect(rep3.repetitions).toBe(3);
  });

  it("dampens early interval expansion for high-recurrence fossilized errors", () => {
    const recurringState = {
      easeFactor: 2.3,
      intervalDays: 1,
      repetitions: 1,
      lapses: 0,
      recurrenceCount: 4,
    };

    const rep2 = calculateNextSrsState(recurringState, 4, fixedNow);
    expect(rep2.intervalDays).toBe(2);
  });

  it("resets repetitions, increments lapses, and enforces 1.30 ease-factor floor on failure", () => {
    const struggling = {
      easeFactor: 1.35,
      intervalDays: 8,
      repetitions: 3,
      lapses: 2,
      recurrenceCount: 2,
    };

    const failed = calculateNextSrsState(struggling, 1, fixedNow);
    expect(failed.repetitions).toBe(0);
    expect(failed.intervalDays).toBe(1);
    expect(failed.lapses).toBe(3);
    expect(failed.easeFactor).toBe(1.3);
    expect(failed.isMastered).toBe(false);
  });

  it("marks an item mastered after 6+ successful repetitions and 30+ day interval", () => {
    const mature = {
      easeFactor: 2.5,
      intervalDays: 20,
      repetitions: 5,
      lapses: 0,
      recurrenceCount: 1,
    };

    const mastered = calculateNextSrsState(mature, 5, fixedNow);
    expect(mastered.repetitions).toBe(6);
    expect(mastered.intervalDays).toBeGreaterThanOrEqual(30);
    expect(mastered.isMastered).toBe(true);
  });
});

describe("Active Technical Cloze & Deterministic Recall Grader", () => {
  it("masks the corrected target expression while preserving surrounding context", () => {
    const cloze = buildTechnicalCloze(
      "Actually we migrate the database",
      "We are currently migrating the database"
    );

    expect(cloze.clozeSentence).toContain("______");
    expect(cloze.maskedTarget.length).toBeGreaterThan(2);
  });

  it("awards grade 5 for exact unassisted recall, caps at 3 when hint used, and flags repeated errors with grade 1", () => {
    const perfect = scoreDeterministicSrsAttempt({
      userAnswer: "We are currently migrating the payments service.",
      correctedPhrase: "We are currently migrating the payments service.",
      originalPhrase: "Actually we migrate the payments service.",
      maskedTarget: "currently migrating",
      usedHint: false,
    });
    expect(perfect.isConfidentExactMatch).toBe(true);
    expect(perfect.grade).toBe(5);

    const hinted = scoreDeterministicSrsAttempt({
      userAnswer: "currently migrating",
      correctedPhrase: "We are currently migrating the payments service.",
      originalPhrase: "Actually we migrate the payments service.",
      maskedTarget: "currently migrating",
      usedHint: true,
    });
    expect(hinted.grade).toBe(3);

    const relapsed = scoreDeterministicSrsAttempt({
      userAnswer: "Actually we migrate the payments service",
      correctedPhrase: "We are currently migrating the payments service.",
      originalPhrase: "Actually we migrate the payments service.",
      maskedTarget: null,
      usedHint: false,
    });
    expect(relapsed.grade).toBe(1);
  });
});
