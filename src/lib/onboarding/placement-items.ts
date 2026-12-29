import type { CefrLevel } from "@/types/database";

export interface PlacementObjectiveItem {
  id: string;
  targetLevel: CefrLevel;
  weight: number;
  categoryLabel: string;
  contextTag: string;
  prompt: string;
  helperEs: string | null;
  options: readonly [string, string, string, string];
  correctOptionIndex: 0 | 1 | 2 | 3;
}

export interface PlacementOpenPrompt {
  id: string;
  title: string;
  scenario: string;
  helperEs: string;
  placeholder: string;
}

/**
 * 10 progressive adaptive/staged items spanning A1 -> C2 in realistic engineering scenarios,
 * followed by 2 short open-ended production tasks (12 items total).
 */
export const PLACEMENT_OBJECTIVE_ITEMS: readonly PlacementObjectiveItem[] = [
  {
    id: "q1_a1_standup_verb",
    targetLevel: "A1",
    weight: 6,
    categoryLabel: "Basic Status Grammar",
    contextTag: "Daily Standup • A1",
    prompt:
      'Complete the sentence for your team chat: "Right now, I ___ working on the login form."',
    helperEs: "Elegí el verbo correcto para expresar lo que estás haciendo ahora.",
    options: ["am", "is", "do", "have"],
    correctOptionIndex: 0,
  },
  {
    id: "q2_a2_past_git",
    targetLevel: "A2",
    weight: 7,
    categoryLabel: "Past Action in Git",
    contextTag: "Git Workflow • A2",
    prompt:
      '"Yesterday I ___ a new branch and fixed the validation error in the API."',
    helperEs: "Elegí la forma en pasado simple correcta.",
    options: ["create", "creating", "created", "was create"],
    correctOptionIndex: 2,
  },
  {
    id: "q3_a2_blocker_question",
    targetLevel: "A2",
    weight: 7,
    categoryLabel: "Asking for Help",
    contextTag: "Team Slack • A2",
    prompt:
      "You cannot run the database migration locally. Which message is clear and natural to ask a teammate?",
    helperEs: "¿Cuál mensaje es la forma correcta de pedir ayuda rápida?",
    options: [
      "I have a problem in migration, explain me please.",
      "Could you help me check why the local migration is failing?",
      "Why the migration not work in my computer?",
      "Is failing the database, what I do?",
    ],
    correctOptionIndex: 1,
  },
  {
    id: "q4_b1_false_friend",
    targetLevel: "B1",
    weight: 9,
    categoryLabel: "False Friends in Tech",
    contextTag: "Sprint Planning • B1",
    prompt:
      'You want to say "Actualmente estamos migrando el servicio de pagos" in a meeting. Which sentence is accurate?',
    helperEs: null,
    options: [
      "Actually, we migrate the payments service.",
      "In the actuality, we are migrating the payments service.",
      "We are currently migrating the payments service.",
      "Presently we do the migration of payments.",
    ],
    correctOptionIndex: 2,
  },
  {
    id: "q5_b1_tense_contrast",
    targetLevel: "B1",
    weight: 10,
    categoryLabel: "Status Tense Precision",
    contextTag: "Release Check • B1",
    prompt:
      '"We ___ the hotfix to staging ten minutes ago, and QA ___ testing it yet."',
    helperEs: null,
    options: [
      "have deployed / didn't finish",
      "deployed / hasn't finished",
      "deployed / didn't finished",
      "were deploying / doesn't finish",
    ],
    correctOptionIndex: 1,
  },
  {
    id: "q6_b2_slack_comprehension",
    targetLevel: "B2",
    weight: 11,
    categoryLabel: "Async Incident Comprehension",
    contextTag: "Incident Channel • B2",
    prompt:
      'Read the update: "Rolling back v2.4 resolved the elevated p95 latency, though we still need to isolate whether the regression stemmed from the connection pool bump or the new retry middleware." What is the current status?',
    helperEs: null,
    options: [
      "User latency is back to normal, but the exact root cause is not confirmed yet.",
      "The team confirmed the connection pool caused the outage and patched it.",
      "Latency remains high while v2.4 is still running in production.",
      "Both the connection pool and retry middleware were permanently removed.",
    ],
    correctOptionIndex: 0,
  },
  {
    id: "q7_b2_prepositions_tradeoff",
    targetLevel: "B2",
    weight: 11,
    categoryLabel: "Functional Collocations",
    contextTag: "Architecture Sync • B2",
    prompt:
      '"Whether we cache this response at the edge depends ___ how tolerant product is ___ stale inventory data."',
    helperEs: null,
    options: ["of / with", "on / of", "in / for", "from / to"],
    correctOptionIndex: 1,
  },
  {
    id: "q8_c1_pr_hedging",
    targetLevel: "C1",
    weight: 13,
    categoryLabel: "Diplomatic PR Hedging",
    contextTag: "Code Review • C1",
    prompt:
      "A senior colleague opened a PR that runs N+1 queries inside a loop. Which comment challenges the implementation with C1-level diplomacy and precision?",
    helperEs: null,
    options: [
      "This loop is wrong because it executes one query per item and will crash production.",
      "Maybe change the loop if you want, I think database queries inside loops are bad practice.",
      "One concern here: querying per item inside this loop could become a bottleneck as batch sizes grow—would batching with an `IN` clause work cleanly here?",
      "Please refactor this immediately to avoid N+1 queries before requesting another review.",
    ],
    correctOptionIndex: 2,
  },
  {
    id: "q9_c1_rfc_comprehension",
    targetLevel: "C1",
    weight: 13,
    categoryLabel: "RFC Nuance & Scope",
    contextTag: "Design Doc • C1",
    prompt:
      'RFC excerpt: "While dual-writing to both schemas buys us instant rollback safety, we are deferring automated reconciliation until Phase 2, accepting bounded eventual consistency for non-billing metadata." What trade-off is the author making?',
    helperEs: null,
    options: [
      "Sacrificing rollback capability in order to ship automated billing reconciliation faster.",
      "Prioritizing safe rollback now while tolerating temporary minor drift in non-critical fields.",
      "Guaranteeing strict ACID consistency across both schemas before Phase 1 launches.",
      "Delaying dual-writing altogether until billing metadata is migrated.",
    ],
    correctOptionIndex: 1,
  },
  {
    id: "q10_c2_executive_synthesis",
    targetLevel: "C2",
    weight: 13,
    categoryLabel: "Executive Synthesis & Register",
    contextTag: "Staff / Leadership Update • C2",
    prompt:
      "You need to brief engineering leadership on why a migration slipped by one sprint without sounding defensive or burying the lede. Which opening strikes a C2 executive register?",
    helperEs: null,
    options: [
      "We worked really hard all week, however legacy undocumented webhooks surprised us so we couldn't hit Friday's target.",
      "We're moving the cutover to May 19 (+1 sprint) to de-risk three undocumented partner webhooks uncovered during shadow traffic; core data backfill remains on track.",
      "Unfortunately there has been a delay of one sprint due to external webhook issues that nobody documented previously.",
      "The migration is delayed until May 19 because shadow traffic failed on partner webhooks, though everything else is going fine.",
    ],
    correctOptionIndex: 1,
  },
];

export const PLACEMENT_OPEN_PROMPTS: readonly [
  PlacementOpenPrompt,
  PlacementOpenPrompt
] = [
  {
    id: "open1_standup_blocker",
    title: "Open Task 1 — Daily Standup & Blocker",
    scenario:
      "Write 2–4 sentences as if posting your morning standup update: mention one task you completed yesterday, what you are tackling today, and one blocker where you need a teammate's input.",
    helperEs:
      "Si estás en nivel inicial (A1–A2), escribí frases simples o apoyate con alguna palabra en español; el motor evaluará tu punto de partida real.",
    placeholder:
      "Yesterday I finished... Today I am working on... I am blocked on...",
  },
  {
    id: "open2_pr_tradeoff",
    title: "Open Task 2 — Technical Trade-off on a Pull Request",
    scenario:
      "A reviewer asks why you didn't build a generic caching abstraction in your PR. Write 2–4 sentences explaining why you kept the solution simple for this release and proposing a follow-up step.",
    helperEs:
      "Explicá en 2–4 oraciones por qué elegiste una solución más simple para esta entrega y proponé un siguiente paso.",
    placeholder:
      "Thanks for raising this! For this release, I decided to keep...",
  },
];

export interface ObjectiveScoreSummary {
  rawPoints: number;
  maxPoints: number;
  percentage: number;
  correctCount: number;
  baselineLevel: CefrLevel;
  bandAccuracy: Record<CefrLevel, { correct: number; total: number }>;
}

const ORDERED_LEVELS: readonly CefrLevel[] = ["A1", "A2", "B1", "B2", "C1", "C2"];

export function scoreObjectivePlacementItems(
  answers: readonly { itemId: string; selectedOptionIndex: number }[]
): ObjectiveScoreSummary {
  const answerMap = new Map(
    answers.map((entry) => [entry.itemId, entry.selectedOptionIndex])
  );

  const bandAccuracy: Record<CefrLevel, { correct: number; total: number }> = {
    A1: { correct: 0, total: 0 },
    A2: { correct: 0, total: 0 },
    B1: { correct: 0, total: 0 },
    B2: { correct: 0, total: 0 },
    C1: { correct: 0, total: 0 },
    C2: { correct: 0, total: 0 },
  };

  let rawPoints = 0;
  let maxPoints = 0;
  let correctCount = 0;

  for (const item of PLACEMENT_OBJECTIVE_ITEMS) {
    maxPoints += item.weight;
    bandAccuracy[item.targetLevel].total += 1;

    const chosen = answerMap.get(item.id);
    if (chosen === item.correctOptionIndex) {
      rawPoints += item.weight;
      correctCount += 1;
      bandAccuracy[item.targetLevel].correct += 1;
    }
  }

  const percentage =
    maxPoints > 0 ? Math.round((rawPoints / maxPoints) * 100) : 0;

  let baselineLevel: CefrLevel = "A1";
  if (percentage >= 90) baselineLevel = "C2";
  else if (percentage >= 76) baselineLevel = "C1";
  else if (percentage >= 60) baselineLevel = "B2";
  else if (percentage >= 42) baselineLevel = "B1";
  else if (percentage >= 24) baselineLevel = "A2";

  return {
    rawPoints,
    maxPoints,
    percentage,
    correctCount,
    baselineLevel,
    bandAccuracy,
  };
}

/**
 * Prevents the final CEFR level from drifting unrealistically far (> 1 band)
 * from the objective comprehension/grammar baseline while still honoring strong/weak writing.
 */
export function reconcileCefrLevels(
  objectiveBaseline: CefrLevel,
  llmAssigned: CefrLevel
): CefrLevel {
  const objIdx = ORDERED_LEVELS.indexOf(objectiveBaseline);
  const llmIdx = ORDERED_LEVELS.indexOf(llmAssigned);

  if (objIdx === -1 || llmIdx === -1) return llmAssigned;

  if (Math.abs(llmIdx - objIdx) <= 1) {
    return llmAssigned;
  }

  const clampedIdx =
    llmIdx > objIdx
      ? Math.min(ORDERED_LEVELS.length - 1, objIdx + 1)
      : Math.max(0, objIdx - 1);

  return ORDERED_LEVELS[clampedIdx] ?? objectiveBaseline;
}
