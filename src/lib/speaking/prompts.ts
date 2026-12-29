import type { DevRole } from "@/types/database";
import { DEV_ROLE_CONTEXT } from "@/lib/ai/cefr-matrix";
import type { LlmScaffolding } from "@/lib/validations/ai";

export interface SpeakingDrillPrompt {
  id: string;
  title: string;
  targetSeconds: number;
  tag: string;
  promptEn: string;
  promptEs: string;
  scaffoldingA1A2: LlmScaffolding;
}

export function getSpeakingDrillPrompts(
  devRole: DevRole
): SpeakingDrillPrompt[] {
  const roleLabel = DEV_ROLE_CONTEXT[devRole].label;

  return [
    {
      id: "speak_60s_standup_walkthrough",
      title: "Speak for 45–60s: High-Signal Daily Standup Update",
      targetSeconds: 60,
      tag: "45–60s • Daily Standup",
      promptEn: `Speak for 45–60 seconds delivering a complete morning standup update as a ${roleLabel}: cover what you shipped yesterday, your primary focus today, and one dependency or risk you want the team aware of.`,
      promptEs:
        "Hablá entre 45 y 60 segundos dando tu actualización diaria: qué terminaste ayer, tu foco principal hoy y un bloqueo o dependencia.",
      scaffoldingA1A2: {
        sentenceStarters: [
          "Good morning team. Yesterday I finished...",
          "Today my main focus is...",
          "One thing I need help with is...",
        ],
        keywordBank: [
          { term: "shipped", translationEs: "entregué / publiqué" },
          { term: "main focus", translationEs: "foco principal" },
          { term: "blocked by", translationEs: "bloqueado por" },
        ],
        hintEs:
          "Hablá pausado en 3 bloques cortos: Yesterday -> Today -> Blocker.",
      },
    },
    {
      id: "speak_60s_incident_summary",
      title: "Speak for 45–60s: Explaining a Bug Root Cause & Fix",
      targetSeconds: 60,
      tag: "45–60s • Technical Clarity",
      promptEn:
        "Speak for 45–60 seconds explaining to a cross-functional product/engineering call what caused a recent bug, how you mitigated user impact first, and what permanent safeguard you are adding.",
      promptEs:
        "Explicá en 45–60 segundos qué causó un bug reciente, cómo protegiste primero a los usuarios y qué mejora definitiva vas a implementar.",
      scaffoldingA1A2: {
        sentenceStarters: [
          "To summarize the issue, users experienced...",
          "First, we mitigated the problem by...",
          "To prevent this in the future, we are adding...",
        ],
        keywordBank: [
          { term: "mitigated", translationEs: "mitigamos / contuvimos" },
          { term: "root cause", translationEs: "causa raíz" },
          { term: "automated test", translationEs: "prueba automatizada" },
        ],
        hintEs:
          "Empezá por el impacto y la solución rápida antes de entrar en detalles técnicos.",
      },
    },
    {
      id: "speak_60s_interview_pitch",
      title: "Speak for 45–60s: International Engineering Elevator Pitch",
      targetSeconds: 60,
      tag: "45–60s • Interview Pitch",
      promptEn: `Speak for 45–60 seconds answering "Tell me about yourself" for a global remote ${roleLabel} role: highlight your core stack, a concrete technical achievement, and why you thrive in distributed teams.`,
      promptEs:
        "Respondé en 45–60 segundos 'Tell me about yourself' para un rol internacional: tu stack principal, un logro técnico concreto y cómo trabajás en equipos remotos.",
      scaffoldingA1A2: {
        sentenceStarters: [
          "I am a software engineer specializing in...",
          "Recently, I built a feature that improved...",
          "I enjoy working in international teams because...",
        ],
        keywordBank: [
          { term: "specializing in", translationEs: "especializado en" },
          { term: "improved performance", translationEs: "mejoró el rendimiento" },
          { term: "async communication", translationEs: "comunicación asíncrona" },
        ],
        hintEs:
          "Dividilo en Presente (rol actual), Pasado (un proyecto clave) y Futuro (qué buscás).",
      },
    },
    {
      id: "speak_60s_tradeoff_defense",
      title: "Speak for 45–60s: Defending a Pragmatic Architecture Trade-off",
      targetSeconds: 60,
      tag: "45–60s • Architecture Sync",
      promptEn:
        "Speak for 45–60 seconds explaining why your team should ship a simpler MVP architecture this sprint rather than over-engineering a distributed microservice prematurely.",
      promptEs:
        "Argumentá en 45–60 segundos por qué conviene lanzar una arquitectura simple en este sprint en lugar de sobre-ingenierizar antes de tiempo.",
      scaffoldingA1A2: {
        sentenceStarters: [
          "For this sprint, I recommend starting with a simpler design because...",
          "One risk of building a complex service now is...",
          "Once we validate real user traffic, we can evolve...",
        ],
        keywordBank: [
          { term: "trade-off", translationEs: "compromiso / balance técnico" },
          { term: "ship faster", translationEs: "entregar más rápido" },
          { term: "complexity", translationEs: "complejidad" },
        ],
        hintEs:
          "Usá tono diplomático ('I recommend...', 'One trade-off is...').",
      },
    },
  ];
}
