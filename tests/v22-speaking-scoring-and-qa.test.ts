import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  canonicalizeScoreGroup,
  scoresLookLikeTenPointScale,
} from "@/lib/ai/score-scale";
import { computeNewlyUnlockedBadges } from "@/lib/engagement/habit-engine";
import {
  currentAccountConsentSnapshot,
  pendingConsentMatchesCurrent,
} from "@/lib/legal/pending-consent";
import {
  LlmAsyncWritingFeedbackSchema,
  LlmSpeakingEvaluationSchema,
} from "@/lib/validations/ai";

describe("canonical 0-100 score scale", () => {
  it("rescales a full 0-10 evaluation and leaves a 0-100 evaluation unchanged", () => {
    expect(
      canonicalizeScoreGroup({
        clarityScore: 8,
        grammarScore: 7,
        naturalnessScore: 9,
        vocabularyScore: 8,
      })
    ).toEqual({
      clarityScore: 80,
      grammarScore: 70,
      naturalnessScore: 90,
      vocabularyScore: 80,
    });

    expect(
      canonicalizeScoreGroup({
        clarityScore: 82,
        grammarScore: 76,
        naturalnessScore: 80,
        vocabularyScore: 79,
      })
    ).toEqual({
      clarityScore: 82,
      grammarScore: 76,
      naturalnessScore: 80,
      vocabularyScore: 79,
    });
  });

  it("does not rescale a mixed group where any score is already above 10", () => {
    expect(scoresLookLikeTenPointScale([8, 74, 9, 7])).toBe(false);
    expect(
      canonicalizeScoreGroup({
        clarityScore: 8,
        grammarScore: 74,
      })
    ).toEqual({
      clarityScore: 8,
      grammarScore: 74,
    });
  });

  it("documents the 0-100 scale on speaking and async schemas", () => {
    expect(LlmSpeakingEvaluationSchema.shape.clarityScore.description).toContain(
      "0-100"
    );
    expect(
      LlmAsyncWritingFeedbackSchema.shape.naturalnessScore.description
    ).toContain("0-100");
  });
});

describe("voice badge requires real audio", () => {
  it("does not unlock Voice Unlocked from a typed speaking evaluation", () => {
    const unlocked = computeNewlyUnlockedBadges(
      {
        completedSimulatorSessions: 0,
        passedFalseFriendReview: false,
        usedVoiceOrCompletedSpeaking: false,
        totalSrsReviewsCompleted: 0,
        masteredVaultItemsCount: 0,
        currentStreak: 1,
        longestStreak: 1,
        savedChunksCount: 0,
      },
      []
    );
    expect(unlocked).not.toContain("voice_unlocked");
  });

  it("unlocks Voice Unlocked only when the snapshot says voice was used", () => {
    const unlocked = computeNewlyUnlockedBadges(
      {
        completedSimulatorSessions: 0,
        passedFalseFriendReview: false,
        usedVoiceOrCompletedSpeaking: true,
        totalSrsReviewsCompleted: 0,
        masteredVaultItemsCount: 0,
        currentStreak: 1,
        longestStreak: 1,
        savedChunksCount: 0,
      },
      []
    );
    expect(unlocked).toContain("voice_unlocked");
  });

  it("stops the engagement RPC from treating any speaking drill as voice", () => {
    const sql = fs.readFileSync(
      path.join(
        process.cwd(),
        "supabase/migrations/0018_voice_badge_requires_audio.sql"
      ),
      "utf8"
    );
    expect(sql).toContain("input_modality = 'voice'");
    expect(sql).not.toContain(
      "v_action in ('speaking_evaluate', 'speaking_shadowing')"
    );
    expect(sql).not.toContain("ps.module = 'speaking_drill'");
  });
});

describe("signup consent carry-over", () => {
  it("recognizes only the current document versions", () => {
    expect(pendingConsentMatchesCurrent(currentAccountConsentSnapshot())).toBe(
      true
    );
    expect(
      pendingConsentMatchesCurrent({
        ...currentAccountConsentSnapshot(),
        privacy: "2020-01-01",
      })
    ).toBe(false);
  });
});
