import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  CEFR_PROMOTION_EXAMS,
  EF_SET_BAND_RANGES,
  EXAM_POLICY,
  evaluateExamEligibility,
  evaluateNonCompensatoryExamResult,
  getPromotionTargetForLevel,
  mapExamScoreToEfSetScale,
  scoreExamListeningSection,
  scoreExamReadingSection,
  type PromotableCefrTarget,
} from "@/lib/exam/cefr-exam";
import { FOUNDATION_UNITS } from "@/lib/learn/curriculum";
import { LISTENING_CLIPS } from "@/lib/listening/clips";
import { LlmCefrExamProductiveEvalSchema } from "@/lib/validations/ai";

describe("v8 — Official 4-Skill Non-Compensatory CEFR Promotion Exams", () => {
  it("defines strict +1 CEFR step targets from A1 through C2", () => {
    expect(getPromotionTargetForLevel("A1")).toBe("A2");
    expect(getPromotionTargetForLevel("A2")).toBe("B1");
    expect(getPromotionTargetForLevel("B1")).toBe("B2");
    expect(getPromotionTargetForLevel("B2")).toBe("C1");
    expect(getPromotionTargetForLevel("C1")).toBe("C2");
    expect(getPromotionTargetForLevel("C2")).toBeNull();
  });

  it("validates all 5 promotion exam blueprints (A2, B1, B2, C1, C2)", () => {
    const targets: PromotableCefrTarget[] = ["A2", "B1", "B2", "C1", "C2"];
    const seenIds = new Set<string>();

    for (const target of targets) {
      const bp = CEFR_PROMOTION_EXAMS[target];
      expect(bp.targetLevel).toBe(target);
      expect(getPromotionTargetForLevel(bp.fromLevel)).toBe(target);

      // 6 reading items with 4 options and valid correctIndex
      expect(bp.reading.items).toHaveLength(6);
      for (const item of bp.reading.items) {
        expect(seenIds.has(item.id)).toBe(false);
        seenIds.add(item.id);
        expect(item.options).toHaveLength(4);
        expect(item.correctIndex).toBeGreaterThanOrEqual(0);
        expect(item.correctIndex).toBeLessThan(4);
      }

      // 3 blind listening MCQs + spoken dictation line
      expect(bp.listening.scriptLines.length).toBeGreaterThanOrEqual(3);
      expect(bp.listening.questions).toHaveLength(3);
      for (const q of bp.listening.questions) {
        expect(seenIds.has(q.id)).toBe(false);
        seenIds.add(q.id);
        expect(q.options).toHaveLength(3);
        expect(q.correctIndex).toBeGreaterThanOrEqual(0);
        expect(q.correctIndex).toBeLessThan(3);
      }
      expect(bp.listening.dictationTarget.length).toBeGreaterThan(20);

      // Productive timed sections
      expect(bp.writing.minWords).toBeGreaterThanOrEqual(35);
      expect(bp.speaking.minWords).toBeGreaterThanOrEqual(30);
    }
  });

  it("scores reading and listening (65% MCQ + 35% dictation) deterministically", () => {
    const bp = CEFR_PROMOTION_EXAMS.A2;
    const perfectReading = bp.reading.items.map((i) => i.correctIndex);
    const readingRes = scoreExamReadingSection(bp, perfectReading);
    expect(readingRes).toEqual({ score: 100, correctCount: 6, totalCount: 6 });

    const halfReading = bp.reading.items.map((i, idx) =>
      idx < 3 ? i.correctIndex : (i.correctIndex + 1) % 4
    );
    expect(scoreExamReadingSection(bp, halfReading).score).toBe(50);

    const perfectListeningMcq = bp.listening.questions.map(
      (q) => q.correctIndex
    );
    const listeningRes = scoreExamListeningSection(
      bp,
      perfectListeningMcq,
      bp.listening.dictationTarget
    );
    expect(listeningRes.score).toBe(100);
    expect(listeningRes.mcqCorrectCount).toBe(3);
    expect(listeningRes.dictationAccuracy).toBe(100);
  });

  it("enforces all 5 longitudinal Mastery Gates (blocks < 5 days and blocks active 48h cooldown)", () => {
    const a1Units = new Set(
      FOUNDATION_UNITS.filter((u) => u.cefrBand === "A1").map((u) => u.slug)
    );
    const a1Listening = new Set(
      LISTENING_CLIPS.filter((c) => c.cefrBand === "A1").map(
        (c) => c.lessonSlug
      )
    );
    const fiveDays = new Set([
      "2026-12-20",
      "2026-12-22",
      "2026-12-24",
      "2026-12-26",
      "2026-12-28",
    ]);

    // 1. Cramming in 1 or 4 days MUST be blocked even when every other gate passes
    const crammedFourDays = evaluateExamEligibility({
      currentLevel: "A1",
      distinctPracticeDates: new Set([
        "2026-12-25",
        "2026-12-26",
        "2026-12-27",
        "2026-12-28",
      ]),
      completedLearnSlugs: a1Units,
      approvedListeningSlugs: a1Listening,
      completedSessionsCount: 6,
      averageSessionScore: 88,
      vaultReviewedOrMasteredCount: 10,
      activeCooldownUntilIso: null,
    });
    expect(crammedFourDays.canStartExam).toBe(false);
    expect(crammedFourDays.gatesPassedCount).toBe(4);
    expect(
      crammedFourDays.gates.find((g) => g.id === "practice_days")?.passed
    ).toBe(false);

    // 2. Active 48-hour cooldown blocks exam launch even with 5/5 gates passed
    const nowMs = Date.parse("2026-12-29T12:00:00.000Z");
    const duringCooldown = evaluateExamEligibility({
      currentLevel: "A1",
      distinctPracticeDates: fiveDays,
      completedLearnSlugs: a1Units,
      approvedListeningSlugs: a1Listening,
      completedSessionsCount: 5,
      averageSessionScore: 80,
      vaultReviewedOrMasteredCount: 4,
      activeCooldownUntilIso: "2026-12-30T18:00:00.000Z",
      nowMs,
    });
    expect(duringCooldown.gatesPassedCount).toBe(5);
    expect(duringCooldown.cooldownActive).toBe(true);
    expect(duringCooldown.canStartExam).toBe(false);

    // 3. Once 48-hour cooldown expires and all 5 gates pass -> unlocked!
    const unlocked = evaluateExamEligibility({
      currentLevel: "A1",
      distinctPracticeDates: fiveDays,
      completedLearnSlugs: a1Units,
      approvedListeningSlugs: a1Listening,
      completedSessionsCount: 5,
      averageSessionScore: 80,
      vaultReviewedOrMasteredCount: 4,
      activeCooldownUntilIso: "2026-12-29T08:00:00.000Z",
      nowMs,
    });
    expect(unlocked.cooldownActive).toBe(false);
    expect(unlocked.canStartExam).toBe(true);
    expect(unlocked.targetLevel).toBe("A2");
  });

  it("enforces non-compensatory 4-skill floors (high Reading cannot mask weak Listening or Speaking)", () => {
    // High overall (83 >= 75), but Listening = 55 (< 65 floor) -> MUST FAIL
    const weakListening = evaluateNonCompensatoryExamResult({
      fromLevel: "A1",
      targetLevel: "A2",
      readingScore: 100,
      listeningScore: 55,
      writingScore: 90,
      speakingScore: 85,
    });
    expect(weakListening.overallScore).toBe(83);
    expect(weakListening.passed).toBe(false);
    expect(weakListening.blockingSkills).toEqual(["listening"]);
    expect(weakListening.efSetEquivalent).toBeGreaterThanOrEqual(
      EF_SET_BAND_RANGES.A1.min
    );
    expect(weakListening.efSetEquivalent).toBeLessThanOrEqual(
      EF_SET_BAND_RANGES.A1.max
    );
    expect(weakListening.skillProfile.listening.achievedLevelLabel).toBe("A1");
    expect(weakListening.skillProfile.reading.achievedLevelLabel).toBe("A2");

    // Every individual floor cleared (R:72>=70, L:70>=65, W:70>=65, S:70>=65),
    // but overall = 71 (< 75 cut score) -> MUST FAIL on overall
    const belowOverallCut = evaluateNonCompensatoryExamResult({
      fromLevel: "A2",
      targetLevel: "B1",
      readingScore: 72,
      listeningScore: 70,
      writingScore: 70,
      speakingScore: 70,
    });
    expect(belowOverallCut.overallScore).toBe(71);
    expect(belowOverallCut.passed).toBe(false);
    expect(belowOverallCut.blockingSkills).toEqual(["overall"]);

    // All 4 floors AND overall >= 75 cleared -> PROMOTED & mapped into target EF SET band
    const promoted = evaluateNonCompensatoryExamResult({
      fromLevel: "B1",
      targetLevel: "B2",
      readingScore: 84,
      listeningScore: 78,
      writingScore: 76,
      speakingScore: 82,
    });
    expect(promoted.overallScore).toBe(80);
    expect(promoted.passed).toBe(true);
    expect(promoted.blockingSkills).toEqual([]);
    expect(promoted.efSetEquivalent).toBeGreaterThanOrEqual(
      EF_SET_BAND_RANGES.B2.min
    );
    expect(promoted.efSetEquivalent).toBeLessThanOrEqual(
      EF_SET_BAND_RANGES.B2.max
    );
    expect(
      mapExamScoreToEfSetScale("C1", "C2", EXAM_POLICY.cutScores.overall, true)
    ).toBe(EF_SET_BAND_RANGES.C2.min);
  });

  it("keeps productive AI rubric schema strictly compatible with Meta Muse (zero .optional())", () => {
    const parsed = LlmCefrExamProductiveEvalSchema.safeParse({
      writingScore: 78,
      writingTaskAchievement: 80,
      writingGrammarAccuracy: 76,
      writingLexicalRange: 77,
      writingCoherence: 79,
      writingFeedback: "Clear async structure with accurate tense contrast.",
      speakingScore: 74,
      speakingFluency: 75,
      speakingGrammar: 72,
      speakingNaturalness: 74,
      speakingTaskFulfillment: 75,
      speakingFeedback: "Solid spoken walkthrough with low filler density.",
      overallDiagnosticSummary: "Candidate meets all B1 threshold criteria.",
      extractedErrors: [],
    });
    expect(parsed.success).toBe(true);

    const aiSchemaSource = fs.readFileSync(
      path.join(process.cwd(), "src/lib/validations/ai.ts"),
      "utf8"
    );
    const codeWithoutComments = aiSchemaSource.replace(
      /\/\*[\s\S]*?\*\/|\/\/.*$/gm,
      ""
    );
    expect(codeWithoutComments).not.toContain(".optional()");
  });

  it("hardens 0008_cefr_promotion_exams.sql with FORCE RLS, SELECT-only grants, 48h cooldown, and SQL gates", () => {
    const sql = fs.readFileSync(
      path.join(
        process.cwd(),
        "supabase/migrations/0008_cefr_promotion_exams.sql"
      ),
      "utf8"
    );

    expect(sql).toContain(
      "alter table public.cefr_exam_attempts enable row level security;"
    );
    expect(sql).toContain(
      "alter table public.cefr_exam_attempts force row level security;"
    );
    expect(sql).toContain(
      "revoke all on table public.cefr_exam_attempts from anon, public, authenticated;"
    );
    expect(sql).toContain(
      "grant select on table public.cefr_exam_attempts to authenticated;"
    );
    expect(sql).toContain("security definer");
    expect(sql).toContain("set search_path = public");
    expect(sql).toContain("interval '48 hours'");
    expect(sql).toContain("v_distinct_days < 5");
  });
});
