import type { CefrLevel } from "@/types/database";

export interface ListeningTranscriptLine {
  speaker: string;
  textEn: string;
  translationEs: string;
}

/**
 * Client-safe comprehension question (excludes `correctIndex` and explanations
 * until graded strictly on the server — SEC-02 & SEC-06).
 */
export interface ClientListeningQuestion {
  id: string;
  questionEs: string;
  questionEn: string;
  options: readonly [string, string, string];
}

export interface ListeningComprehensionGradeResult {
  questionId: string;
  correctIndex: 0 | 1 | 2;
  selectedIndex: number | null;
  isCorrect: boolean;
  explanationEs: string;
  explanationEn: string;
}

export interface SpokenFeatureCallout {
  spokenForm: string;
  meaningEs: string;
  usageNoteEn: string;
}

export interface ClientListeningClip {
  id: string;
  lessonSlug: string;
  cefrBand: CefrLevel;
  defaultSpeed: number;
  durationLabel: string;
  scenarioTag: string;
  title: string;
  briefingEs: string;
  briefingEn: string;
  transcript: readonly ListeningTranscriptLine[];
  comprehension: readonly [ClientListeningQuestion, ClientListeningQuestion];
  dictation: {
    targetSentence: string;
    contextPromptEs: string;
    contextPromptEn: string;
  };
  spokenFeatures: readonly SpokenFeatureCallout[];
}

export interface DictationScoreResult {
  accuracyPercent: number;
  passed: boolean;
  matchedWords: number;
  totalExpectedWords: number;
  missingKeywords: string[];
}

export type ConnectedSpeechPhenomenon =
  | "assimilation"
  | "elision"
  | "linking"
  | "weak_form"
  | "flap_t";

export interface ConnectedSpeechDrill {
  id: string;
  cefrBand: CefrLevel;
  phenomenon: ConnectedSpeechPhenomenon;
  phenomenonLabel: string;
  spokenAudioText: string;
  acousticApproximation: string;
  canonicalUnreducedText: string;
  playbackRate: number;
  explanationEs: string;
  explanationEn: string;
}
