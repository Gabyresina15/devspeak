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

// ============================================================================
// BJ Fogg Tiny Habits: 2-Minute Minimum Viable Day (Anti-Burnout Rescue Mode)
// ============================================================================

export interface MinimumViableRescuePlan {
  practicedToday: boolean;
  estimatedMinutes: 2;
  title: string;
  rationale: string;
  href: string;
  ctaLabel: string;
}

export function buildMinimumViableRescuePlan(params: {
  practicedToday: boolean;
  dueSrsCount: number;
}): MinimumViableRescuePlan {
  if (params.practicedToday) {
    return {
      practicedToday: true,
      estimatedMinutes: 2,
      title: "Today's Habit Anchor Secured",
      rationale:
        "Your daily streak is already locked in today—zero pressure if work runs late.",
      href: "/vault",
      ctaLabel: "Optional Quick Review",
    };
  }

  if (params.dueSrsCount > 0) {
    return {
      practicedToday: false,
      estimatedMinutes: 2,
      title: "2-Minute Rescue: Review 1–2 Overdue Patterns",
      rationale:
        "Exhausted after work? Clearing even 1 active FSRS recall card protects your streak without burning your Weekly Streak Freeze.",
      href: "/vault",
      ctaLabel: "Run 2-Min SRS Rescue",
    };
  }

  return {
    practicedToday: false,
    estimatedMinutes: 2,
    title: "2-Minute Rescue: 15s Guided Shadowing Warm-Up",
    rationale:
      "Short on energy? One 15-second spoken shadowing match keeps your neural habit loop alive without using your Streak Freeze.",
    href: "/speaking",
    ctaLabel: "Run 2-Min Shadowing",
  };
}

// ============================================================================
// Council of Europe CEFR Real-World Engineering Can-Do Competency Matrix
// ============================================================================

export interface EngineeringCanDoItem {
  id: string;
  cefrBand: CefrLevel;
  title: string;
  evidenceSummary: string;
  unlocked: boolean;
  practiceHref: string;
}

export function evaluateCefrCanDoCompetencies(params: {
  completedLearnSlugs: ReadonlySet<string>;
  approvedListeningCount: number;
  completedStandupOrRoleplayCount: number;
  completedAsyncCount: number;
  completedSpeakingCount: number;
  masteredOrCleanFalseFriendsCount: number;
  highestRoleplayAvgScore: number;
}): EngineeringCanDoItem[] {
  return [
    {
      id: "cando_a1_standup",
      cefrBand: "A1",
      title: "Report daily standup tasks & blockers clearly in Past/Present",
      evidenceSummary:
        params.completedLearnSlugs.has("a1-u2-standup-past") ||
        params.completedStandupOrRoleplayCount >= 1
          ? "Verified via Standup roleplay or Past Simple foundation unit"
          : "Complete Unit 2 (/learn) or 1 Daily Standup (/simulator)",
      unlocked:
        params.completedLearnSlugs.has("a1-u2-standup-past") ||
        params.completedStandupOrRoleplayCount >= 1,
      practiceHref: "/simulator",
    },
    {
      id: "cando_a2_blind_call",
      cefrBand: "A2",
      title: "Decode spoken standup & QA bug-repro calls without subtitles",
      evidenceSummary:
        params.approvedListeningCount >= 2
          ? `Verified across ${params.approvedListeningCount} blind listening calls (≥ 75%)`
          : `${params.approvedListeningCount}/2 blind engineering calls passed in /listening`,
      unlocked: params.approvedListeningCount >= 2,
      practiceHref: "/listening",
    },
    {
      id: "cando_b1_async_pr",
      cefrBand: "B1",
      title: "Write structured Slack updates, PR descriptions & bug tickets",
      evidenceSummary:
        params.completedAsyncCount >= 2
          ? `Verified across ${params.completedAsyncCount} evaluated async drafts`
          : `${params.completedAsyncCount}/2 async drafts evaluated in /async-lab`,
      unlocked: params.completedAsyncCount >= 2,
      practiceHref: "/async-lab",
    },
    {
      id: "cando_b1_false_friends",
      cefrBand: "B1",
      title: "Eliminate Hispanic false friends & literal interference in output",
      evidenceSummary:
        params.masteredOrCleanFalseFriendsCount >= 1 ||
        params.completedLearnSlugs.has("a2-u6-false-friends")
          ? "Verified via False-Friend Vault mastery or Unit 6 completion"
          : "Master 1 false-friend pattern in /vault or complete Unit 6",
      unlocked:
        params.masteredOrCleanFalseFriendsCount >= 1 ||
        params.completedLearnSlugs.has("a2-u6-false-friends"),
      practiceHref: "/vault",
    },
    {
      id: "cando_b2_spoken_delivery",
      cefrBand: "B2",
      title: "Deliver spontaneous 60s spoken technical walkthroughs smoothly",
      evidenceSummary:
        params.completedSpeakingCount >= 2
          ? `Verified across ${params.completedSpeakingCount} timed oral drills`
          : `${params.completedSpeakingCount}/2 timed 60s drills completed in /speaking`,
      unlocked: params.completedSpeakingCount >= 2,
      practiceHref: "/speaking",
    },
    {
      id: "cando_c1_diplomatic_tradeoffs",
      cefrBand: "C1",
      title: "Negotiate architectural trade-offs & push back with executive BLUF",
      evidenceSummary:
        (params.completedStandupOrRoleplayCount >= 3 &&
          params.highestRoleplayAvgScore >= 78) ||
        params.completedLearnSlugs.has("c1-u16-executive-rfc-bluf")
          ? "Verified via high-scoring simulations (≥ 78) or C1 Executive BLUF unit"
          : "Complete Unit 16 (/learn) or 3+ simulations with avg score ≥ 78",
      unlocked:
        (params.completedStandupOrRoleplayCount >= 3 &&
          params.highestRoleplayAvgScore >= 78) ||
        params.completedLearnSlugs.has("c1-u16-executive-rfc-bluf"),
      practiceHref: "/learn",
    },
  ];
}
