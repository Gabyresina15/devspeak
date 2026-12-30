import type { CefrLevel } from "@/types/database";

export type PromotableCefrTarget = "A2" | "B1" | "B2" | "C1" | "C2";
export type ExamSkillKey = "reading" | "listening" | "writing" | "speaking";

export const EXAM_POLICY = {
  minDistinctPracticeDays: 5,
  minCompletedSessions: 4,
  minAverageSessionScore: 72,
  minVaultReviewsOrMastered: 3,
  minListeningApprovalScore: 75,
  maxListeningReplays: 2,
  cooldownHoursOnFail: 48,
  cutScores: {
    overall: 75,
    reading: 70,
    listening: 65,
    writing: 65,
    speaking: 65,
  },
} as const;

export const EF_SET_BAND_RANGES: Record<
  CefrLevel,
  { min: number; max: number; label: string }
> = {
  A1: { min: 21, max: 30, label: "Beginner (21–30)" },
  A2: { min: 31, max: 40, label: "Elementary (31–40)" },
  B1: { min: 41, max: 50, label: "Intermediate (41–50)" },
  B2: { min: 51, max: 60, label: "Upper Intermediate (51–60)" },
  C1: { min: 61, max: 70, label: "Advanced (61–70)" },
  C2: { min: 71, max: 100, label: "Proficient (71–100)" },
};

export interface ClientExamReadingQuestion {
  id: string;
  contextSnippet: string | null;
  prompt: string;
  options: readonly [string, string, string, string];
  canDoDescriptor: string;
}

export interface ClientExamListeningQuestion {
  id: string;
  prompt: string;
  options: readonly [string, string, string];
}

/**
 * Client-safe CEFR promotion exam blueprint.
 * Intentionally excludes all answer keys (`correctIndex`, `dictationTarget`)
 * so they never enter the browser bundle (SEC-06).
 */
export interface ClientCefrExamBlueprint {
  fromLevel: CefrLevel;
  targetLevel: PromotableCefrTarget;
  cefrStageName: string;
  durationMinutes: number;
  canDoSummary: string;
  reading: {
    items: readonly ClientExamReadingQuestion[];
  };
  listening: {
    playbackRate: number;
    contextLabel: string;
    scriptLines: readonly { speaker: string; textEn: string }[];
    questions: readonly [
      ClientExamListeningQuestion,
      ClientExamListeningQuestion,
      ClientExamListeningQuestion,
    ];
  };
  writing: {
    scenarioTitle: string;
    prompt: string;
    minWords: number;
    recommendedMinutes: number;
    rubricFocus: string;
  };
  speaking: {
    scenarioTitle: string;
    prompt: string;
    targetSeconds: number;
    minWords: number;
    rubricFocus: string;
  };
}

export interface MasteryGateStatus {
  id:
    | "practice_days"
    | "curriculum_units"
    | "listening_clips"
    | "practice_sessions"
    | "vault_mastery";
  label: string;
  currentValue: string;
  targetValue: string;
  passed: boolean;
  actionHref: string;
  actionLabel: string;
}

export interface ExamEligibilitySummary {
  canStartExam: boolean;
  targetLevel: PromotableCefrTarget | null;
  gatesPassedCount: number;
  totalGatesCount: number;
  gates: MasteryGateStatus[];
  cooldownUntilIso: string | null;
  cooldownActive: boolean;
}

export interface NonCompensatoryExamVerdict {
  overallScore: number;
  passed: boolean;
  blockingSkills: ("reading" | "listening" | "writing" | "speaking" | "overall")[];
  efSetEquivalent: number;
  skillProfile: Record<
    ExamSkillKey,
    {
      score: number;
      floor: number;
      metFloor: boolean;
      achievedLevelLabel: CefrLevel;
      remediationHref: string;
    }
  >;
}
