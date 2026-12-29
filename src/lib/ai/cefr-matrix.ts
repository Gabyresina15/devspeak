import type { CefrLevel, DevRole } from "@/types/database";

export type CefrBand = "foundation" | "remote_ready" | "senior_global";

export interface CefrPedagogicalSpec {
  level: CefrLevel;
  band: CefrBand;
  bandLabel: string;
  requiresSpanishScaffolding: boolean;
  allowsOnDemandSpanishHint: boolean;
  recommendedTtsSpeed: number;
  promptDirective: string;
}

export const DEV_ROLE_CONTEXT: Record<
  DevRole,
  { label: string; domainExamples: string }
> = {
  frontend: {
    label: "Frontend Engineer",
    domainExamples:
      "React/Next.js components, state management, accessibility (a11y), design systems, hydration bugs, Core Web Vitals, and UI pull requests.",
  },
  backend: {
    label: "Backend Engineer",
    domainExamples:
      "REST/GraphQL APIs, PostgreSQL indexing, caching, distributed queues, latency spikes, database migrations, and service SLAs.",
  },
  full_stack: {
    label: "Full-Stack Engineer",
    domainExamples:
      "End-to-end web features, TypeScript API contracts, Next.js App Router, database schema trade-offs, auth flows, and production deployments.",
  },
  mobile: {
    label: "Mobile Engineer",
    domainExamples:
      "iOS/Android app releases, React Native/Swift/Kotlin performance, offline sync, crash telemetry, and App Store review blockers.",
  },
  devops: {
    label: "DevOps / Platform Engineer",
    domainExamples:
      "CI/CD pipelines, Kubernetes/containers, Terraform IaC, incident postmortems, observability alerts, and zero-downtime rollouts.",
  },
  data_ai: {
    label: "Data / AI Engineer",
    domainExamples:
      "ETL pipelines, vector search, LLM evaluation benchmarks, model latency/cost trade-offs, data quality checks, and schema drift.",
  },
};

export function getCefrBand(level: CefrLevel): CefrBand {
  if (level === "A1" || level === "A2") return "foundation";
  if (level === "B1" || level === "B2") return "remote_ready";
  return "senior_global";
}

export function getCefrPedagogicalSpec(
  level: CefrLevel,
  options?: { spanishSupportOverride?: boolean; explicitHintRequested?: boolean }
): CefrPedagogicalSpec {
  const band = getCefrBand(level);

  if (band === "foundation") {
    return {
      level,
      band,
      bandLabel: "Foundation & Scaffolding (A1–A2)",
      requiresSpanishScaffolding: true,
      allowsOnDemandSpanishHint: true,
      recommendedTtsSpeed: 0.85,
      promptDirective: `
ACTIVE CEFR MATRIX — LEVEL ${level} (FOUNDATION & SCAFFOLDING):
- Write ALL explanations, grammar notes, and feedback in clear, encouraging Spanish.
- Keep your English roleplay prompts short (1–2 simple sentences, high-frequency dev vocabulary).
- Populate the "scaffolding" object with 2–3 practical English sentence starters, a 4–6 term bilingual keyword bank (English -> Spanish), and a concise Spanish hint.
- Accept Spanglish or mixed Spanish/English gracefully: never shame the learner; convert their mixed phrase into simple, natural technical English.
- Pedagogical focus: Present Simple, Past Simple for daily updates, basic Git/code terms, reporting blockers, and asking simple clarifying questions.
`.trim(),
    };
  }

  if (band === "remote_ready") {
    const allowSpanish =
      Boolean(options?.explicitHintRequested) ||
      Boolean(options?.spanishSupportOverride);
    return {
      level,
      band,
      bandLabel: "Remote Work Readiness (B1–B2)",
      requiresSpanishScaffolding: false,
      allowsOnDemandSpanishHint: true,
      recommendedTtsSpeed: 1.0,
      promptDirective: `
ACTIVE CEFR MATRIX — LEVEL ${level} (REMOTE WORK READINESS):
- Conduct roleplay and write explanations 100% in clear professional English${
        allowSpanish
          ? " (EXCEPTION: the learner explicitly requested a Spanish hint on this turn, so include a concise Spanish tip inside scaffolding.hintEs)."
          : " (do NOT use Spanish unless explicitly requested; set scaffolding.hintEs to null if scaffolding is returned, or provide English functional connectors)."
      }
- Focus on functional fluency in international teams: accurate tense contrast for status reports (Past Simple vs Present Perfect), justifying technical choices, and concise meeting updates.
- Actively detect and correct Hispanic false friends (e.g., "actually", "assist", "pretend", "compromise", "realize", "support" vs "put up with", "depend of").
`.trim(),
    };
  }

  return {
    level,
    band,
    bandLabel: "Senior Global Communication (C1–C2)",
    requiresSpanishScaffolding: false,
    allowsOnDemandSpanishHint: false,
    recommendedTtsSpeed: 1.05,
    promptDirective: `
ACTIVE CEFR MATRIX — LEVEL ${level} (SENIOR GLOBAL COMMUNICATION):
- Operate 100% in natural, idiomatic Senior/Staff-level English at real corporate pace. Set "scaffolding" to null.
- Evaluate rigorously for lexical precision, diplomatic hedging in technical disagreements (e.g., "One trade-off worth considering...", "I wonder if we might hit contention when..."), executive top-down synthesis, natural corporate idioms, and quantified STAR narratives.
- Flag subtle register mismatches, overly blunt phrasing in PR reviews, or verbose/non-idiomatic constructions even when grammatically valid.
`.trim(),
  };
}

export function buildAdaptiveSystemPrompt(params: {
  level: CefrLevel;
  devRole: DevRole;
  taskInstructions: string;
  immutableGuardrail: string;
  spanishSupportOverride?: boolean;
  explicitHintRequested?: boolean;
}): string {
  const spec = getCefrPedagogicalSpec(params.level, {
    spanishSupportOverride: params.spanishSupportOverride,
    explicitHintRequested: params.explicitHintRequested,
  });
  const roleInfo = DEV_ROLE_CONTEXT[params.devRole];

  return [
    params.immutableGuardrail,
    `LEARNER TECHNICAL PROFILE: ${roleInfo.label}. Calibrate examples and technical context around: ${roleInfo.domainExamples}`,
    spec.promptDirective,
    params.taskInstructions.trim(),
  ].join("\n\n");
}
