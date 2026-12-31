import { z } from "zod";
import { CefrLevelSchema, ErrorCategorySchema } from "@/lib/validations/domain";

/**
 * STRICT JSON SCHEMA CONTRACT FOR api.meta.ai/v1 (Muse family):
 * - NEVER use `.optional()` on any LLM output property.
 * - Every property must be required; use `.nullable()` when a field does not apply.
 */

export const LlmExtractedErrorSchema = z.object({
  patternKey: z
    .string()
    .describe(
      "Canonical snake_case linguistic pattern identifier for semantic deduplication, e.g. 'false_friend_actually', 'past_simple_regular_ed', 'preposition_depend_on', 'missing_subject_pronoun'."
    ),
  category: ErrorCategorySchema,
  originalPhrase: z
    .string()
    .describe("Exact phrase written or spoken by the learner containing the issue."),
  correctedPhrase: z
    .string()
    .describe("Natural, accurate technical English replacement."),
  explanation: z
    .string()
    .describe(
      "Concise pedagogical explanation (in Spanish for A1-A2, in English for B1-C2)."
    ),
  technicalContext: z
    .string()
    .nullable()
    .describe(
      "Short engineering context note (e.g. 'Daily standup status', 'PR review hedging') or null."
    ),
});

export type LlmExtractedError = z.infer<typeof LlmExtractedErrorSchema>;

export const LlmKeywordItemSchema = z.object({
  term: z.string(),
  translationEs: z.string(),
});

export const LlmScaffoldingSchema = z.object({
  sentenceStarters: z.array(z.string()),
  keywordBank: z.array(LlmKeywordItemSchema),
  hintEs: z.string().nullable(),
});

export type LlmScaffolding = z.infer<typeof LlmScaffoldingSchema>;

// Krashen i+1 Lexical Work Chunk (flat & strict)
export const LlmWorkChunkSchema = z.object({
  phrase: z
    .string()
    .describe(
      "Reusable high-frequency engineering collocation calibrated 1 step above the learner's active CEFR level (e.g. 'I'm currently blocked on...', 'Could we align on the trade-offs?')."
    ),
  targetCefr: CefrLevelSchema,
  usageNote: z
    .string()
    .describe(
      "Short translation & usage cue in Spanish for A1-A2, or concise register/usage note in English for B1-C2."
    ),
});

export type LlmWorkChunk = z.infer<typeof LlmWorkChunkSchema>;

// 3-Tier Progressive Retrieval Hints (Active Retrieval + Low Affective Filter)
export const LlmProgressiveHintsSchema = z.object({
  level1Keywords: z
    .array(z.string())
    .describe("3 key English connectors or technical verbs to unlock recall."),
  level2SentenceStarter: z
    .string()
    .describe("Guided sentence frame with blanks, e.g. 'Right now I am focusing on ___, and I need input on ___.'"),
  level3ModelExample: z
    .string()
    .describe("Complete natural example response answering the prompt."),
  hintNoteEs: z
    .string()
    .nullable()
    .describe("Concise Spanish guidance note for A1-A2 (or B1-B2 when requested), else null."),
});

export type LlmProgressiveHints = z.infer<typeof LlmProgressiveHintsSchema>;

// 1. Placement Test Evaluation (Smart tier: muse-spark-1.3)
export const LlmPlacementEvaluationSchema = z.object({
  assignedLevel: CefrLevelSchema,
  writingScore: z
    .number()
    .describe("Integer score from 0 to 100 for written technical communication."),
  grammarAccuracyScore: z
    .number()
    .describe("Integer score from 0 to 100 for functional grammar control."),
  technicalClarityScore: z
    .number()
    .describe("Integer score from 0 to 100 for clarity and professional tone."),
  rationaleEn: z
    .string()
    .describe("2-3 sentence assessment summary in professional English."),
  rationaleEs: z
    .string()
    .describe("2-3 sentence assessment summary in clear Spanish for A1-A2 accessibility."),
  strengths: z
    .array(z.string())
    .describe("2-3 specific communication strengths observed."),
  priorityFocusAreas: z
    .array(z.string())
    .describe("2-3 concrete skills to train next to reach the next CEFR level."),
  extractedErrors: z
    .array(LlmExtractedErrorSchema)
    .describe(
      "Real errors detected in the learner's open responses (0 to 5 items) to seed their Error Vault."
    ),
});

export type LlmPlacementEvaluation = z.infer<
  typeof LlmPlacementEvaluationSchema
>;

// 2. Active SRS Exercise Grading (Fast tier: muse-ember-1.1)
export const LlmSrsGradeSchema = z.object({
  grade: z
    .number()
    .describe(
      "SM-2 integer grade from 0 to 5: 5=perfect & natural, 4=correct alternative phrasing, 3=understandable with minor slip, 2=missed target pattern, 1=repeated old error, 0=unrelated."
    ),
  isAcceptable: z.boolean(),
  feedback: z
    .string()
    .describe(
      "1-2 sentence explanation comparing the learner's attempt against the target pattern (in Spanish for A1-A2, English for B1-C2)."
    ),
  idealAnswer: z
    .string()
    .describe("Clean canonical technical sentence applying the pattern."),
});

export type LlmSrsGrade = z.infer<typeof LlmSrsGradeSchema>;

// 3. Remote Work Simulator Interactive Turn (Fast tier: muse-ember-1.1)
export const LlmSimulatorTurnResponseSchema = z.object({
  interlocutorReply: z
    .string()
    .describe(
      "In-character response from the Tech Lead, PR Reviewer, Pair Engineer, or Interviewer ending with a realistic follow-up question."
    ),
  microCoachNote: z
    .string()
    .describe(
      "Brief tactical coaching note on the learner's message (in Spanish for A1-A2, in English for B1-C2)."
    ),
  reformulatedLearnerTurn: z
    .string()
    .describe(
      "How an engineer at the target CEFR level or one band higher would naturally phrase what the learner just said (converts Spanglish cleanly for A1-A2)."
    ),
  spanglishFreeTurn: z
    .boolean()
    .describe(
      "True if the learner expressed their entire turn in English without relying on Spanish words."
    ),
  workChunks: z
    .array(LlmWorkChunkSchema)
    .describe("2 to 3 reusable i+1 lexical Work Chunks relevant to this exchange."),
  progressiveHints: LlmProgressiveHintsSchema.nullable().describe(
    "3-step progressive retrieval hints to help answer the new follow-up question for A1-B1 (or B2 if requested); null for C1-C2."
  ),
  scaffolding: LlmScaffoldingSchema.nullable().describe(
    "Optional bilingual scaffolding object for A1-A2; set to null for B1-C2 unless requested."
  ),
  extractedErrors: z
    .array(LlmExtractedErrorSchema)
    .describe("0 to 4 concrete linguistic errors found in the learner's latest turn."),
});

export type LlmSimulatorTurnResponse = z.infer<
  typeof LlmSimulatorTurnResponseSchema
>;

// 4. Simulator End-of-Session Structured Report (Smart tier: muse-spark-1.3)
export const LlmActionableImprovementSchema = z.object({
  area: z.string(),
  beforeExample: z.string(),
  afterExample: z.string(),
  whyItMatters: z.string(),
});

export const LlmSessionReportSchema = z.object({
  clarityScore: z.number().describe("Integer 0-100 for communication clarity."),
  grammarScore: z.number().describe("Integer 0-100 for grammatical accuracy."),
  naturalnessScore: z
    .number()
    .describe("Integer 0-100 for idiomatic & register naturalness."),
  vocabularyScore: z
    .number()
    .describe("Integer 0-100 for technical & workplace lexical precision."),
  executiveSummary: z
    .string()
    .describe(
      "Concise overall evaluation of the session performance (in Spanish for A1-A2, English for B1-C2)."
    ),
  vocabularyUsedHighlights: z
    .array(z.string())
    .describe("3-6 effective technical terms or collocations the learner used or practiced."),
  actionableImprovements: z
    .array(LlmActionableImprovementSchema)
    .describe("2-4 high-leverage actionable upgrades with concrete before/after examples."),
  cefrProgressNote: z
    .string()
    .describe("Specific guidance on what will move the learner toward the next CEFR band."),
  extractedErrors: z
    .array(LlmExtractedErrorSchema)
    .describe("Any remaining unlogged recurring errors from the session (0 to 4)."),
});

export type LlmSessionReport = z.infer<typeof LlmSessionReportSchema>;

// 5. Async Writing Lab 3-Tier Structured Feedback (Smart tier: muse-spark-1.3)
export const LlmAsyncChangeExplanationSchema = z.object({
  changeTitle: z.string(),
  originalSegment: z.string(),
  upgradedSegment: z.string(),
  rationale: z.string(),
});

export const LlmAsyncWritingFeedbackSchema = z.object({
  minimalGrammarCorrection: z
    .string()
    .describe(
      "Tier A: Minimal grammatical & spelling fix preserving the learner's original structure and voice."
    ),
  seniorGlobalRewrite: z
    .string()
    .describe(
      "Tier B: Natural, high-signal rewrite as written by an experienced engineer in a global tech company."
    ),
  keyChangesExplanation: z
    .array(LlmAsyncChangeExplanationSchema)
    .describe(
      "Tier C: 2-5 concrete explanations of the most impactful changes (in Spanish for A1-A2, English for B1-C2)."
    ),
  toneAndImpactSummary: z
    .string()
    .describe("1-2 sentence assessment of tone, clarity, and reader impact."),
  clarityScore: z
    .number()
    .describe("Integer 0-100 for communication clarity. Never use a 0-10 scale."),
  grammarScore: z
    .number()
    .describe("Integer 0-100 for grammatical accuracy. Never use a 0-10 scale."),
  naturalnessScore: z
    .number()
    .describe("Integer 0-100 for naturalness. Never use a 0-10 scale."),
  vocabularyScore: z
    .number()
    .describe("Integer 0-100 for vocabulary. Never use a 0-10 scale."),
  workChunks: z
    .array(LlmWorkChunkSchema)
    .describe("2 to 3 reusable i+1 lexical Work Chunks extracted from the senior rewrite."),
  scaffolding: LlmScaffoldingSchema.nullable(),
  extractedErrors: z.array(LlmExtractedErrorSchema),
});

export type LlmAsyncWritingFeedback = z.infer<
  typeof LlmAsyncWritingFeedbackSchema
>;

// 6. Speaking / Oral Transcription Evaluation (Smart tier: muse-spark-1.3)
export const LlmSpeakingEvaluationSchema = z.object({
  clarityScore: z
    .number()
    .describe("Integer 0-100 for spoken clarity. Never use a 0-10 scale."),
  grammarScore: z
    .number()
    .describe("Integer 0-100 for spoken grammar. Never use a 0-10 scale."),
  naturalnessScore: z
    .number()
    .describe("Integer 0-100 for spoken naturalness and fluency. Never use a 0-10 scale."),
  vocabularyScore: z
    .number()
    .describe("Integer 0-100 for spoken vocabulary. Never use a 0-10 scale."),
  ideaStructureFeedback: z
    .string()
    .describe(
      "Assessment of spoken thought organization, pacing, and signposting (in Spanish for A1-A2, English for B1-C2)."
    ),
  spokenGrammarFeedback: z
    .string()
    .describe("Feedback focused on spoken grammar vs unnatural literal translation."),
  naturalSpokenReformulation: z
    .string()
    .describe(
      "How a fluent engineer would deliver the exact same 45-60s spoken update aloud with natural spoken connectors."
    ),
  pronunciationAndPacingTips: z
    .array(z.string())
    .describe(
      "2-4 concrete pronunciation, stress, or rhythm tips tailored to technical terms in the transcript."
    ),
  extractedErrors: z.array(LlmExtractedErrorSchema),
});

export type LlmSpeakingEvaluation = z.infer<typeof LlmSpeakingEvaluationSchema>;

// 7. Official 4-Skill CEFR Promotion Exam Productive Rubric (Smart tier: muse-spark-1.3)
// Strict JSON Schema: zero .optional() fields.
export const LlmCefrExamProductiveEvalSchema = z.object({
  writingScore: z
    .number()
    .describe("Integer 0-100 calibrated strictly against target CEFR writing criteria."),
  writingTaskAchievement: z.number().describe("Integer 0-100."),
  writingGrammarAccuracy: z.number().describe("Integer 0-100."),
  writingLexicalRange: z.number().describe("Integer 0-100."),
  writingCoherence: z.number().describe("Integer 0-100."),
  writingFeedback: z
    .string()
    .describe("Concise diagnostic feedback on the timed writing task."),
  speakingScore: z
    .number()
    .describe("Integer 0-100 calibrated strictly against target CEFR oral criteria."),
  speakingFluency: z.number().describe("Integer 0-100."),
  speakingGrammar: z.number().describe("Integer 0-100."),
  speakingNaturalness: z.number().describe("Integer 0-100."),
  speakingTaskFulfillment: z.number().describe("Integer 0-100."),
  speakingFeedback: z
    .string()
    .describe("Concise diagnostic feedback on the timed oral speaking response."),
  overallDiagnosticSummary: z
    .string()
    .describe(
      "2-3 sentence psychometric summary explaining whether the candidate genuinely operates at the target CEFR level across productive skills."
    ),
  extractedErrors: z
    .array(LlmExtractedErrorSchema)
    .describe("Up to 5 real linguistic errors from the exam writing/speaking samples."),
});

export type LlmCefrExamProductiveEval = z.infer<
  typeof LlmCefrExamProductiveEvalSchema
>;
