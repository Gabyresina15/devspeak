import type { CefrLevel, DevRole, ErrorCategory } from "@/types/database";
import { ERROR_CATEGORY_LABELS } from "@/lib/validations/domain";
import { buildTechnicalCloze } from "@/lib/srs/exercises";
import type { FoundationDrill } from "@/lib/learn/curriculum";

export interface VaultRemediationInput {
  id: string;
  pattern_key: string;
  category: ErrorCategory;
  original_phrase: string;
  corrected_phrase: string;
  explanation: string;
  technical_context: string | null;
  recurrence_count: number;
}

export interface DynamicVaultMicroLesson {
  vaultItemId: string;
  patternKey: string;
  category: ErrorCategory;
  categoryLabel: string;
  recurrenceCount: number;
  technicalContext: string;
  originalPhrase: string;
  correctedPhrase: string;
  explanation: string;
  drills: readonly [FoundationDrill, FoundationDrill, FoundationDrill];
}

export interface RoleLexiconPair {
  term: string;
  sampleSentence: string;
  noteEs: string;
}

export const ROLE_CONTEXT_LEXICON: Record<DevRole, readonly RoleLexiconPair[]> =
  {
    frontend: [
      {
        term: "derived state",
        sampleSentence:
          "Instead of syncing in useEffect, let's compute the filtered list as derived state.",
        noteEs: "Estado derivado (calculado en render sin efecto extra).",
      },
      {
        term: "layout shift",
        sampleSentence:
          "I added a skeleton placeholder to prevent cumulative layout shift on mobile.",
        noteEs: "Salto visual de layout al cargar contenido.",
      },
    ],
    backend: [
      {
        term: "idempotency key",
        sampleSentence:
          "We added an idempotency key so retried webhook deliveries never double-charge.",
        noteEs: "Clave de idempotencia para evitar ejecuciones duplicadas.",
      },
      {
        term: "N+1 query",
        sampleSentence:
          "Batching the invoice lookup removes the N+1 query under peak traffic.",
        noteEs: "Consulta N+1 (una query por ítem en un loop).",
      },
    ],
    full_stack: [
      {
        term: "end-to-end contract",
        sampleSentence:
          "Sharing the Zod schema keeps the API and form validation in sync end to end.",
        noteEs: "Contrato tipado compartido entre cliente y servidor.",
      },
      {
        term: "row-level security",
        sampleSentence:
          "Row-level security ensures no authenticated user can query another tenant's rows.",
        noteEs: "Seguridad a nivel de fila (RLS) en PostgreSQL.",
      },
    ],
    mobile: [
      {
        term: "offline queue",
        sampleSentence:
          "We store failed check-ins in an offline queue and retry once connectivity returns.",
        noteEs: "Cola local offline para reintentar al recuperar red.",
      },
      {
        term: "cold start time",
        sampleSentence:
          "Lazy-loading the onboarding screens cut cold start time by 300 milliseconds.",
        noteEs: "Tiempo de arranque en frío de la app móvil.",
      },
    ],
    devops: [
      {
        term: "readiness probe",
        sampleSentence:
          "The readiness probe prevents traffic from hitting pods before migrations finish.",
        noteEs: "Sonda de disponibilidad antes de recibir tráfico.",
      },
      {
        term: "rolling update",
        sampleSentence:
          "Switching from Recreate to RollingUpdate eliminates zero-downtime deploy drops.",
        noteEs: "Actualización progresiva sin caída de servicio.",
      },
    ],
    data_ai: [
      {
        term: "batch embedding",
        sampleSentence:
          "Switching to batch embedding requests cut backfill latency by ten times.",
        noteEs: "Generación de embeddings por lotes en vez de uno por uno.",
      },
      {
        term: "structured output",
        sampleSentence:
          "Enforcing strict JSON schema guarantees reliable structured outputs downstream.",
        noteEs: "Salida JSON estructurada validada por esquema estricto.",
      },
    ],
  };

function deterministicHash(seed: string): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function deterministicShuffle<T>(items: readonly T[], seed: string): T[] {
  const arr = [...items];
  let state = deterministicHash(seed) || 1;
  for (let i = arr.length - 1; i > 0; i--) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = state % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j] as T;
    arr[j] = tmp as T;
  }
  return arr;
}

function extractDistractorWord(
  originalPhrase: string,
  correctedTokens: readonly string[]
): string | null {
  const correctedLower = new Set(
    correctedTokens.map((t) => t.toLowerCase().replace(/[^a-z0-9']/g, ""))
  );
  const origWords = originalPhrase
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 1);

  for (const word of origWords) {
    const clean = word.toLowerCase().replace(/[^a-z0-9']/g, "");
    if (clean.length >= 2 && !correctedLower.has(clean)) {
      return word;
    }
  }
  return null;
}

/**
 * Converts a recurring Error Vault record into a personalized, zero-AI-cost
 * 3-exercise remediation micro-lesson (Token Assembly -> Contrastive Choice -> Cloze Fill).
 */
export function buildDynamicVaultMicroLesson(
  item: VaultRemediationInput
): DynamicVaultMicroLesson {
  const cleanOriginal = item.original_phrase.trim();
  const cleanCorrected = item.corrected_phrase.trim();
  const context = item.technical_context?.trim() || "Recent Engineering Practice";
  const categoryLabel = ERROR_CATEGORY_LABELS[item.category];

  // Drill 1: Token assembly of the corrected phrase (+ optional distractor from original mistake)
  const expectedTokens = cleanCorrected
    .split(/\s+/)
    .filter((w) => w.length > 0)
    .slice(0, 14);
  const distractor = extractDistractorWord(cleanOriginal, expectedTokens);
  const rawPool = distractor
    ? [...expectedTokens, distractor]
    : [...expectedTokens];
  let shuffledPool = deterministicShuffle(rawPool, `${item.id}:tokens`);
  if (
    shuffledPool.length > 1 &&
    shuffledPool.join(" ") === expectedTokens.join(" ")
  ) {
    shuffledPool = [...shuffledPool.slice(1), shuffledPool[0] as string];
  }

  const drill1: FoundationDrill = {
    id: `vault-${item.id}-d1`,
    type: "token_assembly",
    instructionEs: `Reconstruí la forma correcta para corregir tu patrón recurrente «${item.pattern_key}»${distractor ? " (cuidado: incluimos una palabra de tu error original como trampa)" : ""}:`,
    instructionEn: `Rebuild the natural phrasing for your recurring pattern "${item.pattern_key}"${distractor ? " (watch out: 1 word from your original mistake is mixed in)" : ""}:`,
    availableTokens: shuffledPool,
    expectedTokens,
    explanationEs: item.explanation,
    explanationEn: item.explanation,
  };

  // Drill 2: Contrastive 3-option choice (Corrected vs Original vs Truncated/Weak variant)
  const weakVariant =
    cleanOriginal.endsWith(".")
      ? `${cleanOriginal.slice(0, -1)} please.`
      : `Actually, ${cleanOriginal.charAt(0).toLowerCase()}${cleanOriginal.slice(1)}`;

  const taggedOptions = deterministicShuffle(
    [
      { text: cleanCorrected, isCorrect: true },
      { text: cleanOriginal, isCorrect: false },
      { text: weakVariant, isCorrect: false },
    ],
    `${item.id}:choice`
  );

  const correctIndex = Math.max(
    0,
    taggedOptions.findIndex((o) => o.isCorrect)
  ) as 0 | 1 | 2;

  const drill2: FoundationDrill = {
    id: `vault-${item.id}-d2`,
    type: "trap_choice",
    promptEs: `En contexto de «${context}», ¿cuál de estas versiones evita el error (${categoryLabel})?`,
    promptEn: `In "${context}", which version avoids your recurring ${categoryLabel.toLowerCase()} habit?`,
    options: [
      taggedOptions[0]?.text ?? cleanCorrected,
      taggedOptions[1]?.text ?? cleanOriginal,
      taggedOptions[2]?.text ?? weakVariant,
    ],
    correctIndex,
    explanationEs: item.explanation,
    explanationEn: item.explanation,
  };

  // Drill 3: Targeted cloze fill on the exact changed span
  const cloze = buildTechnicalCloze(cleanOriginal, cleanCorrected);
  const blankIndex = cloze.clozeSentence.indexOf("______");
  const hasMultipleBlanks =
    blankIndex !== -1 &&
    cloze.clozeSentence.indexOf("______", blankIndex + 6) !== -1;
  const sentenceBefore = hasMultipleBlanks
    ? `${cloze.clozeSentence} →`
    : blankIndex !== -1
      ? cloze.clozeSentence.slice(0, blankIndex).trim()
      : "";
  const sentenceAfter = hasMultipleBlanks
    ? ""
    : blankIndex !== -1
      ? cloze.clozeSentence.slice(blankIndex + 6).trim()
      : "";

  const drill3: FoundationDrill = {
    id: `vault-${item.id}-d3`,
    type: "guided_fill",
    instructionEs: `Completá el fragmento clave que transforma tu frase original («${cleanOriginal}») en inglés natural:`,
    instructionEn: `Type the missing key phrase that upgrades "${cleanOriginal}" to natural English:`,
    sentenceBefore,
    sentenceAfter,
    acceptedAnswers: [cloze.maskedTarget, cleanCorrected],
    hintPlaceholder: cloze.maskedTarget,
    explanationEs: item.explanation,
    explanationEn: item.explanation,
  };

  return {
    vaultItemId: item.id,
    patternKey: item.pattern_key,
    category: item.category,
    categoryLabel,
    recurrenceCount: item.recurrence_count,
    technicalContext: context,
    originalPhrase: cleanOriginal,
    correctedPhrase: cleanCorrected,
    explanation: item.explanation,
    drills: [drill1, drill2, drill3],
  };
}

export function selectTopVaultItemsForRemediation(
  items: readonly VaultRemediationInput[],
  maxCount = 3
): DynamicVaultMicroLesson[] {
  const sorted = [...items]
    .filter(
      (i) =>
        i.original_phrase.trim().length >= 4 &&
        i.corrected_phrase.trim().length >= 4 &&
        i.original_phrase.trim().toLowerCase() !==
          i.corrected_phrase.trim().toLowerCase()
    )
    .sort((a, b) => b.recurrence_count - a.recurrence_count)
    .slice(0, maxCount);

  return sorted.map(buildDynamicVaultMicroLesson);
}

export function getRoleTrackLabel(devRole: DevRole, cefr: CefrLevel): string {
  const labels: Record<DevRole, string> = {
    frontend: "Frontend",
    backend: "Backend",
    full_stack: "Full-Stack",
    mobile: "Mobile",
    devops: "DevOps",
    data_ai: "Data & AI",
  };
  return `${labels[devRole]} Track • CEFR ${cefr}`;
}
