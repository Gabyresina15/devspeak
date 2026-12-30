import type { CefrLevel } from "@/types/database";
import { CEFR_LEVELS } from "@/lib/validations/domain";

export interface FormulaBlock {
  pattern: string;
  exampleEn: string;
  translationEs: string;
  pronunciationTip: string;
}

export interface HispanicTrapCard {
  wrongEn: string;
  whyWrongEs: string;
  whyWrongEn: string;
  naturalEn: string;
  patternKey: string;
}

export interface DialogueTurnLine {
  speaker: string;
  textEn: string;
  translationEs: string;
  highlightedChunk: string;
}

/**
 * Full server-side drill definition including answer keys.
 * NEVER ship `FOUNDATION_UNITS` containing these keys to client components (SEC-06).
 */
export type FoundationDrill =
  | {
      id: string;
      type: "token_assembly";
      instructionEs: string;
      instructionEn: string;
      availableTokens: readonly string[];
      expectedTokens: readonly string[];
      explanationEs: string;
      explanationEn: string;
    }
  | {
      id: string;
      type: "trap_choice";
      promptEs: string;
      promptEn: string;
      options: readonly [string, string, string];
      correctIndex: 0 | 1 | 2;
      explanationEs: string;
      explanationEn: string;
    }
  | {
      id: string;
      type: "guided_fill";
      instructionEs: string;
      instructionEn: string;
      sentenceBefore: string;
      sentenceAfter: string;
      acceptedAnswers: readonly string[];
      hintPlaceholder: string;
      explanationEs: string;
      explanationEn: string;
    };

/**
 * Client-safe drill definition stripped of `expectedTokens`, `correctIndex`,
 * `acceptedAnswers`, and post-check explanations (SEC-06).
 */
export type ClientFoundationDrill =
  | {
      id: string;
      type: "token_assembly";
      instructionEs: string;
      instructionEn: string;
      availableTokens: readonly string[];
    }
  | {
      id: string;
      type: "trap_choice";
      promptEs: string;
      promptEn: string;
      options: readonly [string, string, string];
    }
  | {
      id: string;
      type: "guided_fill";
      instructionEs: string;
      instructionEn: string;
      sentenceBefore: string;
      sentenceAfter: string;
      hintPlaceholder: string;
    };

export interface ClientFoundationUnit {
  slug: string;
  unitNumber: number;
  cefrBand: CefrLevel;
  estimatedMinutes: number;
  title: string;
  goalEs: string;
  goalEn: string;
  teach: {
    coreRuleEs: string;
    coreRuleEn: string;
    formulaBlocks: readonly FormulaBlock[];
    hispanicTrap: HispanicTrapCard;
  };
  inputDialogue: {
    contextLabel: string;
    lines: readonly DialogueTurnLine[];
  };
  drills: readonly [
    ClientFoundationDrill,
    ClientFoundationDrill,
    ClientFoundationDrill,
  ];
  outputBridge: {
    readyPromptEs: string;
    readyPromptEn: string;
    targetHref: string;
    targetLabel: string;
  };
}

export interface UnitPretestChallenge {
  questionEs: string;
  questionEn: string;
  options: readonly [string, string];
  correctIndex: 0 | 1;
  primeMessagePassEs: string;
  primeMessagePassEn: string;
  primeMessageFailEs: string;
  primeMessageFailEn: string;
}

export function getRecommendedNextClientUnit<
  T extends { slug: string; cefrBand: CefrLevel },
>(
  units: readonly T[],
  completedSlugs: ReadonlySet<string>,
  userCefrLevel: CefrLevel
): T | null {
  const userIdx = CEFR_LEVELS.indexOf(userCefrLevel);

  if (userIdx <= 1) {
    return units.find((u) => !completedSlugs.has(u.slug)) ?? null;
  }

  const atOrAboveBand = units.find(
    (u) =>
      CEFR_LEVELS.indexOf(u.cefrBand) >= Math.min(userIdx, 3) &&
      !completedSlugs.has(u.slug)
  );
  if (atOrAboveBand) return atOrAboveBand;

  return units.find((u) => !completedSlugs.has(u.slug)) ?? null;
}

export function buildUnitPretestChallenge(unit: {
  unitNumber: number;
  teach: { hispanicTrap: HispanicTrapCard };
}): UnitPretestChallenge {
  const naturalFirst = unit.unitNumber % 2 === 0;
  const options: readonly [string, string] = naturalFirst
    ? [unit.teach.hispanicTrap.naturalEn, unit.teach.hispanicTrap.wrongEn]
    : [unit.teach.hispanicTrap.wrongEn, unit.teach.hispanicTrap.naturalEn];

  return {
    questionEs:
      "Micro-Pretest (10s antes de ver la regla): ¿Cuál de estas dos frases suena natural y correcta en un equipo internacional?",
    questionEn:
      "10-Second Pretest (guess BEFORE reading the rule to prime memory): Which phrasing is natural and accurate in a global team?",
    options,
    correctIndex: naturalFirst ? 0 : 1,
    primeMessagePassEs:
      "¡Intuición afilada! Ahora confirmá abajo la regla exacta para poder aplicarla bajo presión.",
    primeMessagePassEn:
      "Sharp intuition! Confirm the structural rule below so you can deploy it automatically under pressure.",
    primeMessageFailEs:
      "¡Excelente que haya saltado ahora! Fallar el pretest activa atención selectiva (Productive Failure): mirá abajo exactamente por qué era una trampa.",
    primeMessageFailEn:
      "Productive Failure activated! Guessing the trap first primes your brain to encode the rule below 2x deeper.",
  };
}

function normalizeAnswerText(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[.,!?;:]+$/g, "")
    .replace(/\s+/g, " ");
}

export function evaluateFoundationDrill(
  drill: FoundationDrill,
  attempt: {
    assembledTokens?: readonly string[];
    selectedOptionIndex?: number | null;
    filledText?: string;
  }
): { passed: boolean; expectedDisplay: string } {
  switch (drill.type) {
    case "token_assembly": {
      const userJoined = (attempt.assembledTokens ?? []).join(" ").trim();
      const targetJoined = drill.expectedTokens.join(" ").trim();
      return {
        passed:
          normalizeAnswerText(userJoined) === normalizeAnswerText(targetJoined),
        expectedDisplay: targetJoined,
      };
    }
    case "trap_choice": {
      return {
        passed: attempt.selectedOptionIndex === drill.correctIndex,
        expectedDisplay: drill.options[drill.correctIndex] ?? "",
      };
    }
    case "guided_fill": {
      const userClean = normalizeAnswerText(attempt.filledText ?? "");
      const passed = drill.acceptedAnswers.some(
        (ans) => normalizeAnswerText(ans) === userClean
      );
      return {
        passed,
        expectedDisplay: drill.acceptedAnswers[0] ?? "",
      };
    }
  }
}
