import type { CefrLevel, DevRole } from "@/types/database";
import { getCefrBand } from "@/lib/ai/cefr-matrix";

export interface ShadowingWarmupSpec {
  targetSentence: string;
  helperNoteEs: string;
  focusCollocations: string[];
}

export interface ShadowingScoreResult {
  similarityScore: number;
  passedWarmup: boolean;
  matchedTokens: string[];
  missedTokens: string[];
  coachingNote: string;
}

function normalizeTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9'\s]/g, " ")
    .split(/\s+/)
    .filter((tok) => tok.length > 0);
}

/**
 * Computes lexical & sequential bigram similarity (0-100) between a model remote-work
 * sentence and the learner's oral/text shadowing repetition.
 */
export function scoreShadowingSimilarity(
  targetSentence: string,
  spokenAttempt: string
): ShadowingScoreResult {
  const targetTokens = normalizeTokens(targetSentence);
  const attemptTokens = normalizeTokens(spokenAttempt);

  if (targetTokens.length === 0 || attemptTokens.length === 0) {
    return {
      similarityScore: 0,
      passedWarmup: false,
      matchedTokens: [],
      missedTokens: targetTokens,
      coachingNote:
        "Listen to the model sentence first, then repeat it aloud or type it to warm up.",
    };
  }

  const attemptSet = new Set(attemptTokens);
  const matchedTokens: string[] = [];
  const missedTokens: string[] = [];

  for (const tok of targetTokens) {
    if (attemptSet.has(tok)) {
      matchedTokens.push(tok);
    } else if (tok.length > 2) {
      missedTokens.push(tok);
    }
  }

  const unigramRecall = matchedTokens.length / targetTokens.length;

  // Ordered bigram accuracy rewards rhythm and natural word order
  let bigramMatches = 0;
  const totalBigrams = Math.max(1, targetTokens.length - 1);
  if (targetTokens.length > 1) {
    const attemptBigrams = new Set<string>();
    for (let i = 0; i < attemptTokens.length - 1; i++) {
      attemptBigrams.add(`${attemptTokens[i]}_${attemptTokens[i + 1]}`);
    }
    for (let i = 0; i < targetTokens.length - 1; i++) {
      if (attemptBigrams.has(`${targetTokens[i]}_${targetTokens[i + 1]}`)) {
        bigramMatches += 1;
      }
    }
  } else {
    bigramMatches = unigramRecall;
  }

  const bigramScore =
    targetTokens.length > 1 ? bigramMatches / totalBigrams : unigramRecall;

  const rawScore = Math.round((unigramRecall * 0.65 + bigramScore * 0.35) * 100);
  const similarityScore = Math.max(0, Math.min(100, rawScore));
  const passedWarmup = similarityScore >= 70;

  const uniqueMissed = Array.from(new Set(missedTokens)).slice(0, 4);

  const coachingNote =
    similarityScore >= 88
      ? "Crisp articulatory match! Rhythm and key technical collocations are locked in—ready for your 60s open response."
      : passedWarmup
        ? `Solid warm-up (${similarityScore}%). Notice the linking on: ${
            uniqueMissed.length > 0 ? uniqueMissed.join(", ") : "key verbs"
          }. You're ready for the open drill.`
        : `Warm-up at ${similarityScore}%. Replay the audio once more and focus on capturing: ${uniqueMissed.join(", ")}.`;

  return {
    similarityScore,
    passedWarmup,
    matchedTokens: Array.from(new Set(matchedTokens)),
    missedTokens: uniqueMissed,
    coachingNote,
  };
}

export function getShadowingWarmupForPrompt(
  promptId: string,
  _devRole: DevRole,
  cefrLevel: CefrLevel
): ShadowingWarmupSpec {
  const band = getCefrBand(cefrLevel);

  if (promptId === "speak_60s_incident_summary") {
    if (band === "foundation") {
      return {
        targetSentence:
          "First, we rolled back the release to protect users, and now I am checking the error logs.",
        helperNoteEs:
          "Significado: Primero revertimos la versión para proteger a los usuarios, y ahora estoy revisando los logs de error.",
        focusCollocations: ["rolled back", "protect users", "error logs"],
      };
    }
    return {
      targetSentence:
        "We mitigated customer impact within five minutes by rolling back, and we're adding an integration test to prevent regressions.",
      helperNoteEs:
        "Enfatizá 'mitigated customer impact' y 'rolling back' con una breve pausa antes de 'and we're adding'.",
      focusCollocations: [
        "mitigated customer impact",
        "rolling back",
        "prevent regressions",
      ],
    };
  }

  if (promptId === "speak_60s_interview_pitch") {
    if (band === "foundation") {
      return {
        targetSentence:
          "I am a full-stack developer focused on building reliable web applications in remote teams.",
        helperNoteEs:
          "Significado: Soy desarrollador full-stack enfocado en construir aplicaciones web confiables en equipos remotos.",
        focusCollocations: [
          "focused on",
          "reliable web applications",
          "remote teams",
        ],
      };
    }
    return {
      targetSentence:
        "Over the past few years, I've specialized in shipping resilient web systems while collaborating asynchronously across time zones.",
      helperNoteEs:
        "Practicá el enlace fluido en 'specialized in shipping' y 'collaborating asynchronously'.",
      focusCollocations: [
        "specialized in shipping",
        "collaborating asynchronously",
        "across time zones",
      ],
    };
  }

  if (promptId === "speak_60s_tradeoff_defense") {
    if (band === "foundation") {
      return {
        targetSentence:
          "For this sprint, I recommend a simpler solution so we can ship safely on Friday.",
        helperNoteEs:
          "Significado: Para este sprint recomiendo una solución más simple para entregar con seguridad el viernes.",
        focusCollocations: ["For this sprint", "simpler solution", "ship safely"],
      };
    }
    return {
      targetSentence:
        "Keeping the architecture simple for this milestone lets us validate real traffic before taking on distributed complexity.",
      helperNoteEs:
        "Usá entonación firme y diplomática en 'validate real traffic' y 'taking on distributed complexity'.",
      focusCollocations: [
        "validate real traffic",
        "taking on",
        "distributed complexity",
      ],
    };
  }

  // Default: Daily standup warmup
  if (band === "foundation") {
    return {
      targetSentence:
        "Yesterday I finished the API validation, today I am writing tests, and I have no blockers.",
      helperNoteEs:
        "Significado: Ayer terminé la validación de la API, hoy estoy escribiendo tests y no tengo bloqueos.",
      focusCollocations: ["Yesterday I finished", "writing tests", "no blockers"],
    };
  }

  return {
    targetSentence:
      "Yesterday I wrapped up the webhook handler, today I'm pairing on staging tests, and I just need a quick review on PR 402.",
    helperNoteEs:
      "Ritmo natural de standup en 3 partes: 'wrapped up' -> 'pairing on' -> 'quick review on'.",
    focusCollocations: ["wrapped up", "pairing on", "quick review"],
  };
}
