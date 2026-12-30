import type {
  ConnectedSpeechDrill,
  DictationScoreResult,
} from "@/lib/listening/types";

function tokenizeForDictation(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 0);
}

/**
 * Evaluates a learner's listening dictation attempt with forgiving punctuation/case
 * handling while catching genuinely missed content words.
 */
export function scoreListeningDictation(
  targetSentence: string,
  userAttempt: string
): DictationScoreResult {
  const expected = tokenizeForDictation(targetSentence);
  const actual = tokenizeForDictation(userAttempt);

  if (expected.length === 0) {
    return {
      accuracyPercent: 100,
      passed: true,
      matchedWords: 0,
      totalExpectedWords: 0,
      missingKeywords: [],
    };
  }

  const remaining = new Map<string, number>();
  for (const w of actual) {
    remaining.set(w, (remaining.get(w) ?? 0) + 1);
  }

  let matched = 0;
  const missing: string[] = [];

  for (const word of expected) {
    const count = remaining.get(word) ?? 0;
    if (count > 0) {
      matched += 1;
      remaining.set(word, count - 1);
    } else if (word.length >= 3 && !missing.includes(word)) {
      missing.push(word);
    }
  }

  const accuracyPercent = Math.round((matched / expected.length) * 100);
  return {
    accuracyPercent,
    passed: accuracyPercent >= 75,
    matchedWords: matched,
    totalExpectedWords: expected.length,
    missingKeywords: missing.slice(0, 5),
  };
}

export const CONNECTED_SPEECH_DRILLS: readonly ConnectedSpeechDrill[] = [
  {
    id: "cs-didja-pr",
    cefrBand: "A1",
    phenomenon: "assimilation",
    phenomenonLabel: "Assimilation (/d/ + /j/ → /dʒ/)",
    spokenAudioText: "Did you get a chance to check the pull request?",
    acousticApproximation: '"Didja getta chance tuh check the pull request?"',
    canonicalUnreducedText: "Did you get a chance to check the pull request?",
    playbackRate: 1.05,
    explanationEs:
      "En llamadas reales, «Did you» casi nunca suena separado: la /d/ + /y/ se fusionan en «Didja» y «get a» se pega como «getta».",
    explanationEn:
      "In natural speech, 'Did + you' coalesces into 'Didja' and 'to' reduces to weak '/tə/'.",
  },
  {
    id: "cs-gonna-rollback",
    cefrBand: "A2",
    phenomenon: "weak_form",
    phenomenonLabel: "Reduction ('going to' → 'gonna')",
    spokenAudioText: "We are going to have to roll it back before five.",
    acousticApproximation: '"We\'re gonna hafta roll-it-back before five."',
    canonicalUnreducedText: "We are going to have to roll it back before five.",
    playbackRate: 1.05,
    explanationEs:
      "«going to» se reduce a «gonna», «have to» suena «hafta» y «roll it» se encadena como una sola palabra «rollit».",
    explanationEn:
      "High-frequency auxiliary chains ('going to have to') compress acoustically into 'gonna hafta' while content words carry stress.",
  },
  {
    id: "cs-couldja-spinup",
    cefrBand: "A2",
    phenomenon: "linking",
    phenomenonLabel: "Coalescence + Phrasal Linking",
    spokenAudioText: "Could you spin up a fresh preview branch for QA?",
    acousticApproximation: '"Couldja spin-up-uh fresh preview branch fer QA?"',
    canonicalUnreducedText: "Could you spin up a fresh preview branch for QA?",
    playbackRate: 1.05,
    explanationEs:
      "«Could you» suena «Couldja», «spin up a» se une sin pausas («spin-up-uh») y «for» se debilita a «fer».",
    explanationEn:
      "'Could you' -> 'Couldja', consonant-to-vowel linking joins 'spin_up_a', and 'for' weakens to '/fər/'.",
  },
  {
    id: "cs-shoulda-caught",
    cefrBand: "B1",
    phenomenon: "weak_form",
    phenomenonLabel: "Modal + 'have' Reduction ('shoulda')",
    spokenAudioText: "I should have caught that null check in staging.",
    acousticApproximation: '"I shoulda caught that null check in staging."',
    canonicalUnreducedText: "I should have caught that null check in staging.",
    playbackRate: 1.08,
    explanationEs:
      "«should have» en habla rápida suena «shoulda» (/ʃʊdə/). Nunca se escribe «should of», siempre es «should have».",
    explanationEn:
      "Unstressed 'have' after modals reduces to schwa '/ə/' ('shoulda', 'coulda', 'woulda').",
  },
  {
    id: "cs-hold-off-merging",
    cefrBand: "B1",
    phenomenon: "flap_t",
    phenomenonLabel: "Catenation & Unreleased Stops",
    spokenAudioText: "Let us hold off on merging until the tests pass.",
    acousticApproximation: '"Let\'s hold-off-on merging till the tests pass."',
    canonicalUnreducedText: "Let us hold off on merging until the tests pass.",
    playbackRate: 1.08,
    explanationEs:
      "«hold off on» se pega en un solo bloque rítmico («hold-off-on») y «until» suele acortarse oralmente a «till».",
    explanationEn:
      "Consecutive vowel-initial prepositions ('off on') link seamlessly onto preceding final consonants.",
  },
  {
    id: "cs-outta-memory",
    cefrBand: "B2",
    phenomenon: "flap_t",
    phenomenonLabel: "Flap-T + Preposition Reduction ('outta')",
    spokenAudioText: "The worker ran out of memory right after deployment.",
    acousticApproximation: '"The worker ran outta memory righ-dafter deployment."',
    canonicalUnreducedText: "The worker ran out of memory right after deployment.",
    playbackRate: 1.1,
    explanationEs:
      "En inglés norteamericano, la /t/ entre vocales vibra suave como una /r/ española: «out of» → «outta», «right after» → «righ-dafter».",
    explanationEn:
      "Intervocalic /t/ voices into an alveolar flap: 'out of' -> 'outta' and 'right after' -> 'righ-dafter'.",
  },
  {
    id: "cs-wanna-align",
    cefrBand: "B2",
    phenomenon: "elision",
    phenomenonLabel: "T-Elision & Weak Function Words",
    spokenAudioText: "I just want to make sure we are aligned on scope.",
    acousticApproximation: '"I jus\' wanna make sure we\'re aligned-on scope."',
    canonicalUnreducedText: "I just want to make sure we are aligned on scope.",
    playbackRate: 1.12,
    explanationEs:
      "La /t/ final de «just» desaparece antes de consonante («jus'») y «want to» suena «wanna».",
    explanationEn:
      "Word-final /t/ after /s/ ('just') commonly elides before consonants in rapid professional speech.",
  },
  {
    id: "cs-wouldntve-scaled",
    cefrBand: "C1",
    phenomenon: "weak_form",
    phenomenonLabel: "Double Contraction ('wouldn't've')",
    spokenAudioText: "That synchronous loop would not have scaled under peak load.",
    acousticApproximation: '"That synchronous loop wouldn\'t\'ve scaled under peak load."',
    canonicalUnreducedText:
      "That synchronous loop would not have scaled under peak load.",
    playbackRate: 1.14,
    explanationEs:
      "En discusiones de arquitectura C1, «would not have» se contrae oralmente en tres sílabas rápidas: «wouldn't've» (/ˈwʊdəntəv/).",
    explanationEn:
      "Spoken counterfactuals frequently compress 'would not have' into '/ˈwʊdəntəv/' while stressing 'scaled' and 'peak load'.",
  },
];

const CONTRACTION_EXPANSIONS: readonly [RegExp, string][] = [
  [/\bwere\b/g, "we are"],
  [/\blets\b/g, "let us"],
  [/\bwouldntve\b/g, "would not have"],
  [/\bwouldnt\b/g, "would not"],
  [/\bshouldve\b/g, "should have"],
  [/\bcouldve\b/g, "could have"],
  [/\btill\b/g, "until"],
];

function normalizeConnectedDecode(text: string): string {
  let clean = text
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  for (const [pattern, replacement] of CONTRACTION_EXPANSIONS) {
    clean = clean.replace(pattern, replacement);
  }
  return clean;
}

export function scoreConnectedSpeechDecode(
  drill: ConnectedSpeechDrill,
  userAttempt: string
): DictationScoreResult {
  const normTarget = normalizeConnectedDecode(drill.canonicalUnreducedText);
  const normUser = normalizeConnectedDecode(userAttempt);
  return scoreListeningDictation(normTarget, normUser);
}
