import type { DevRole } from "@/types/database";
import { DEV_ROLE_CONTEXT } from "@/lib/ai/cefr-matrix";
import type { LlmProgressiveHints } from "@/lib/validations/ai";

export type AsyncModuleId =
  | "async_slack"
  | "async_pr"
  | "async_ticket"
  | "async_rfc";

export interface AsyncWritingTemplate {
  id: string;
  module: AsyncModuleId;
  title: string;
  channelBadge: string;
  scenarioEn: string;
  scenarioEs: string;
  starterOutlineA1A2: string;
  placeholder: string;
  requiresSecretReminder: boolean;
  progressiveHints: LlmProgressiveHints;
}

export function getAsyncWritingTemplates(
  devRole: DevRole
): AsyncWritingTemplate[] {
  const roleLabel = DEV_ROLE_CONTEXT[devRole].label;

  return [
    {
      id: "slack_delay_and_unblock",
      module: "async_slack",
      title: "Slack — Flagging a Delivery Risk & Requesting Unblock",
      channelBadge: "#eng-platform • Slack",
      scenarioEn: `As a ${roleLabel}, post a concise async update in #eng-platform: explain why your sprint task hit an unexpected edge case, propose a pragmatic scope adjustment or ETA, and tag a teammate with one specific question.`,
      scenarioEs:
        "Escribí un mensaje en Slack avisando con tiempo un desvío técnico, proponiendo una alternativa realista y haciendo una pregunta puntual para destrabarte.",
      starterOutlineA1A2:
        "Hi team — quick update on [ticket].\nI found an issue with...\nTo ship on time, I suggest...\n@Alex could you confirm if...?",
      placeholder:
        "Hey team — quick heads-up on the auth token refresh task...",
      requiresSecretReminder: true,
      progressiveHints: {
        level1Keywords: ["quick heads-up", "edge case", "could you confirm"],
        level2SentenceStarter:
          "Quick heads-up on ___: I hit an unexpected edge case with ___, so I suggest ___.",
        level3ModelExample:
          "Hey team — quick heads-up on the auth refresh task: we uncovered an undocumented retry edge case, so I suggest shipping the core flow today and tracking retries in a follow-up. @Alex could you confirm if that works for QA?",
        hintNoteEs:
          "Avisá primero el impacto/propuesta y cerrá con una pregunta concreta a un compañero.",
      },
    },
    {
      id: "pr_description_ship",
      module: "async_pr",
      title: "Pull Request Description — Context, Trade-offs & Test Plan",
      channelBadge: "GitHub Pull Request",
      scenarioEn: `Write a clear, reviewer-friendly Pull Request description for a ${roleLabel} change: cover What changed, Why it was needed, one technical trade-off or risk, and how you verified it.`,
      scenarioEs:
        "Redactá la descripción de un Pull Request explicando qué cambiaste, por qué era necesario, un trade-off técnico y cómo lo probaste.",
      starterOutlineA1A2:
        "## Summary\nThis PR fixes/adds...\n\n## Why\nPreviously, users experienced...\n\n## Testing\n- Tested locally with...",
      placeholder:
        "## Context & Motivation\n...\n\n## Key Changes & Trade-offs\n...\n\n## Verification & Rollback\n...",
      requiresSecretReminder: true,
      progressiveHints: {
        level1Keywords: ["Motivation", "Trade-off", "Verified locally"],
        level2SentenceStarter:
          "## Summary\nThis PR updates ___ to resolve ___.\n\n## Trade-off\nWe opted for ___ to keep rollback safe.",
        level3ModelExample:
          "## Summary\nAdds idempotency key checks to the webhook handler.\n\n## Trade-off\nUses PostgreSQL unique constraint instead of Redis to avoid extra operational dependencies for current throughput.\n\n## Testing\nVerified with duplicate webhook replay unit tests.",
        hintNoteEs:
          "Separar Qué cambió, Por qué (trade-off) y Cómo lo probaste acelera cualquier code review.",
      },
    },
    {
      id: "linear_bug_or_task_ticket",
      module: "async_ticket",
      title: "Linear / Jira Ticket — Actionable Bug Report & Acceptance Criteria",
      channelBadge: "ENG-142 • Linear",
      scenarioEn:
        "Write a well-scoped engineering ticket documenting a reproducible bug or technical debt item: observed behavior, expected behavior, impact/severity, and crisp acceptance criteria.",
      scenarioEs:
        "Escribí un ticket técnico claro (comportamiento observado vs esperado, impacto en usuarios y criterios de aceptación verificables).",
      starterOutlineA1A2:
        "**Problem:** When a user clicks..., the app...\n**Expected:** It should...\n**Steps to reproduce:**\n1. ...\n**Acceptance Criteria:**\n- [ ] ...",
      placeholder:
        "### Problem Statement\n...\n\n### Reproduction / Evidence\n...\n\n### Acceptance Criteria\n- [ ] ...",
      requiresSecretReminder: false,
      progressiveHints: {
        level1Keywords: ["Observed behavior", "Expected behavior", "Acceptance Criteria"],
        level2SentenceStarter:
          "**Observed:** When ___, the service returns ___.\n**Expected:** It should ___.",
        level3ModelExample:
          "**Observed:** Exporting CSVs >10k rows times out after 15s.\n**Expected:** Stream rows incrementally under 3s TTFB.\n**Acceptance Criteria:**\n- [ ] Streaming response verified on 50k rows.",
        hintNoteEs:
          "Un buen ticket define qué pasa hoy, qué debería pasar y cómo verificar que está terminado.",
      },
    },
    {
      id: "mini_rfc_proposal",
      module: "async_rfc",
      title: "Mini-RFC — Proposing an Architectural Improvement",
      channelBadge: "RFC-019 • Design Doc",
      scenarioEn: `Draft a compact 2–4 paragraph Mini-RFC proposing a technical improvement in your ${roleLabel} area: Problem & metrics today, Proposed Architecture, one Alternative rejected, and Migration Plan.`,
      scenarioEs:
        "Redactá un mini-RFC de 2 a 4 párrafos proponiendo una mejora técnica: problema actual, propuesta, una alternativa descartada y pasos de migración.",
      starterOutlineA1A2:
        "**1. Problem:** Currently our system is slow when...\n**2. Proposal:** I propose using... because...\n**3. Alternative:** Another option is..., but...\n**4. Next Step:** Start with a small test in...",
      placeholder:
        "### 1. Problem & Current Bottleneck\n...\n\n### 2. Proposed Solution\n...\n\n### 3. Alternatives & Risks\n...",
      requiresSecretReminder: false,
      progressiveHints: {
        level1Keywords: ["Current bottleneck", "We propose", "Trade-off rejected"],
        level2SentenceStarter:
          "**Problem:** Currently ___ causes ___.\n**Proposal:** We propose ___ while deferring ___.",
        level3ModelExample:
          "**Problem:** Synchronous PDF rendering blocks API workers at peak load.\n**Proposal:** Offload generation to an async background queue with status polling.\n**Alternative Rejected:** Increasing worker replicas alone does not isolate memory spikes.",
        hintNoteEs:
          "Incluí siempre al menos una alternativa descartada para demostrar criterio arquitectónico.",
      },
    },
  ];
}
