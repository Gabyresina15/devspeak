import {
  analyzeSpokenTranscriptMetrics,
  type SpokenTranscriptMetrics,
} from "@/lib/speech/filler-detector";

/**
 * Paul Nation's 4/3/2 Fluency Automatization Technique (Nation, 1989; DeKeyser)
 * adapted for engineering standups & interviews (`90s -> 60s -> 45s`):
 *
 * Delivering the EXACT same technical message 3 times consecutively under
 * tightening time caps eliminates conceptual-planning load by Round 3, forcing
 * proceduralization (higher WPM, automatic lexical chunking, fewer fillers).
 */

export interface FluencySprintRoundSpec {
  round: 1 | 2 | 3;
  targetSeconds: 90 | 60 | 45;
  shortLabel: string;
  goalEn: string;
  goalEs: string;
}

export const FLUENCY_SPRINT_ROUNDS: readonly [
  FluencySprintRoundSpec,
  FluencySprintRoundSpec,
  FluencySprintRoundSpec,
] = [
  {
    round: 1,
    targetSeconds: 90,
    shortLabel: "Round 1 (90s)",
    goalEn: "Organize your full engineering update without rushing.",
    goalEs: "Ronda 1 (90s): Organizá toda tu idea técnica con margen de tiempo.",
  },
  {
    round: 2,
    targetSeconds: 60,
    shortLabel: "Round 2 (60s)",
    goalEn: "Deliver the EXACT same update in 60s—trim pauses and group phrases.",
    goalEs: "Ronda 2 (60s): Repetí la MISMA explicación en 60s recortando pausas.",
  },
  {
    round: 3,
    targetSeconds: 45,
    shortLabel: "Round 3 (45s)",
    goalEn: "Final 45s executive compression—speak in automatic chunks.",
    goalEs: "Ronda 3 (45s): Compresión ejecutiva final con fluidez automática.",
  },
];

export interface FluencySprintAttemptInput {
  round: 1 | 2 | 3;
  transcript: string;
  durationSeconds: number;
}

export interface FluencySprintRoundTelemetry {
  round: 1 | 2 | 3;
  targetSeconds: number;
  actualSeconds: number;
  metrics: SpokenTranscriptMetrics;
}

export interface FluencySprintComparisonReport {
  rounds: FluencySprintRoundTelemetry[];
  wpmRound1: number | null;
  wpmRound3: number | null;
  wpmGainPercent: number | null;
  fillerDeltaRound1To3: number;
  automatizationAchieved: boolean;
  summaryEn: string;
  summaryEs: string;
}

export function analyzeFluencySprintProgression(
  attempts: readonly FluencySprintAttemptInput[]
): FluencySprintComparisonReport {
  const rounds: FluencySprintRoundTelemetry[] = attempts.map((att) => {
    const spec =
      FLUENCY_SPRINT_ROUNDS.find((s) => s.round === att.round) ??
      FLUENCY_SPRINT_ROUNDS[0];
    const safeDuration = Math.max(
      8,
      att.durationSeconds > 0 ? att.durationSeconds : spec.targetSeconds
    );
    return {
      round: att.round,
      targetSeconds: spec.targetSeconds,
      actualSeconds: safeDuration,
      metrics: analyzeSpokenTranscriptMetrics(att.transcript, safeDuration),
    };
  });

  const r1 = rounds.find((r) => r.round === 1);
  const r3 = rounds.find((r) => r.round === 3);

  const wpmRound1 = r1?.metrics.estimatedWpm ?? null;
  const wpmRound3 = r3?.metrics.estimatedWpm ?? null;

  const wpmGainPercent =
    wpmRound1 && wpmRound1 > 0 && wpmRound3 !== null
      ? Math.round(((wpmRound3 - wpmRound1) / wpmRound1) * 100)
      : null;

  const fillerDeltaRound1To3 =
    (r3?.metrics.totalFillerCount ?? 0) - (r1?.metrics.totalFillerCount ?? 0);

  const allThreeSubstantive =
    rounds.length === 3 && rounds.every((r) => r.metrics.wordCount >= 18);

  const automatizationAchieved =
    allThreeSubstantive &&
    ((wpmGainPercent !== null && wpmGainPercent >= 8) ||
      fillerDeltaRound1To3 < 0 ||
      (wpmRound3 !== null && wpmRound3 >= 95));

  const gainLabel =
    wpmGainPercent !== null
      ? `${wpmGainPercent >= 0 ? "+" : ""}${wpmGainPercent}% WPM`
      : "3 rounds completed";

  return {
    rounds,
    wpmRound1,
    wpmRound3,
    wpmGainPercent,
    fillerDeltaRound1To3,
    automatizationAchieved,
    summaryEn: automatizationAchieved
      ? `Proceduralization unlocked (${gainLabel}, ${fillerDeltaRound1To3 <= 0 ? `${Math.abs(fillerDeltaRound1To3)} fewer fillers` : "steady pacing"} by Round 3). Send Round 3 to the AI evaluator below for full rubric scoring.`
      : `Completed 90s → 60s → 45s cycle (${gainLabel}). Push Round 3 slightly faster with fewer hesitations or run AI feedback on Round 3 below.`,
    summaryEs: automatizationAchieved
      ? `¡Automatización lograda (${gainLabel}, ${fillerDeltaRound1To3 <= 0 ? `${Math.abs(fillerDeltaRound1To3)} muletillas menos` : "ritmo sólido"} en Ronda 3)! Podés evaluar tu Ronda 3 con IA en 1 clic.`
      : `Ciclo 90s → 60s → 45s completado (${gainLabel}). Evaluá tu Ronda 3 con IA abajo para registrar el progreso.`,
  };
}
