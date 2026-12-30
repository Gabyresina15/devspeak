import type { CefrLevel } from "@/types/database";

/**
 * Client-safe placement item (excludes `correctOptionIndex` so answer keys
 * never ship in the browser bundle — SEC-06).
 */
export interface ClientPlacementObjectiveItem {
  id: string;
  targetLevel: CefrLevel;
  weight: number;
  categoryLabel: string;
  contextTag: string;
  prompt: string;
  helperEs: string | null;
  options: readonly [string, string, string, string];
}

export interface PlacementOpenPrompt {
  id: string;
  title: string;
  scenario: string;
  helperEs: string;
  placeholder: string;
}

export const PLACEMENT_OPEN_PROMPTS: readonly [
  PlacementOpenPrompt,
  PlacementOpenPrompt,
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
