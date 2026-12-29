export interface FillerWordHit {
  filler: string;
  count: number;
}

export interface SpokenTranscriptMetrics {
  wordCount: number;
  estimatedWpm: number | null;
  totalFillerCount: number;
  fillerDensityPercent: number;
  detectedFillers: FillerWordHit[];
}

const FILLER_PATTERNS: readonly { label: string; regex: RegExp }[] = [
  { label: "um", regex: /\bum+\b/gi },
  { label: "uh", regex: /\buh+\b/gi },
  { label: "eh", regex: /\beh+\b/gi },
  { label: "erm", regex: /\berm+\b/gi },
  { label: "este (ES crutch)", regex: /\beste\b/gi },
  { label: "o sea (ES crutch)", regex: /\bo\s+sea\b/gi },
  { label: "you know", regex: /\byou\s+know\b/gi },
  { label: "basically", regex: /\bbasically\b/gi },
  { label: "literally", regex: /\bliterally\b/gi },
  { label: "kind of", regex: /\bkind\s+of\b/gi },
  { label: "sort of", regex: /\bsort\s+of\b/gi },
  { label: "so yeah", regex: /\bso\s+yeah\b/gi },
];

/**
 * Deterministically analyzes an oral transcript for speaking pace (WPM)
 * and English/Spanish spoken filler crutches.
 */
export function analyzeSpokenTranscriptMetrics(
  transcript: string,
  durationSeconds: number | null
): SpokenTranscriptMetrics {
  const words = transcript
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0);
  const wordCount = words.length;

  const detectedFillers: FillerWordHit[] = [];
  let totalFillerCount = 0;

  for (const item of FILLER_PATTERNS) {
    const matches = transcript.match(item.regex);
    if (matches && matches.length > 0) {
      detectedFillers.push({
        filler: item.label,
        count: matches.length,
      });
      totalFillerCount += matches.length;
    }
  }

  detectedFillers.sort((a, b) => b.count - a.count);

  const estimatedWpm =
    durationSeconds && durationSeconds >= 8 && wordCount > 0
      ? Math.round((wordCount / durationSeconds) * 60)
      : null;

  const fillerDensityPercent =
    wordCount > 0
      ? Number(((totalFillerCount / wordCount) * 100).toFixed(1))
      : 0;

  return {
    wordCount,
    estimatedWpm,
    totalFillerCount,
    fillerDensityPercent,
    detectedFillers,
  };
}
