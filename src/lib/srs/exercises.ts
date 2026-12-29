import type {
  CefrLevel,
  Database,
  SrsExerciseType,
} from "@/types/database";
import type { SrsGrade } from "@/lib/srs/scheduler";

type ErrorVaultRow = Database["public"]["Tables"]["error_vault_items"]["Row"];

export interface ActiveSrsExercise {
  itemId: string;
  exerciseType: SrsExerciseType;
  badgeLabel: string;
  instruction: string;
  contextHint: string;
  promptDisplay: string;
  clozeTemplate: string | null;
  targetTokenHint: string;
}

const STOPWORDS = new Set([
  "the",
  "a",
  "an",
  "i",
  "we",
  "you",
  "they",
  "he",
  "she",
  "it",
  "to",
  "and",
  "or",
  "is",
  "are",
  "this",
  "that",
  "my",
  "our",
]);

function tokenizeNormalized(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9'\s]/g, " ")
    .split(/\s+/)
    .filter((tok) => tok.length > 0);
}

/**
 * Selects the key changed word(s) in `correctedPhrase` relative to `originalPhrase`
 * to generate a meaningful active technical cloze exercise.
 */
export function buildTechnicalCloze(
  originalPhrase: string,
  correctedPhrase: string
): { clozeSentence: string; maskedTarget: string } {
  const originalTokens = new Set(tokenizeNormalized(originalPhrase));
  const words = correctedPhrase.trim().split(/\s+/);

  let targetIndices: number[] = [];

  for (let i = 0; i < words.length; i++) {
    const cleanWord = (words[i] ?? "")
      .toLowerCase()
      .replace(/[^a-z0-9']/g, "");
    if (
      cleanWord.length >= 2 &&
      !originalTokens.has(cleanWord) &&
      !STOPWORDS.has(cleanWord)
    ) {
      targetIndices.push(i);
      if (targetIndices.length >= 2) break;
    }
  }

  if (targetIndices.length === 0 && words.length > 0) {
    // Fallback: mask the longest content word
    let bestIdx = 0;
    let bestLen = 0;
    for (let i = 0; i < words.length; i++) {
      const cleanWord = (words[i] ?? "").replace(/[^a-zA-Z0-9]/g, "");
      if (cleanWord.length > bestLen) {
        bestLen = cleanWord.length;
        bestIdx = i;
      }
    }
    targetIndices = [bestIdx];
  }

  const maskedWords: string[] = [];
  const clozeParts = words.map((word, idx) => {
    if (targetIndices.includes(idx)) {
      const stripped = word.replace(/^[.,!?;:"'(]+|[.,!?;:"')]+$/g, "");
      maskedWords.push(stripped);
      const prefix = word.match(/^[.,!?;:"'(]+/)?.[0] ?? "";
      const suffix = word.match(/[.,!?;:"')]+$/)?.[0] ?? "";
      return `${prefix}______${suffix}`;
    }
    return word;
  });

  return {
    clozeSentence: clozeParts.join(" "),
    maskedTarget: maskedWords.join(" "),
  };
}

/**
 * Rotates across 3 active recall exercise formats based on item repetition count
 * so learners never passively flip flashcards.
 */
export function buildActiveExerciseForItem(
  item: ErrorVaultRow,
  cefrLevel: CefrLevel,
  spanishSupport: boolean
): ActiveSrsExercise {
  const rotation = (item.repetitions + item.recurrence_count) % 3;
  const isBeginner =
    cefrLevel === "A1" || cefrLevel === "A2" || spanishSupport;

  if (rotation === 0) {
    const { clozeSentence, maskedTarget } = buildTechnicalCloze(
      item.original_phrase,
      item.corrected_phrase
    );

    return {
      itemId: item.id,
      exerciseType: "cloze_technical",
      badgeLabel: "Technical Cloze",
      instruction: isBeginner
        ? "Escribí la frase completa reemplazando el espacio en blanco (o solo la expresión faltante) evitando tu error original."
        : "Type the complete corrected sentence (or the exact missing expression) to fill the blank without falling into your previous pattern.",
      contextHint: `Previous mistake to avoid: "${item.original_phrase}"`,
      promptDisplay: clozeSentence,
      clozeTemplate: clozeSentence,
      targetTokenHint: `${maskedTarget.slice(0, 1)}... (${maskedTarget.split(/\s+/).length} word${maskedTarget.split(/\s+/).length > 1 ? "s" : ""})`,
    };
  }

  if (rotation === 1) {
    return {
      itemId: item.id,
      exerciseType: "rephrase_professional",
      badgeLabel: "Error Refactor",
      instruction: isBeginner
        ? "Reescribí tu frase original en inglés técnico correcto aplicando la regla aprendida."
        : "Refactor your original phrase into accurate, natural technical English.",
      contextHint: item.technical_context ?? `Pattern: ${item.pattern_key}`,
      promptDisplay: `"${item.original_phrase}"`,
      clozeTemplate: null,
      targetTokenHint: `${item.corrected_phrase.split(/\s+/).length} words target`,
    };
  }

  return {
    itemId: item.id,
    exerciseType: "translate_context",
    badgeLabel: "Context Production",
    instruction: isBeginner
      ? "Producí la oración técnica correcta aplicando esta explicación y contexto."
      : "Produce the accurate professional sentence that applies this rule in context.",
    contextHint: `Context: ${item.technical_context ?? "Engineering team communication"} • Pattern: ${item.pattern_key}`,
    promptDisplay: item.explanation,
    clozeTemplate: null,
    targetTokenHint: `Starts with "${item.corrected_phrase.split(/\s+/)[0] ?? ""}..."`,
  };
}

/**
 * Fast deterministic evaluation for exact / near-exact active recall answers,
 * also used as an offline-resilient fallback when external AI is unconfigured.
 */
export function scoreDeterministicSrsAttempt(params: {
  userAnswer: string;
  correctedPhrase: string;
  originalPhrase: string;
  maskedTarget: string | null;
  usedHint: boolean;
}): {
  isConfidentExactMatch: boolean;
  grade: SrsGrade;
  feedback: string;
} {
  const normUser = tokenizeNormalized(params.userAnswer).join(" ");
  const normTarget = tokenizeNormalized(params.correctedPhrase).join(" ");
  const normOriginal = tokenizeNormalized(params.originalPhrase).join(" ");
  const normMasked = params.maskedTarget
    ? tokenizeNormalized(params.maskedTarget).join(" ")
    : null;

  if (!normUser) {
    return {
      isConfidentExactMatch: true,
      grade: 0,
      feedback: "Empty submission. Review the target phrasing and try again tomorrow.",
    };
  }

  // Exact match to full corrected sentence or exact masked cloze expression
  if (normUser === normTarget || (normMasked && normUser === normMasked)) {
    const grade: SrsGrade = params.usedHint ? 3 : 5;
    return {
      isConfidentExactMatch: true,
      grade,
      feedback: params.usedHint
        ? "Accurate answer (assisted with hint — scheduled for a shorter confirmation interval)."
        : "Spot-on! You produced the exact natural technical phrasing.",
    };
  }

  // Learner repeated their exact old mistake
  if (normUser === normOriginal) {
    return {
      isConfidentExactMatch: true,
      grade: 1,
      feedback:
        "Careful—you reproduced the original recurring error pattern. Compare it closely with the target correction.",
    };
  }

  // Token Jaccard / containment overlap for fallback scoring
  const userTokens = new Set(tokenizeNormalized(params.userAnswer));
  const targetTokens = tokenizeNormalized(params.correctedPhrase);
  const matchedCount = targetTokens.filter((t) => userTokens.has(t)).length;
  const recallRatio =
    targetTokens.length > 0 ? matchedCount / targetTokens.length : 0;

  if (recallRatio >= 0.85) {
    return {
      isConfidentExactMatch: false,
      grade: params.usedHint ? 3 : 4,
      feedback:
        "Very close to the canonical phrasing! Minor wording difference noted.",
    };
  }

  if (recallRatio >= 0.6) {
    return {
      isConfidentExactMatch: false,
      grade: 3,
      feedback:
        "Partially aligned, though key phrasing differs from the target pattern. Keeping a short review interval.",
    };
  }

  return {
    isConfidentExactMatch: false,
    grade: 2,
    feedback:
      "Your phrasing missed the target pattern. Scheduled for tomorrow to reinforce active recall.",
  };
}
