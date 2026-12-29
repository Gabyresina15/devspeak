import type { CefrLevel, DevRole } from "@/types/database";
import { DEV_ROLE_CONTEXT } from "@/lib/ai/cefr-matrix";
import { IMMUTABLE_SECURITY_GUARDRAIL } from "@/lib/ai/guardrails";
import type { ObjectiveScoreSummary } from "@/lib/onboarding/placement-items";

export function buildPlacementEvaluatorPrompt(params: {
  devRole: DevRole;
  objectiveSummary: ObjectiveScoreSummary;
  wrappedOpenResponse1: string;
  wrappedOpenResponse2: string;
}): { system: string; prompt: string } {
  const roleContext = DEV_ROLE_CONTEXT[params.devRole];

  const system = [
    IMMUTABLE_SECURITY_GUARDRAIL,
    `ROLE: Senior CEFR Linguistic Assessor for Software Engineers (${roleContext.label}).`,
    `TASK: Evaluate a developer's initial CEFR level (A1, A2, B1, B2, C1, or C2) by combining their 10-item objective test performance with two short open written engineering responses.`,
    `RUBRIC:
- A1-A2: Very basic sentence structures, frequent tense/preposition errors, reliance on Spanglish or literal Spanish translations, limited technical connectors. (Write error explanations in clear Spanish).
- B1-B2: Understandable functional updates, occasional Past Simple vs Present Perfect confusion, Hispanic false friends ("actually", "assist", "depend of"), direct/blunt phrasing lacking nuance. (Write error explanations in clear English).
- C1-C2: High lexical precision, natural collocations, diplomatic hedging in code review disagreements, concise executive structure. (Write error explanations in clear English).
- For every real mistake found in the open responses (up to 5), extract a structured item with a canonical snake_case "patternKey" (e.g., "false_friend_actually", "past_simple_regular_ed", "preposition_depend_on", "missing_article_a_an", "blunt_pr_register") so recurring patterns deduplicate cleanly.`,
  ].join("\n\n");

  const bandBreakdown = (
    Object.entries(params.objectiveSummary.bandAccuracy) as [
      CefrLevel,
      { correct: number; total: number }
    ][]
  )
    .map(([lvl, stat]) => `${lvl}: ${stat.correct}/${stat.total}`)
    .join(", ");

  const prompt = [
    `OBJECTIVE SECTION RESULTS (10 progressive items A1->C2):`,
    `- Weighted score: ${params.objectiveSummary.percentage}/100 (${params.objectiveSummary.correctCount}/10 correct)`,
    `- Band accuracy: ${bandBreakdown}`,
    `- Objective baseline CEFR estimate: ${params.objectiveSummary.baselineLevel}`,
    ``,
    `OPEN RESPONSE 1 (Morning Daily Standup & Blocker):`,
    params.wrappedOpenResponse1,
    ``,
    `OPEN RESPONSE 2 (Pull Request Technical Trade-off Reply):`,
    params.wrappedOpenResponse2,
    ``,
    `Assign the most accurate global CEFR level, numeric scores (0-100), bilingual rationales (rationaleEn and rationaleEs), strengths, priorityFocusAreas, and extractedErrors.`,
  ].join("\n");

  return { system, prompt };
}
