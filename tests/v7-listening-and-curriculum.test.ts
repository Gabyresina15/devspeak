import { describe, expect, it } from "vitest";
import { FOUNDATION_UNITS } from "@/lib/learn/curriculum";
import {
  LISTENING_CLIPS,
  scoreListeningDictation,
} from "@/lib/listening/clips";

describe("v7 expanded 16-unit A1->C1 curriculum", () => {
  it("contains 16 sequential units covering A1 through C1 while preserving all 8 v6 slugs", () => {
    expect(FOUNDATION_UNITS).toHaveLength(16);

    const legacySlugs = [
      "a1-u1-present-work",
      "a1-u2-past-yesterday",
      "a1-u3-blockers-and-help",
      "a2-u4-git-and-prs",
      "a2-u5-plans-and-estimates",
      "b1-u6-present-perfect-status",
      "b1-u7-incident-triage",
      "b2-u8-diplomatic-disagreement",
    ];

    const currentSlugs = new Set(FOUNDATION_UNITS.map((u) => u.slug));
    for (const slug of legacySlugs) {
      expect(currentSlugs.has(slug), `missing legacy slug ${slug}`).toBe(true);
    }

    const bands = new Set(FOUNDATION_UNITS.map((u) => u.cefrBand));
    expect(bands.has("A1")).toBe(true);
    expect(bands.has("A2")).toBe(true);
    expect(bands.has("B1")).toBe(true);
    expect(bands.has("B2")).toBe(true);
    expect(bands.has("C1")).toBe(true);
  });
});

describe("v7 Listening & Call Comprehension Lab", () => {
  it("defines 6 valid engineering call clips from A1 to C1 with `listen:` persistence slugs", () => {
    expect(LISTENING_CLIPS).toHaveLength(6);

    const ids = new Set<string>();
    for (const clip of LISTENING_CLIPS) {
      expect(ids.has(clip.id)).toBe(false);
      ids.add(clip.id);
      expect(clip.lessonSlug).toBe(`listen:${clip.id}`);
      expect(clip.transcript.length).toBeGreaterThanOrEqual(3);
      expect(clip.comprehension).toHaveLength(2);
      for (const q of clip.comprehension) {
        expect(q.options[q.correctIndex]).toBeTruthy();
      }
      expect(clip.dictation.targetSentence.length).toBeGreaterThan(10);
      expect(clip.spokenFeatures.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("scores spoken dictation accurately while tolerating punctuation and casing", () => {
    const target =
      "Today I am testing on staging, but I am blocked on the email key.";

    const exact = scoreListeningDictation(
      target,
      "today i am testing on staging but i am blocked on the email key"
    );
    expect(exact.accuracyPercent).toBe(100);
    expect(exact.passed).toBe(true);
    expect(exact.missingKeywords).toEqual([]);

    const partial = scoreListeningDictation(
      target,
      "Today I am testing on staging"
    );
    expect(partial.passed).toBe(false);
    expect(partial.missingKeywords).toContain("blocked");
    expect(partial.missingKeywords).toContain("email");
  });
});
