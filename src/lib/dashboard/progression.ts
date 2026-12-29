import type { CefrLevel } from "@/types/database";
import { CEFR_LEVELS } from "@/lib/validations/domain";

export interface DailyMissionStep {
  id: "srs_queue" | "core_practice" | "speaking_drill";
  stepNumber: 1 | 2 | 3;
  estimatedMinutes: number;
  title: string;
  description: string;
  completed: boolean;
  primaryHref: string;
  primaryCtaLabel: string;
  secondaryHref: string | null;
  secondaryCtaLabel: string | null;
}

export interface DailyMissionSummary {
  steps: [DailyMissionStep, DailyMissionStep, DailyMissionStep];
  completedCount: number;
  totalCount: 3;
  progressPercent: number;
  allCompleted: boolean;
  headline: string;
}

export function buildDailyMission(params: {
  dueSrsCount: number;
  totalVaultCount: number;
  reviewedSrsTodayCount: number;
  completedCoreSessionsTodayCount: number;
  completedSpeakingTodayCount: number;
}): DailyMissionSummary {
  // Step 1: Active SRS review
  let step1: DailyMissionStep;
  if (params.dueSrsCount > 0) {
    step1 = {
      id: "srs_queue",
      stepNumber: 1,
      estimatedMinutes: 3,
      title: `Clear ${params.dueSrsCount} Due SRS Pattern${params.dueSrsCount === 1 ? "" : "s"}`,
      description:
        "Complete active recall exercises on your recurring mistakes before starting new scenarios.",
      completed: false,
      primaryHref: "/vault",
      primaryCtaLabel: "Review SRS Queue",
      secondaryHref: null,
      secondaryCtaLabel: null,
    };
  } else if (params.reviewedSrsTodayCount > 0 || params.totalVaultCount > 0) {
    step1 = {
      id: "srs_queue",
      stepNumber: 1,
      estimatedMinutes: 3,
      title: "Daily SRS Queue Clear",
      description:
        params.reviewedSrsTodayCount > 0
          ? `Reviewed ${params.reviewedSrsTodayCount} pattern${params.reviewedSrsTodayCount === 1 ? "" : "s"} today. Zero items overdue.`
          : "Zero Error Vault items overdue right now.",
      completed: true,
      primaryHref: "/vault",
      primaryCtaLabel: "Open Vault",
      secondaryHref: null,
      secondaryCtaLabel: null,
    };
  } else {
    step1 = {
      id: "srs_queue",
      stepNumber: 1,
      estimatedMinutes: 3,
      title: "Seed Your First Error Vault Pattern",
      description:
        "Run a practice module or save a custom engineering idiom to activate SM-2 spaced repetition.",
      completed: false,
      primaryHref: "/vault",
      primaryCtaLabel: "Add First Pattern",
      secondaryHref: null,
      secondaryCtaLabel: null,
    };
  }

  // Step 2: Core engineering practice (Simulator or Async Lab)
  const step2Completed = params.completedCoreSessionsTodayCount > 0;
  const step2: DailyMissionStep = {
    id: "core_practice",
    stepNumber: 2,
    estimatedMinutes: 5,
    title: step2Completed
      ? "Core Engineering Scenario Completed"
      : "Complete 1 Roleplay or Async Writing Draft",
    description: step2Completed
      ? `Finished ${params.completedCoreSessionsTodayCount} simulation/async session${params.completedCoreSessionsTodayCount === 1 ? "" : "s"} today.`
      : "Practice a Daily Standup, PR Defense, or 3-tier Slack/PR async rewrite.",
    completed: step2Completed,
    primaryHref: "/simulator",
    primaryCtaLabel: step2Completed ? "Run Another" : "Start Standup / PR",
    secondaryHref: "/async-lab",
    secondaryCtaLabel: "or Async Lab",
  };

  // Step 3: 45-60s Oral Delivery Drill
  const step3Completed = params.completedSpeakingTodayCount > 0;
  const step3: DailyMissionStep = {
    id: "speaking_drill",
    stepNumber: 3,
    estimatedMinutes: 2,
    title: step3Completed
      ? "Timed Oral Drill Completed"
      : "Deliver 1 Timed 45–60s Speaking Drill",
    description: step3Completed
      ? "Spoken pacing, filler crutches, and oral structure checked today."
      : "Speak aloud (or rehearse in text fallback) to train fluency and eliminate filler words.",
    completed: step3Completed,
    primaryHref: "/speaking",
    primaryCtaLabel: step3Completed ? "Practice Again" : "Start 60s Drill",
    secondaryHref: null,
    secondaryCtaLabel: null,
  };

  const steps: [DailyMissionStep, DailyMissionStep, DailyMissionStep] = [
    step1,
    step2,
    step3,
  ];
  const completedCount = steps.filter((s) => s.completed).length;
  const progressPercent = Math.round((completedCount / 3) * 100);
  const allCompleted = completedCount === 3;

  const headline = allCompleted
    ? "Mission accomplished! All 3 daily fluency pillars completed today."
    : `${completedCount}/3 daily pillars done — ~${steps
        .filter((s) => !s.completed)
        .reduce((sum, s) => sum + s.estimatedMinutes, 0)} min remaining.`;

  return {
    steps,
    completedCount,
    totalCount: 3,
    progressPercent,
    allCompleted,
    headline,
  };
}

export interface CefrReadinessSummary {
  currentLevel: CefrLevel;
  nextTargetLevel: CefrLevel | null;
  readinessPercent: number;
  targetSessionsCount: number;
  completedSessionsCount: number;
  averageSessionScore: number | null;
  vaultMasteryPercent: number;
  masteredVaultCount: number;
  totalVaultCount: number;
  shouldRecommendRecalibration: boolean;
  recommendationMessage: string;
}

export function getNextCefrTarget(current: CefrLevel): CefrLevel | null {
  const idx = CEFR_LEVELS.indexOf(current);
  if (idx === -1 || idx >= CEFR_LEVELS.length - 1) return null;
  return CEFR_LEVELS[idx + 1] ?? null;
}

/**
 * Computes concrete progression toward the next CEFR band from persisted user metrics:
 * - Session volume (up to 40 pts; target 8 completed sessions)
 * - Average communication score (up to 40 pts; target >= 82/100)
 * - Error Vault mastery percentage (up to 20 pts; target >= 50% mastered)
 */
export function calculateCefrReadiness(params: {
  currentLevel: CefrLevel;
  completedSessionsCount: number;
  averageSessionScore: number | null;
  totalVaultCount: number;
  masteredVaultCount: number;
}): CefrReadinessSummary {
  const TARGET_SESSIONS = 8;
  const nextTargetLevel = getNextCefrTarget(params.currentLevel);

  const vaultMasteryPercent =
    params.totalVaultCount > 0
      ? Math.min(
          100,
          Math.round((params.masteredVaultCount / params.totalVaultCount) * 100)
        )
      : 0;

  if (!nextTargetLevel) {
    return {
      currentLevel: params.currentLevel,
      nextTargetLevel: null,
      readinessPercent: 100,
      targetSessionsCount: TARGET_SESSIONS,
      completedSessionsCount: params.completedSessionsCount,
      averageSessionScore: params.averageSessionScore,
      vaultMasteryPercent,
      masteredVaultCount: params.masteredVaultCount,
      totalVaultCount: params.totalVaultCount,
      shouldRecommendRecalibration: false,
      recommendationMessage:
        "Operating at C2 Staff/Principal benchmark. Focus on high-stakes RFC persuasion and zero-lapse Vault retention.",
    };
  }

  const volumePts = Math.min(
    40,
    Math.round(
      (Math.min(params.completedSessionsCount, TARGET_SESSIONS) /
        TARGET_SESSIONS) *
        40
    )
  );

  const qualityPts =
    params.averageSessionScore !== null
      ? Math.min(40, Math.round((params.averageSessionScore / 85) * 40))
      : 0;

  const masteryPts =
    params.totalVaultCount > 0
      ? Math.min(20, Math.round((vaultMasteryPercent / 50) * 20))
      : params.completedSessionsCount >= 3
        ? 10
        : 0;

  const readinessPercent = Math.min(
    100,
    Math.max(5, volumePts + qualityPts + masteryPts)
  );

  const shouldRecommendRecalibration =
    readinessPercent >= 78 &&
    params.completedSessionsCount >= 5 &&
    (params.averageSessionScore ?? 0) >= 75;

  const recommendationMessage = shouldRecommendRecalibration
    ? `You reached ${readinessPercent}% readiness with strong session scores (${params.averageSessionScore}/100). Re-run the CEFR Assessment now to validate promotion to ${nextTargetLevel}!`
    : `Complete ${Math.max(0, TARGET_SESSIONS - params.completedSessionsCount)} more session(s) with >= 75 average quality and master your Error Vault patterns to unlock ${nextTargetLevel} recalibration.`;

  return {
    currentLevel: params.currentLevel,
    nextTargetLevel,
    readinessPercent,
    targetSessionsCount: TARGET_SESSIONS,
    completedSessionsCount: params.completedSessionsCount,
    averageSessionScore: params.averageSessionScore,
    vaultMasteryPercent,
    masteredVaultCount: params.masteredVaultCount,
    totalVaultCount: params.totalVaultCount,
    shouldRecommendRecalibration,
    recommendationMessage,
  };
}
