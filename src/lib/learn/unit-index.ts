import type { CefrLevel } from "@/types/database";

export interface FoundationUnitIndexEntry {
  slug: string;
  unitNumber: number;
  cefrBand: CefrLevel;
  estimatedMinutes: number;
  title: string;
  goalEs: string;
  goalEn: string;
}

/**
 * Lightweight unit index for the dashboard. The full curriculum, including
 * drills and answer keys, stays out of the dashboard server bundle.
 */
export const FOUNDATION_UNIT_INDEX: readonly FoundationUnitIndexEntry[] = [
  {
    slug: "a1-u1-present-work",
    unitNumber: 1,
    cefrBand: "A1",
    estimatedMinutes: 5,
    title: "Your Role & What You Are Building Today",
    goalEs: "Armar tus primeras frases de trabajo desde cero para decir qui\u00e9n sos y en qu\u00e9 tarea est\u00e1s trabajando hoy.",
    goalEn: "Build your first workplace sentences from zero to introduce your role and current task.",
  },
  {
    slug: "a1-u2-past-yesterday",
    unitNumber: 2,
    cefrBand: "A1",
    estimatedMinutes: 5,
    title: "Reporting What You Finished Yesterday (Past Simple)",
    goalEs: "Contar qu\u00e9 cerraste ayer usando los 8 verbos de ingenier\u00eda m\u00e1s frecuentes en pasado sin trabarte.",
    goalEn: "Report completed tasks from yesterday using high-frequency past-tense engineering verbs.",
  },
  {
    slug: "a1-u3-blockers-and-help",
    unitNumber: 3,
    cefrBand: "A1",
    estimatedMinutes: 5,
    title: "Reporting Blockers & Asking for Help on Slack",
    goalEs: "Pedir ayuda sin sonar brusco ni inseguro, y explicar qu\u00e9 te est\u00e1 frenando en una tarea.",
    goalEn: "Flag blockers clearly and ask teammates for quick help in Slack or standups.",
  },
  {
    slug: "a1-u4-asking-questions",
    unitNumber: 4,
    cefrBand: "A1",
    estimatedMinutes: 5,
    title: "Asking Clear Technical Questions (Do / Did / Can / Could)",
    goalEs: "Formar preguntas correctas en ingl\u00e9s desde cero sin olvidarte el auxiliar adelante del sujeto.",
    goalEn: "Ask crisp present, past, and polite technical questions using Do, Did, Can, and Could.",
  },
  {
    slug: "a1-u5-reading-code-aloud",
    unitNumber: 5,
    cefrBand: "A1",
    estimatedMinutes: 5,
    title: "Reading Code, Symbols & Pronunciation Traps Aloud",
    goalEs: "Pronunciar bien los t\u00e9rminos y s\u00edmbolos de programaci\u00f3n que m\u00e1s se dicen mal en entrevistas y pair programming.",
    goalEn: "Pronounce everyday code symbols and notoriously mispronounced tech terms with confidence.",
  },
  {
    slug: "a2-u4-git-and-prs",
    unitNumber: 6,
    cefrBand: "A2",
    estimatedMinutes: 6,
    title: "Explaining Pull Requests & Responding to Reviews",
    goalEs: "Explicar qu\u00e9 cambia tu PR, agradecer observaciones y decir que est\u00e1s de acuerdo sin errores t\u00edpicos.",
    goalEn: "Summarize pull request changes, acknowledge reviewer feedback, and agree naturally.",
  },
  {
    slug: "a2-u5-plans-and-estimates",
    unitNumber: 7,
    cefrBand: "A2",
    estimatedMinutes: 5,
    title: "Next Steps, Realistic Estimates & Deadlines",
    goalEs: "Dar estimaciones de tiempo realistas, avisar un retraso a tiempo y evitar falsos amigos peligrosos.",
    goalEn: "Communicate next steps, realistic ETAs, and early delay heads-ups without false friends.",
  },
  {
    slug: "a2-u6-reproducing-bugs",
    unitNumber: 8,
    cefrBand: "A2",
    estimatedMinutes: 5,
    title: "Reporting Bugs & Reproduction Steps Clearly",
    goalEs: "Explicar un bug de forma accionable en Linear, Jira o llamadas usando \u00abWhen I..., X happens instead of Y\u00bb.",
    goalEn: "Write and speak crisp bug reproduction steps separating actual vs. expected behavior.",
  },
  {
    slug: "a2-u7-career-intro",
    unitNumber: 9,
    cefrBand: "A2",
    estimatedMinutes: 5,
    title: "Introducing Your Stack & Experience in 60 Seconds",
    goalEs: "Responder \u00abTell me about yourself\u00bb en entrevistas internacionales con estructura limpia y sin errores de tiempo.",
    goalEn: "Deliver a confident 60-second engineering self-introduction covering role, stack, and recent impact.",
  },
  {
    slug: "b1-u6-present-perfect-status",
    unitNumber: 10,
    cefrBand: "B1",
    estimatedMinutes: 6,
    title: "Present Perfect vs. Past Simple for Engineering Impact",
    goalEs: "Dominar cu\u00e1ndo usar \u00abI've deployed\u00bb (impacto actual) vs. \u00abI deployed\u00bb (momento cerrado) como un nativo.",
    goalEn: "Master when global engineers use 'I've just pushed' vs. 'I pushed two hours ago'.",
  },
  {
    slug: "b1-u7-incident-triage",
    unitNumber: 11,
    cefrBand: "B1",
    estimatedMinutes: 6,
    title: "Production Incident Triage, Hypotheses & Prepositions",
    goalEs: "Formular hip\u00f3tesis sin adivinar a ciegas, proponer mitigaci\u00f3n primero y dominar colaciones t\u00e9cnicas.",
    goalEn: "Frame incident hypotheses calmly, prioritize user-impact mitigation, and nail technical prepositions.",
  },
  {
    slug: "b1-u8-explaining-architecture",
    unitNumber: 12,
    cefrBand: "B1",
    estimatedMinutes: 6,
    title: "Walking Through System Architecture & Data Flow",
    goalEs: "Explicar c\u00f3mo se comunican tus servicios paso a paso sin perder a tu audiencia en entrevistas de dise\u00f1o.",
    goalEn: "Walk engineers cleanly through request lifecycles, data flow, and architectural intent.",
  },
  {
    slug: "b1-u9-negotiating-scope",
    unitNumber: 13,
    cefrBand: "B1",
    estimatedMinutes: 5,
    title: "Negotiating Priorities & Saying No Without Friction",
    goalEs: "Decir \u00abno llegamos con todo\u00bb presentando opciones claras (A vs. B) para que el negocio decida con vos.",
    goalEn: "Push back on unrealistic sprint scope by framing explicit trade-off options.",
  },
  {
    slug: "b2-u8-diplomatic-disagreement",
    unitNumber: 14,
    cefrBand: "B2",
    estimatedMinutes: 6,
    title: "Diplomatic Pushback, Hedging & Trade-offs in RFCs/PRs",
    goalEs: "Desacordar con arquitectos o PMs con firmeza t\u00e9cnica y tacto ejecutivo sin sonar agresivo ni pasivo.",
    goalEn: "Push back on risky scope or architecture proposals with senior diplomatic precision.",
  },
  {
    slug: "b2-u9-star-interviews",
    unitNumber: 15,
    cefrBand: "B2",
    estimatedMinutes: 6,
    title: "Quantified STAR Stories for International Interviews",
    goalEs: "Contar tus logros t\u00e9cnicos en 90 segundos con estructura STAR, verbos de ownership (\u00abI isolated / designed\u00bb) y m\u00e9tricas concretas.",
    goalEn: "Deliver concise, quantified Situation-Task-Action-Result narratives without rambling.",
  },
  {
    slug: "c1-u10-executive-bluf",
    unitNumber: 16,
    cefrBand: "C1",
    estimatedMinutes: 6,
    title: "Executive Synthesis (BLUF) & Staff-Level RFC Alignment",
    goalEs: "Comunicar propuestas t\u00e9cnicas complejas empezando por la conclusi\u00f3n (BLUF) y alineando trade-offs con VPs y Staff Engineers.",
    goalEn: "Lead with Bottom Line Up Front (BLUF), surface second-order risks cleanly, and drive alignment across senior stakeholders.",
  },
];
