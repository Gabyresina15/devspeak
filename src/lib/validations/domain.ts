import { z } from "zod";
import type { CefrLevel, DevRole, ErrorCategory } from "@/types/database";

export const CEFR_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export const CefrLevelSchema = z.enum(CEFR_LEVELS);

export const DEV_ROLES = [
  "frontend",
  "backend",
  "full_stack",
  "mobile",
  "devops",
  "data_ai",
] as const;
export const DevRoleSchema = z.enum(DEV_ROLES);

export const ERROR_CATEGORIES = [
  "grammar",
  "vocabulary",
  "false_friend",
  "phrasing",
  "pronunciation_tip",
] as const;
export const ErrorCategorySchema = z.enum(ERROR_CATEGORIES);

export const CEFR_LEVEL_META: Record<
  CefrLevel,
  {
    title: string;
    bandTitle: string;
    summaryEn: string;
    summaryEs: string;
    spanishScaffoldingDefault: boolean;
    defaultTtsSpeed: number;
  }
> = {
  A1: {
    title: "A1 — Beginner",
    bandTitle: "Foundation & Scaffolding",
    summaryEn:
      "Spanish explanations, sentence starters, keyword banks, slower TTS (0.85x), and Spanglish-to-English conversion.",
    summaryEs:
      "Explicaciones en español, iniciadores de frases, banco de palabras clave, audio pausado (0.85x) y conversión amigable de Spanglish.",
    spanishScaffoldingDefault: true,
    defaultTtsSpeed: 0.85,
  },
  A2: {
    title: "A2 — Elementary",
    bandTitle: "Foundation & Scaffolding",
    summaryEn:
      "Guided daily standups, basic Git & blocker vocabulary, Spanish grammar feedback, and structured prompts.",
    summaryEs:
      "Dailies guiadas, vocabulario esencial de Git y bloqueos, correcciones claras en español y consignas cortas.",
    spanishScaffoldingDefault: true,
    defaultTtsSpeed: 0.85,
  },
  B1: {
    title: "B1 — Intermediate",
    bandTitle: "Remote Work Readiness",
    summaryEn:
      "English immersion (Spanish hints on demand), tense accuracy for status updates, and Hispanic false-friend elimination.",
    summaryEs:
      "Inmersión en inglés (pistas en español bajo pedido), tiempos verbales para reportar estado y eliminación de false friends.",
    spanishScaffoldingDefault: false,
    defaultTtsSpeed: 1.0,
  },
  B2: {
    title: "B2 — Upper-Intermediate",
    bandTitle: "Remote Work Readiness",
    summaryEn:
      "Full English technical justification, PR review defense, clear async tickets, and confident remote meeting delivery.",
    summaryEs:
      "Justificación técnica 100% en inglés, defensa de PRs, tickets asíncronos claros y fluidez funcional en reuniones.",
    spanishScaffoldingDefault: false,
    defaultTtsSpeed: 1.0,
  },
  C1: {
    title: "C1 — Advanced",
    bandTitle: "Senior Global Communication",
    summaryEn:
      "Lexical precision, diplomatic hedging in technical disagreements, executive synthesis, and strong STAR interview narratives.",
    summaryEs:
      "Precisión léxica, diplomacia y hedging en desacuerdos técnicos, síntesis ejecutiva y narrativa STAR sólida.",
    spanishScaffoldingDefault: false,
    defaultTtsSpeed: 1.05,
  },
  C2: {
    title: "C2 — Mastery",
    bandTitle: "Senior Global Communication",
    summaryEn:
      "Staff/Principal-level nuance, high-stakes RFC persuasion, idiomatic fluency, and subtle register control.",
    summaryEs:
      "Matices de nivel Staff/Principal, persuasión en RFCs complejos, modismos corporativos naturales y control de registro.",
    spanishScaffoldingDefault: false,
    defaultTtsSpeed: 1.05,
  },
};

export const DEV_ROLE_OPTIONS: readonly {
  value: DevRole;
  label: string;
  stackPreview: string;
}[] = [
  {
    value: "full_stack",
    label: "Full-Stack",
    stackPreview: "Next.js, TypeScript, APIs, PostgreSQL, Auth & Deployments",
  },
  {
    value: "frontend",
    label: "Frontend",
    stackPreview: "React, Design Systems, Accessibility, State & Web Vitals",
  },
  {
    value: "backend",
    label: "Backend",
    stackPreview: "Distributed APIs, SQL Indexing, Queues, Caching & SLAs",
  },
  {
    value: "mobile",
    label: "Mobile",
    stackPreview: "iOS/Android, React Native, Offline Sync & Store Releases",
  },
  {
    value: "devops",
    label: "DevOps / SRE",
    stackPreview: "CI/CD, Containers, IaC, Observability & Incident Response",
  },
  {
    value: "data_ai",
    label: "Data / AI",
    stackPreview: "Pipelines, LLM Evals, Vector Search & Cost/Latency Metrics",
  },
];

export const ERROR_CATEGORY_LABELS: Record<ErrorCategory, string> = {
  grammar: "Grammar & Tense",
  vocabulary: "Technical Vocabulary",
  false_friend: "False Friend",
  phrasing: "Natural Phrasing",
  pronunciation_tip: "Pronunciation & Flow",
};
