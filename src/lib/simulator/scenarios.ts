import type { CefrLevel, DevRole } from "@/types/database";
import type {
  LlmProgressiveHints,
  LlmScaffolding,
} from "@/lib/validations/ai";
import { getCefrBand } from "@/lib/ai/cefr-matrix";

export type SimulatorModuleId =
  | "standup"
  | "pr_review"
  | "pair_bug_triage"
  | "interview_hr"
  | "interview_star"
  | "interview_system_design";

export interface SimulatorScenario {
  id: string;
  module: SimulatorModuleId;
  title: string;
  interlocutorRole: string;
  badgeLabel: string;
  descriptionEn: string;
  descriptionEs: string;
  codeSnippet: string | null;
  openingMessageByBand: {
    foundation: string;
    remote_ready: string;
    senior_global: string;
  };
  initialScaffoldingA1A2: LlmScaffolding;
}

const PR_SNIPPET_BY_ROLE: Record<DevRole, string> = {
  frontend: `// PR #418 — Client Search Filter
export function TeamDirectory({ members }: { members: Member[] }) {
  const [query, setQuery] = useState("");
  const [filtered, setFiltered] = useState<Member[]>(members);

  useEffect(() => {
    setFiltered(
      members.filter((m) => m.name.toLowerCase().includes(query.toLowerCase()))
    );
  }, [query, members]);
  // Reviewer question: Why store derived state in useEffect instead of useMemo?
}`,
  backend: `// PR #892 — Batch Invoice Status Sync
export async function syncInvoices(invoiceIds: string[]) {
  const results = [];
  for (const id of invoiceIds) {
    const row = await db.query("SELECT * FROM invoices WHERE id = $1", [id]);
    results.push(row);
  }
  return results;
  // Reviewer question: What happens when invoiceIds has 500+ items under peak traffic?
}`,
  full_stack: `// PR #604 — Webhook Handler Route
export async function POST(req: Request) {
  const payload = await req.json();
  await supabase.from("orders").update({ status: payload.status }).eq("id", payload.orderId);
  await sendConfirmationEmail(payload.customerEmail);
  return Response.json({ ok: true });
  // Reviewer question: How are we handling idempotency and slow SMTP timeouts here?
}`,
  mobile: `// PR #315 — Offline Check-in Queue
export async function submitCheckIn(entry: CheckInPayload) {
  const res = await fetch("https://api.app.example/checkins", {
    method: "POST",
    body: JSON.stringify(entry),
  });
  if (!res.ok) throw new Error("Network failure");
  await AsyncStorage.removeItem("draft_checkin");
  // Reviewer question: What happens on subway/airplane flaky connectivity without retry queue?
}`,
  devops: `# PR #207 — Production Deployment Strategy
spec:
  replicas: 2
  strategy:
    type: Recreate
  containers:
    - name: checkout-api
      image: registry.internal/checkout:v2.8.0
# Reviewer question: Why 'Recreate' instead of 'RollingUpdate' with a readinessProbe?`,
  data_ai: `# PR #519 — Nightly Embedding Backfill
def backfill_documents(docs: list[dict]) -> None:
    for doc in docs:
        vec = embed_client.create(model="embed-v3", input=doc["body"])
        pg_cursor.execute("UPDATE docs SET embedding = %s WHERE id = %s", (vec, doc["id"]))
    pg_conn.commit()
# Reviewer question: Why single-doc API calls and one giant transaction at the end?`,
};

export function getSimulatorScenarios(devRole: DevRole): SimulatorScenario[] {
  return [
    {
      id: "daily_standup_sync",
      module: "standup",
      title: "Morning Daily Standup & Blocker Probe",
      interlocutorRole: "Engineering Tech Lead",
      badgeLabel: "Daily Ritual",
      descriptionEn:
        "Deliver your yesterday/today/blockers update and handle realistic follow-up questions on scope and dependencies.",
      descriptionEs:
        "Contá qué hiciste ayer, qué vas a hacer hoy y tus bloqueos, respondiendo repreguntas del Tech Lead.",
      codeSnippet: null,
      openingMessageByBand: {
        foundation:
          "Good morning! You're up next in standup. What did you finish yesterday, what are you working on today, and do you have any blockers?",
        remote_ready:
          "Morning! Let's do a quick round—where did your ticket land yesterday, what's your main focus today, and is anything blocking deployment?",
        senior_global:
          "Morning—we're two days out from the sprint cutover. Give me the high-signal readout on yesterday's progress, today's critical path, and any cross-team risks we need to unblock now.",
      },
      initialScaffoldingA1A2: {
        sentenceStarters: [
          "Yesterday I finished working on...",
          "Today I am focusing on...",
          "Right now I have one blocker with...",
        ],
        keywordBank: [
          { term: "blocker", translationEs: "bloqueo / impedimento" },
          { term: "pull request", translationEs: "solicitud de cambios (PR)" },
          { term: "deploy to staging", translationEs: "desplegar a entorno de prueba" },
          { term: "need help from", translationEs: "necesito ayuda de" },
          { term: "on track", translationEs: "en tiempo / encaminado" },
        ],
        hintEs:
          "Usá pasado simple para ayer ('Yesterday I fixed...') y presente continuo para hoy ('Today I am testing...').",
      },
    },
    {
      id: "pr_code_defense",
      module: "pr_review",
      title: "PR Review & Technical Trade-off Defense",
      interlocutorRole: "Principal Engineer (Reviewer)",
      badgeLabel: "Code Defense",
      descriptionEn:
        "Defend your implementation choices on a pull request diff, acknowledge valid risks, or negotiate a pragmatic follow-up.",
      descriptionEs:
        "Defendé tus decisiones sobre un diff de código, reconocé riesgos válidos o proponé una mejora iterativa.",
      codeSnippet: PR_SNIPPET_BY_ROLE[devRole],
      openingMessageByBand: {
        foundation:
          "Hi! I reviewed your Pull Request snippet above. Why did you choose this simple approach right now, and how can we make it safer?",
        remote_ready:
          "Hey, thanks for opening this PR! Looking at the snippet above, I'm worried about edge-case behavior in production. Can you walk me through your reasoning and whether we should refactor this before merging?",
        senior_global:
          "Appreciate the quick turnaround on this PR. Looking at the diff, I see a latent scalability/reliability trade-off under peak load. Walk me through why you opted for this pattern over a more resilient alternative—is this an intentional short-term trade-off or should we address it pre-merge?",
      },
      initialScaffoldingA1A2: {
        sentenceStarters: [
          "I chose this solution for now because...",
          "That is a good point. I can update the PR to...",
          "Can we merge this fix today and create a ticket for...?",
        ],
        keywordBank: [
          { term: "good catch", translationEs: "buena observación" },
          { term: "simple first version", translationEs: "primera versión simple" },
          { term: "edge case", translationEs: "caso borde" },
          { term: "refactor", translationEs: "refactorizar / mejorar estructura" },
          { term: "follow-up ticket", translationEs: "ticket de seguimiento" },
        ],
        hintEs:
          "En code reviews internacionales es clave agradecer el comentario ('Good catch!') antes de explicar tu motivo.",
      },
    },
    {
      id: "pair_bug_triage",
      module: "pair_bug_triage",
      title: "Live Pair Programming & Production Bug Triage",
      interlocutorRole: "Senior Pair Partner",
      badgeLabel: "Incident Triage",
      descriptionEn:
        "Collaborate live to isolate an intermittent 502 error spike right after a release and decide whether to roll back or patch forward.",
      descriptionEs:
        "Investigá en pareja un pico de errores 502 tras un deploy y decidan si hacer rollback o aplicar un fix rápido.",
      codeSnippet: `[10:14:08 UTC] ERROR api-gateway status=502 upstream_timeout=5000ms route=/api/v1/checkout
[10:14:09 UTC] WARN  db-pool active=50/50 waiting=38 acquire_ms=4920 release=v2.9.1`,
      openingMessageByBand: {
        foundation:
          "Look at the error logs above—customers are seeing 502 errors after release v2.9.1. What do you see in the logs, and what should we do first?",
        remote_ready:
          "Hey, jumping on a quick huddle—p95 latency and 502s spiked right after v2.9.1 went live. Based on those two log lines, what's your initial hypothesis and first mitigation step?",
        senior_global:
          "Glad you jumped on. Checkout 502s just crossed our 2% SLO burn threshold post-v2.9.1, and the DB pool is saturated at 50/50 active connections. Talk me through your triage mental model—are we rolling back immediately or inspecting query plans first?",
      },
      initialScaffoldingA1A2: {
        sentenceStarters: [
          "In the logs, I see the database pool is full...",
          "First, we should roll back version v2.9.1 to...",
          "After that, let's check the slow query in...",
        ],
        keywordBank: [
          { term: "roll back", translationEs: "revertir versión" },
          { term: "timeout", translationEs: "tiempo de espera agotado" },
          { term: "connection pool", translationEs: "pool de conexiones a BD" },
          { term: "root cause", translationEs: "causa raíz" },
        ],
        hintEs:
          "En un incidente real, primero proponé estabilizar al usuario ('First, let's roll back...') y luego investigar.",
      },
    },
    {
      id: "interview_hr_screening",
      module: "interview_hr",
      title: "Mock Interview — Global Talent & Remote Readiness",
      interlocutorRole: "International Talent Partner",
      badgeLabel: "HR Screening",
      descriptionEn:
        "Introduce your engineering background, async remote work habits, and what you look for in a distributed product team.",
      descriptionEs:
        "Presentá tu experiencia técnica, cómo trabajás de forma remota/asíncrona y qué buscás en un equipo global.",
      codeSnippet: null,
      openingMessageByBand: {
        foundation:
          "Welcome! Thanks for interviewing with us today. Could you tell me briefly about your current developer role and the technologies you use most?",
        remote_ready:
          "Great to meet you! Our engineering org is distributed across four time zones. Could you walk me through your background and how you stay effective working asynchronously?",
        senior_global:
          "Thanks for carving out time today. We operate a high-autonomy, async-first engineering culture across US and EU time zones. Give me the concise arc of your engineering career so far and what draws you to high-ownership distributed teams.",
      },
      initialScaffoldingA1A2: {
        sentenceStarters: [
          "I am a software developer with experience in...",
          "In my recent projects, I built...",
          "I enjoy working in remote teams because...",
        ],
        keywordBank: [
          { term: "experience in", translationEs: "experiencia en" },
          { term: "currently building", translationEs: "construyendo actualmente" },
          { term: "time zone", translationEs: "zona horaria" },
          { term: "clear documentation", translationEs: "documentación clara" },
        ],
        hintEs:
          "Evitá decir 'I have X years' con 'have' para edad, pero sí es correcto decir 'I have 3 years of experience in...'.",
      },
    },
    {
      id: "interview_behavioral_star",
      module: "interview_star",
      title: "Mock Interview — Behavioral STAR Story",
      interlocutorRole: "Engineering Manager",
      badgeLabel: "Behavioral STAR",
      descriptionEn:
        "Answer behavioral leadership and ownership prompts using a structured Situation, Task, Action, and Result narrative.",
      descriptionEs:
        "Respondé preguntas conductuales usando la estructura STAR (Situación, Tarea, Acción y Resultado medible).",
      codeSnippet: null,
      openingMessageByBand: {
        foundation:
          "Tell me about a time when you had a difficult bug or problem in a project. What happened, what action did you take, and what was the final result?",
        remote_ready:
          "Tell me about a time you disagreed with a teammate or product manager on a technical requirement under a tight deadline. How did you handle it and what was the outcome?",
        senior_global:
          "Walk me through a high-stakes technical decision where you had incomplete data and pushback from stakeholders. How did you align the team, what trade-offs did you own, and what measurable impact followed?",
      },
      initialScaffoldingA1A2: {
        sentenceStarters: [
          "In my previous project, we had a problem with... (Situation)",
          "My goal was to fix it before... (Task)",
          "I investigated the code and implemented... (Action)",
          "As a result, the application worked faster and... (Result)",
        ],
        keywordBank: [
          { term: "deadline", translationEs: "fecha límite" },
          { term: "investigated", translationEs: "investigué" },
          { term: "as a result", translationEs: "como resultado" },
          { term: "learned that", translationEs: "aprendí que" },
        ],
        hintEs:
          "Estructurá tu historia en 4 oraciones claras (STAR) usando verbos en pasado ('we had', 'I fixed', 'we reduced').",
      },
    },
    {
      id: "interview_system_design",
      module: "interview_system_design",
      title: "Mock Interview — Technical & System Design",
      interlocutorRole: "Staff Systems Architect",
      badgeLabel: "System Design",
      descriptionEn:
        "Clarify functional/non-functional requirements, propose an architecture, and reason aloud about bottlenecks and trade-offs.",
      descriptionEs:
        "Aclarar requerimientos, proponer una arquitectura y justificar cuellos de botella y trade-offs en voz alta.",
      codeSnippet: null,
      openingMessageByBand: {
        foundation:
          "Let's design a simple URL shortener service like bit.ly. Before we draw components, what 2 questions would you ask me about users and traffic?",
        remote_ready:
          "Let's design a real-time notification service for a SaaS platform with 500k daily active users. Start by clarifying the core requirements and walking me through your high-level components.",
        senior_global:
          "Let's design a multi-tenant webhook delivery engine guaranteeing at-least-once delivery at 25k events/sec with noisy-neighbor isolation. Drive the discussion: clarify constraints, sketch the core data/queue topology, and call out failure modes.",
      },
      initialScaffoldingA1A2: {
        sentenceStarters: [
          "First, I want to clarify two requirements...",
          "How many requests per second do we expect?",
          "For the high-level design, we need an API server and a database to store...",
        ],
        keywordBank: [
          { term: "requirements", translationEs: "requerimientos" },
          { term: "read-heavy", translationEs: "con muchas más lecturas que escrituras" },
          { term: "database index", translationEs: "índice de base de datos" },
          { term: "cache", translationEs: "caché en memoria" },
        ],
        hintEs:
          "Nunca saltes directo a la solución sin hacer primero 1 o 2 preguntas para aclarar escala y uso.",
      },
    },
  ];
}

export function getOpeningMessageForLevel(
  scenario: SimulatorScenario,
  level: CefrLevel
): string {
  const band = getCefrBand(level);
  return scenario.openingMessageByBand[band];
}

export function buildInitialProgressiveHints(
  scenario: SimulatorScenario,
  includeSpanishNote: boolean
): LlmProgressiveHints {
  const keywords = scenario.initialScaffoldingA1A2.keywordBank
    .slice(0, 3)
    .map((k) => k.term);
  const starter =
    scenario.initialScaffoldingA1A2.sentenceStarters[0] ??
    "First, let me share my current status on...";
  const modelExample = scenario.initialScaffoldingA1A2.sentenceStarters.join(
    " "
  );

  return {
    level1Keywords: keywords.length > 0 ? keywords : ["status", "next step", "blocker"],
    level2SentenceStarter: `${starter} ___`,
    level3ModelExample: `${modelExample} the validation tests.`,
    hintNoteEs: includeSpanishNote
      ? scenario.initialScaffoldingA1A2.hintEs
      : null,
  };
}
