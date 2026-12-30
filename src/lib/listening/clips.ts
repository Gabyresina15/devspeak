import type { CefrLevel } from "@/types/database";

export interface ListeningTranscriptLine {
  speaker: string;
  textEn: string;
  translationEs: string;
}

export interface ListeningComprehensionQuestion {
  id: string;
  questionEs: string;
  questionEn: string;
  options: readonly [string, string, string];
  correctIndex: 0 | 1 | 2;
  explanationEs: string;
  explanationEn: string;
}

export interface SpokenFeatureCallout {
  spokenForm: string;
  meaningEs: string;
  usageNoteEn: string;
}

export interface ListeningClip {
  id: string;
  lessonSlug: string; // Stored in lesson_completions as `listen:<id>`
  cefrBand: CefrLevel;
  defaultSpeed: number;
  durationLabel: string;
  scenarioTag: string;
  title: string;
  briefingEs: string;
  briefingEn: string;
  transcript: readonly ListeningTranscriptLine[];
  comprehension: readonly [
    ListeningComprehensionQuestion,
    ListeningComprehensionQuestion,
  ];
  dictation: {
    targetSentence: string;
    contextPromptEs: string;
    contextPromptEn: string;
  };
  spokenFeatures: readonly SpokenFeatureCallout[];
}

export const LISTENING_CLIPS: readonly ListeningClip[] = [
  {
    id: "a1-standup-audio",
    lessonSlug: "listen:a1-standup-audio",
    cefrBand: "A1",
    defaultSpeed: 0.85,
    durationLabel: "25s",
    scenarioTag: "Daily Standup",
    title: "Morning Standup: Login Bug & Staging Blocker",
    briefingEs:
      "Escuchá primero SIN leer. Identificá qué terminó el developer ayer y qué lo tiene frenado hoy.",
    briefingEn:
      "Listen blind first. Catch what the developer finished yesterday and what is blocking them today.",
    transcript: [
      {
        speaker: "Tech Lead",
        textEn: "Morning Alex! How did the login form go yesterday?",
        translationEs: "¡Buen día Alex! ¿Cómo te fue ayer con el formulario de login?",
      },
      {
        speaker: "Alex",
        textEn: "Morning! Yesterday I fixed the password error and pushed the branch.",
        translationEs: "¡Buen día! Ayer arreglé el error de contraseña y subí la rama.",
      },
      {
        speaker: "Alex",
        textEn: "Today I am testing on staging, but I am blocked on the email key.",
        translationEs: "Hoy estoy probando en staging, pero estoy bloqueado con la clave de email.",
      },
      {
        speaker: "Tech Lead",
        textEn: "No problem, I will send you the staging key right after this call.",
        translationEs: "No hay problema, te mando la clave de staging apenas termine esta llamada.",
      },
    ],
    comprehension: [
      {
        id: "l-a1-1-q1",
        questionEs: "¿Qué terminó Alex ayer?",
        questionEn: "What did Alex finish yesterday?",
        options: [
          "Deployed the app to production.",
          "Fixed the password error and pushed the branch.",
          "Updated the email key on staging.",
        ],
        correctIndex: 1,
        explanationEs:
          "Alex dijo en pasado simple: «Yesterday I fixed the password error and pushed the branch».",
        explanationEn:
          "Alex reported in Past Simple: 'Yesterday I fixed the password error and pushed the branch.'",
      },
      {
        id: "l-a1-1-q2",
        questionEs: "¿Cómo se va a destrabar el bloqueo de Alex?",
        questionEn: "How will Alex's blocker be resolved?",
        options: [
          "Alex will skip staging tests today.",
          "QA will reset the database.",
          "The Tech Lead will send the staging email key after the call.",
        ],
        correctIndex: 2,
        explanationEs:
          "El Tech Lead cerró con: «I will send you the staging key right after this call».",
        explanationEn:
          "The Tech Lead said: 'I will send you the staging key right after this call.'",
      },
    ],
    dictation: {
      targetSentence: "Today I am testing on staging, but I am blocked on the email key.",
      contextPromptEs: "Reproducí solo esta frase clave y escribí lo que escuchás:",
      contextPromptEn: "Play this single key line and type what you hear:",
    },
    spokenFeatures: [
      {
        spokenForm: "pushed the branch",
        meaningEs: "subí la rama a Git (verbo en pasado: /pʊʃt/)",
        usageNoteEn: "Regular -ed sounds like a crisp /t/ after 'sh'.",
      },
      {
        spokenForm: "right after this call",
        meaningEs: "apenas termine esta llamada",
        usageNoteEn: "Common remote-team closing phrase to commit an immediate follow-up.",
      },
    ],
  },
  {
    id: "a1-code-symbols-audio",
    lessonSlug: "listen:a1-code-symbols-audio",
    cefrBand: "A1",
    defaultSpeed: 0.85,
    durationLabel: "30s",
    scenarioTag: "Pair Debugging",
    title: "Pair Programming: Reading Code & Technical Terms Aloud",
    briefingEs:
      "Atención a cómo suenan en inglés palabras técnicas como «cache», «queue», «query» y «null».",
    briefingEn:
      "Focus on spoken pronunciation of high-frequency code words like 'cache', 'queue', 'query', and 'null'.",
    transcript: [
      {
        speaker: "Senior Dev",
        textEn: "Look at line forty-two. The user object is null when the cache is empty.",
        translationEs: "Mirá la línea 42. El objeto user viene null cuando la caché está vacía.",
      },
      {
        speaker: "Junior Dev",
        textEn: "Got it. Should we add a fallback query before pushing to the queue?",
        translationEs: "Entendido. ¿Deberíamos agregar una query de respaldo antes de mandar a la cola?",
      },
      {
        speaker: "Senior Dev",
        textEn: "Yes, check if user is not equal to null, and return early with status four hundred.",
        translationEs: "Sí, chequeá si user es distinto de null y retorná temprano con status 400.",
      },
    ],
    comprehension: [
      {
        id: "l-a1-2-q1",
        questionEs: "¿Cuándo viene «null» el objeto user?",
        questionEn: "When is the user object null?",
        options: [
          "When the cache is empty.",
          "When the queue is full.",
          "When status 200 is returned.",
        ],
        correctIndex: 0,
        explanationEs:
          "«The user object is null when the cache is empty» (cache suena /kæʃ/, igual que «cash»).",
        explanationEn:
          "'The user object is null when the cache is empty' ('cache' sounds like 'cash').",
      },
      {
        id: "l-a1-2-q2",
        questionEs: "¿Qué propone hacer la Senior Dev si falta el usuario?",
        questionEn: "What does the Senior Dev suggest if user is missing?",
        options: [
          "Retry five times in a loop.",
          "Return early with HTTP status 400.",
          "Delete the user from the database.",
        ],
        correctIndex: 1,
        explanationEs:
          "«return early with status four hundred» = retornar temprano con 400 (Bad Request).",
        explanationEn: "She recommends an early return with status 400.",
      },
    ],
    dictation: {
      targetSentence: "The user object is null when the cache is empty.",
      contextPromptEs: "Escuchá la línea y escribila tal como suena:",
      contextPromptEn: "Listen to the line and type what you hear:",
    },
    spokenFeatures: [
      {
        spokenForm: "cache (/kæʃ/)",
        meaningEs: "caché — suena igual que «cash», nunca «caché»",
        usageNoteEn: "One syllable, rhymes with 'flash' or 'cash'.",
      },
      {
        spokenForm: "queue (/kjuː/)",
        meaningEs: "cola de mensajes — suena igual que la letra «Q»",
        usageNoteEn: "Pronounced exactly like the letter 'Q'; the last four letters are silent.",
      },
    ],
  },
  {
    id: "a2-bug-repro-call",
    lessonSlug: "listen:a2-bug-repro-call",
    cefrBand: "A2",
    defaultSpeed: 0.92,
    durationLabel: "30s",
    scenarioTag: "QA Huddle",
    title: "QA Sync: Reproducing a Mobile Checkout Freeze",
    briefingEs:
      "Escuchá los pasos de reproducción que describe QA y en qué dispositivo ocurre el fallo.",
    briefingEn:
      "Listen for the exact reproduction condition and device where the checkout freezes.",
    transcript: [
      {
        speaker: "QA Engineer",
        textEn: "Hey! I found a bug on Safari mobile right before checkout.",
        translationEs: "¡Hola! Encontré un bug en Safari móvil justo antes del checkout.",
      },
      {
        speaker: "QA Engineer",
        textEn: "When I tap Pay twice quickly, the page freezes instead of showing a spinner.",
        translationEs: "Cuando toco Pagar dos veces rápido, la página se congela en vez de mostrar un spinner.",
      },
      {
        speaker: "Frontend Dev",
        textEn: "Good catch. It sounds like the button stays enabled during the request.",
        translationEs: "Buena observación. Suena a que el botón queda habilitado durante el request.",
      },
      {
        speaker: "Frontend Dev",
        textEn: "I will disable the button on submit and push a fix by four p.m.",
        translationEs: "Voy a deshabilitar el botón al enviar y subir un fix para las 4 p.m.",
      },
    ],
    comprehension: [
      {
        id: "l-a2-1-q1",
        questionEs: "¿Qué acción dispara el fallo en Safari móvil?",
        questionEn: "What triggers the freeze on mobile Safari?",
        options: [
          "Opening the app with slow Wi-Fi.",
          "Tapping the Pay button twice quickly.",
          "Entering an expired credit card.",
        ],
        correctIndex: 1,
        explanationEs:
          "«When I tap Pay twice quickly, the page freezes instead of showing a spinner».",
        explanationEn:
          "Tapping Pay twice quickly causes the freeze instead of a loading spinner.",
      },
      {
        id: "l-a2-1-q2",
        questionEs: "¿Cuál es la fecha límite que promete el developer?",
        questionEn: "What ETA does the developer commit to?",
        options: [
          "By 4:00 p.m. today.",
          "By tomorrow morning.",
          "Next sprint.",
        ],
        correctIndex: 0,
        explanationEs: "«push a fix by four p.m.» («by» = a más tardar a las 4).",
        explanationEn: "The developer commits to pushing a fix by 4 p.m.",
      },
    ],
    dictation: {
      targetSentence: "When I tap Pay twice quickly, the page freezes instead of showing a spinner.",
      contextPromptEs: "Escribí la frase de pasos de reproducción que escuchás:",
      contextPromptEn: "Type the bug-reproduction sentence you hear:",
    },
    spokenFeatures: [
      {
        spokenForm: "instead of + verb-ing",
        meaningEs: "en lugar de hacer X («instead of showing»)",
        usageNoteEn: "After 'instead of', the following verb always takes -ing.",
      },
      {
        spokenForm: "It sounds like...",
        meaningEs: "Suena a que / parece que...",
        usageNoteEn: "Natural spoken way to share an initial diagnosis.",
      },
    ],
  },
  {
    id: "b1-pr-review-sync",
    lessonSlug: "listen:b1-pr-review-sync",
    cefrBand: "B1",
    defaultSpeed: 1.0,
    durationLabel: "35s",
    scenarioTag: "PR Review Call",
    title: "Code Review Huddle: Batching Queries vs. Shipping Today",
    briefingEs:
      "Escuchá a ritmo real cómo el revisor plantea una preocupación de rendimiento y cómo acuerdan el alcance.",
    briefingEn:
      "Listen at normal pace to how the reviewer raises a performance concern and how they agree on scope.",
    transcript: [
      {
        speaker: "Reviewer",
        textEn: "Thanks for getting this PR up quickly. Overall the logic looks super clean.",
        translationEs: "Gracias por subir este PR rápido. En general la lógica se ve súper limpia.",
      },
      {
        speaker: "Reviewer",
        textEn: "My only concern is the database query inside the loop—it might slow down with five hundred invoices.",
        translationEs: "Mi única preocupación es la query a la BD dentro del loop—puede ponerse lenta con 500 facturas.",
      },
      {
        speaker: "Author",
        textEn: "Fair point. I kept it simple to unblock billing today, but switching to a single batch query takes about twenty minutes.",
        translationEs: "Punto justo. Lo dejé simple para destrabar facturación hoy, pero pasarlo a una sola query en lote lleva unos 20 minutos.",
      },
      {
        speaker: "Reviewer",
        textEn: "Awesome—if it's that quick, let's batch it now and I'll approve as soon as CI is green.",
        translationEs: "Genial—si es tan rápido, agrupémoslo ahora y te apruebo apenas CI esté en verde.",
      },
    ],
    comprehension: [
      {
        id: "l-b1-1-q1",
        questionEs: "¿Cuál es el único problema técnico que señala el revisor?",
        questionEn: "What is the reviewer's sole technical concern?",
        options: [
          "Missing unit tests for invoice validation.",
          "A database query running inside a loop under high invoice volume.",
          "Hardcoded credentials in the webhook route.",
        ],
        correctIndex: 1,
        explanationEs:
          "Señala un clásico N+1: «the database query inside the loop» con 500 facturas.",
        explanationEn:
          "The reviewer flags an N+1 query inside the loop when processing 500 invoices.",
      },
      {
        id: "l-b1-1-q2",
        questionEs: "¿Qué deciden hacer finalmente?",
        questionEn: "What do they agree to do?",
        options: [
          "Merge as-is and refactor next month.",
          "Batch the query now (~20 mins) and approve once CI passes.",
          "Close the PR and redesign the billing table.",
        ],
        correctIndex: 1,
        explanationEs:
          "Como lleva solo 20 minutos, acuerdan agrupar la query antes de mergear.",
        explanationEn:
          "Since batching takes ~20 minutes, they fix it pre-merge and approve on green CI.",
      },
    ],
    dictation: {
      targetSentence: "My only concern is the database query inside the loop.",
      contextPromptEs: "Dictado a ritmo normal — escribí exactamente lo que escuchás:",
      contextPromptEn: "Normal-pace dictation — type what you hear:",
    },
    spokenFeatures: [
      {
        spokenForm: "Fair point.",
        meaningEs: "Punto justo / tenés razón en eso.",
        usageNoteEn: "Concise, zero-ego way to accept valid code review feedback.",
      },
      {
        spokenForm: "as soon as CI is green",
        meaningEs: "apenas pasen los checks de CI",
        usageNoteEn: "Everyday GitHub/GitLab workflow phrasing in distributed teams.",
      },
    ],
  },
  {
    id: "b2-incident-war-room",
    lessonSlug: "listen:b2-incident-war-room",
    cefrBand: "B2",
    defaultSpeed: 1.05,
    durationLabel: "35s",
    scenarioTag: "Incident War Room",
    title: "Production 502 Spike: Mitigation First, Root Cause Second",
    briefingEs:
      "Ritmo de llamada real en EE. UU./Europa. Detectá qué métrica disparó la alerta y el orden exacto de acciones.",
    briefingEn:
      "Real US/EU incident pace. Catch which metric triggered the alert and the exact order of mitigation steps.",
    transcript: [
      {
        speaker: "On-Call SRE",
        textEn: "We've got a five-oh-two spike on checkout—error rate jumped to three percent right after release two-nine-one.",
        translationEs: "Tenemos un pico de 502 en checkout—la tasa de errores saltó al 3% justo tras el release 2.9.1.",
      },
      {
        speaker: "Backend Lead",
        textEn: "Connection pool looks maxed out at fifty of fifty. Rather than debugging live in prod, let's roll back two-nine-one immediately.",
        translationEs: "El pool de conexiones parece al límite en 50 de 50. En vez de depurar en vivo en prod, hagamos rollback de 2.9.1 ya mismo.",
      },
      {
        speaker: "On-Call SRE",
        textEn: "Agreed—kicking off the rollback now. Once error rates drop back under point one percent, we'll pull the slow query logs.",
        translationEs: "De acuerdo—lanzando el rollback ahora. Apenas los errores bajen de 0.1%, sacamos los logs de queries lentas.",
      },
    ],
    comprehension: [
      {
        id: "l-b2-1-q1",
        questionEs: "¿Por qué deciden hacer rollback antes de revisar las queries?",
        questionEn: "Why do they roll back before inspecting query logs?",
        options: [
          "Because the logs were deleted.",
          "To stop user impact immediately rather than debugging live in production.",
          "Because release 2.9.1 had a frontend CSS regression.",
        ],
        correctIndex: 1,
        explanationEs:
          "«Rather than debugging live in prod, let's roll back immediately» — mitigación primero.",
        explanationEn:
          "Mitigation-first incident practice: restore checkout before root-cause debugging.",
      },
      {
        id: "l-b2-1-q2",
        questionEs: "¿Cuándo van a analizar los logs de queries lentas?",
        questionEn: "When will they pull the slow query logs?",
        options: [
          "Once error rates drop back under 0.1%.",
          "Before starting the rollback.",
          "During next Monday's sprint retrospective.",
        ],
        correctIndex: 0,
        explanationEs:
          "«Once error rates drop back under point one percent» (point one = 0.1).",
        explanationEn: "Right after error rates recover below 0.1%.",
      },
    ],
    dictation: {
      targetSentence: "Rather than debugging live in prod, let's roll back immediately.",
      contextPromptEs: "Escribí la frase de decisión de incidente:",
      contextPromptEn: "Type the incident decision sentence:",
    },
    spokenFeatures: [
      {
        spokenForm: "maxed out",
        meaningEs: "al 100% de capacidad / saturado",
        usageNoteEn: "Idiomatic phrasing for saturated CPU, pools, or quotas.",
      },
      {
        spokenForm: "kicking off the rollback",
        meaningEs: "disparando / iniciando el rollback",
        usageNoteEn: "'Kick off' = start a pipeline, deploy, or meeting.",
      },
    ],
  },
  {
    id: "c1-architecture-staff-sync",
    lessonSlug: "listen:c1-architecture-staff-sync",
    cefrBand: "C1",
    defaultSpeed: 1.1,
    durationLabel: "35s",
    scenarioTag: "Staff Architecture Sync",
    title: "Executive BLUF: Async Queue Migration & Noisy-Neighbor Trade-offs",
    briefingEs:
      "Ritmo rápido de Staff Engineer. Identificá la recomendación principal (BLUF) y el riesgo que todavía queda abierto.",
    briefingEn:
      "Fast Staff-level sync. Identify the top-line recommendation (BLUF) and the open operational trade-off.",
    transcript: [
      {
        speaker: "Staff Architect",
        textEn: "Bottom line up front: moving webhook delivery to a partitioned queue cuts p99 latency by sixty percent and isolates noisy tenants.",
        translationEs: "Conclusión al frente: mover la entrega de webhooks a una cola particionada baja la latencia p99 un 60% y aísla tenants ruidosos.",
      },
      {
        speaker: "VP Engineering",
        textEn: "I'm on board with the latency win. What's the main operational trade-off we're signing up for?",
        translationEs: "Estoy a bordo con la mejora de latencia. ¿Cuál es el principal trade-off operativo que asumimos?",
      },
      {
        speaker: "Staff Architect",
        textEn: "We trade strict ordering for throughput—so downstream consumers must enforce idempotency keys before we flip the flag.",
        translationEs: "Cambiamos orden estricto por throughput—así que los consumidores aguas abajo deben exigir claves de idempotencia antes de prender el flag.",
      },
    ],
    comprehension: [
      {
        id: "l-c1-1-q1",
        questionEs: "¿Qué sacrificio arquitectónico implica la nueva cola particionada?",
        questionEn: "What architectural trade-off does the partitioned queue introduce?",
        options: [
          "Higher p99 latency on small tenants.",
          "Trading strict event ordering for higher throughput.",
          "Doubling database storage costs.",
        ],
        correctIndex: 1,
        explanationEs:
          "«We trade strict ordering for throughput» — síntesis ejecutiva directa.",
        explanationEn:
          "The architecture trades strict ordering for throughput.",
      },
      {
        id: "l-c1-1-q2",
        questionEs: "¿Qué prerrequisito técnico debe cumplirse antes de activar el feature flag?",
        questionEn: "What prerequisite must hold before flipping the feature flag?",
        options: [
          "Downstream consumers must enforce idempotency keys.",
          "All tenants must upgrade to paid plans.",
          "Legacy webhooks must be deleted first.",
        ],
        correctIndex: 0,
        explanationEs:
          "«downstream consumers must enforce idempotency keys before we flip the flag».",
        explanationEn:
          "Downstream consumers must enforce idempotency keys pre-rollout.",
      },
    ],
    dictation: {
      targetSentence: "We trade strict ordering for throughput, so downstream consumers must enforce idempotency keys.",
      contextPromptEs: "Dictado Staff/C1 a ritmo real:",
      contextPromptEn: "Staff/C1 rapid dictation:",
    },
    spokenFeatures: [
      {
        spokenForm: "Bottom line up front (BLUF)",
        meaningEs: "Conclusión primero (antes de los detalles técnicos)",
        usageNoteEn: "Gold-standard executive communication pattern in US/EU engineering leadership.",
      },
      {
        spokenForm: "before we flip the flag",
        meaningEs: "antes de activar el feature flag en producción",
        usageNoteEn: "Natural shorthand for enabling a rollout flag.",
      },
    ],
  },
];

function tokenizeForDictation(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 0);
}

export interface DictationScoreResult {
  accuracyPercent: number;
  passed: boolean;
  matchedWords: number;
  totalExpectedWords: number;
  missingKeywords: string[];
}

/**
 * Evaluates a learner's listening dictation attempt with forgiving punctuation/case
 * handling while catching genuinely missed content words.
 */
export function scoreListeningDictation(
  targetSentence: string,
  userAttempt: string
): DictationScoreResult {
  const expected = tokenizeForDictation(targetSentence);
  const actual = tokenizeForDictation(userAttempt);

  if (expected.length === 0) {
    return {
      accuracyPercent: 100,
      passed: true,
      matchedWords: 0,
      totalExpectedWords: 0,
      missingKeywords: [],
    };
  }

  const remaining = new Map<string, number>();
  for (const w of actual) {
    remaining.set(w, (remaining.get(w) ?? 0) + 1);
  }

  let matched = 0;
  const missing: string[] = [];

  for (const word of expected) {
    const count = remaining.get(word) ?? 0;
    if (count > 0) {
      matched += 1;
      remaining.set(word, count - 1);
    } else if (word.length >= 3 && !missing.includes(word)) {
      missing.push(word);
    }
  }

  const accuracyPercent = Math.round((matched / expected.length) * 100);
  return {
    accuracyPercent,
    passed: accuracyPercent >= 75,
    matchedWords: matched,
    totalExpectedWords: expected.length,
    missingKeywords: missing.slice(0, 5),
  };
}

// ============================================================================
// Connected Speech & Reduced Forms Decoder (Bottom-Up Acoustic Segmentation)
// ============================================================================

export type ConnectedSpeechPhenomenon =
  | "assimilation"
  | "elision"
  | "linking"
  | "weak_form"
  | "flap_t";

export interface ConnectedSpeechDrill {
  id: string;
  cefrBand: CefrLevel;
  phenomenon: ConnectedSpeechPhenomenon;
  phenomenonLabel: string;
  spokenAudioText: string;
  acousticApproximation: string;
  canonicalUnreducedText: string;
  playbackRate: number;
  explanationEs: string;
  explanationEn: string;
}

export const CONNECTED_SPEECH_DRILLS: readonly ConnectedSpeechDrill[] = [
  {
    id: "cs-didja-pr",
    cefrBand: "A1",
    phenomenon: "assimilation",
    phenomenonLabel: "Assimilation (/d/ + /j/ → /dʒ/)",
    spokenAudioText: "Did you get a chance to check the pull request?",
    acousticApproximation: '"Didja getta chance tuh check the pull request?"',
    canonicalUnreducedText: "Did you get a chance to check the pull request?",
    playbackRate: 1.05,
    explanationEs:
      "En llamadas reales, «Did you» casi nunca suena separado: la /d/ + /y/ se fusionan en «Didja» y «get a» se pega como «getta».",
    explanationEn:
      "In natural speech, 'Did + you' coalesces into 'Didja' and 'to' reduces to weak '/tə/'.",
  },
  {
    id: "cs-gonna-rollback",
    cefrBand: "A2",
    phenomenon: "weak_form",
    phenomenonLabel: "Reduction ('going to' → 'gonna')",
    spokenAudioText: "We are going to have to roll it back before five.",
    acousticApproximation: '"We\'re gonna hafta roll-it-back before five."',
    canonicalUnreducedText: "We are going to have to roll it back before five.",
    playbackRate: 1.05,
    explanationEs:
      "«going to» se reduce a «gonna», «have to» suena «hafta» y «roll it» se encadena como una sola palabra «rollit».",
    explanationEn:
      "High-frequency auxiliary chains ('going to have to') compress acoustically into 'gonna hafta' while content words carry stress.",
  },
  {
    id: "cs-couldja-spinup",
    cefrBand: "A2",
    phenomenon: "linking",
    phenomenonLabel: "Coalescence + Phrasal Linking",
    spokenAudioText: "Could you spin up a fresh preview branch for QA?",
    acousticApproximation: '"Couldja spin-up-uh fresh preview branch fer QA?"',
    canonicalUnreducedText: "Could you spin up a fresh preview branch for QA?",
    playbackRate: 1.05,
    explanationEs:
      "«Could you» suena «Couldja», «spin up a» se une sin pausas («spin-up-uh») y «for» se debilita a «fer».",
    explanationEn:
      "'Could you' -> 'Couldja', consonant-to-vowel linking joins 'spin_up_a', and 'for' weakens to '/fər/'.",
  },
  {
    id: "cs-shoulda-caught",
    cefrBand: "B1",
    phenomenon: "weak_form",
    phenomenonLabel: "Modal + 'have' Reduction ('shoulda')",
    spokenAudioText: "I should have caught that null check in staging.",
    acousticApproximation: '"I shoulda caught that null check in staging."',
    canonicalUnreducedText: "I should have caught that null check in staging.",
    playbackRate: 1.08,
    explanationEs:
      "«should have» en habla rápida suena «shoulda» (/ʃʊdə/). Nunca se escribe «should of», siempre es «should have».",
    explanationEn:
      "Unstressed 'have' after modals reduces to schwa '/ə/' ('shoulda', 'coulda', 'woulda').",
  },
  {
    id: "cs-hold-off-merging",
    cefrBand: "B1",
    phenomenon: "flap_t",
    phenomenonLabel: "Catenation & Unreleased Stops",
    spokenAudioText: "Let us hold off on merging until the tests pass.",
    acousticApproximation: '"Let\'s hold-off-on merging till the tests pass."',
    canonicalUnreducedText: "Let us hold off on merging until the tests pass.",
    playbackRate: 1.08,
    explanationEs:
      "«hold off on» se pega en un solo bloque rítmico («hold-off-on») y «until» suele acortarse oralmente a «till».",
    explanationEn:
      "Consecutive vowel-initial prepositions ('off on') link seamlessly onto preceding final consonants.",
  },
  {
    id: "cs-outta-memory",
    cefrBand: "B2",
    phenomenon: "flap_t",
    phenomenonLabel: "Flap-T + Preposition Reduction ('outta')",
    spokenAudioText: "The worker ran out of memory right after deployment.",
    acousticApproximation: '"The worker ran outta memory righ-dafter deployment."',
    canonicalUnreducedText: "The worker ran out of memory right after deployment.",
    playbackRate: 1.1,
    explanationEs:
      "En inglés norteamericano, la /t/ entre vocales vibra suave como una /r/ española: «out of» → «outta», «right after» → «righ-dafter».",
    explanationEn:
      "Intervocalic /t/ voices into an alveolar flap: 'out of' -> 'outta' and 'right after' -> 'righ-dafter'.",
  },
  {
    id: "cs-wanna-align",
    cefrBand: "B2",
    phenomenon: "elision",
    phenomenonLabel: "T-Elision & Weak Function Words",
    spokenAudioText: "I just want to make sure we are aligned on scope.",
    acousticApproximation: '"I jus\' wanna make sure we\'re aligned-on scope."',
    canonicalUnreducedText: "I just want to make sure we are aligned on scope.",
    playbackRate: 1.12,
    explanationEs:
      "La /t/ final de «just» desaparece antes de consonante («jus'») y «want to» suena «wanna».",
    explanationEn:
      "Word-final /t/ after /s/ ('just') commonly elides before consonants in rapid professional speech.",
  },
  {
    id: "cs-wouldntve-scaled",
    cefrBand: "C1",
    phenomenon: "weak_form",
    phenomenonLabel: "Double Contraction ('wouldn't've')",
    spokenAudioText: "That synchronous loop would not have scaled under peak load.",
    acousticApproximation: '"That synchronous loop wouldn\'t\'ve scaled under peak load."',
    canonicalUnreducedText:
      "That synchronous loop would not have scaled under peak load.",
    playbackRate: 1.14,
    explanationEs:
      "En discusiones de arquitectura C1, «would not have» se contrae oralmente en tres sílabas rápidas: «wouldn't've» (/ˈwʊdəntəv/).",
    explanationEn:
      "Spoken counterfactuals frequently compress 'would not have' into '/ˈwʊdəntəv/' while stressing 'scaled' and 'peak load'.",
  },
];

const CONTRACTION_EXPANSIONS: readonly [RegExp, string][] = [
  [/\bwere\b/g, "we are"],
  [/\blets\b/g, "let us"],
  [/\bwouldntve\b/g, "would not have"],
  [/\bwouldnt\b/g, "would not"],
  [/\bshouldve\b/g, "should have"],
  [/\bcouldve\b/g, "could have"],
  [/\btill\b/g, "until"],
];

function normalizeConnectedDecode(text: string): string {
  let clean = text
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  for (const [pattern, replacement] of CONTRACTION_EXPANSIONS) {
    clean = clean.replace(pattern, replacement);
  }
  return clean;
}

export function scoreConnectedSpeechDecode(
  drill: ConnectedSpeechDrill,
  userAttempt: string
): DictationScoreResult {
  const normTarget = normalizeConnectedDecode(drill.canonicalUnreducedText);
  const normUser = normalizeConnectedDecode(userAttempt);
  return scoreListeningDictation(normTarget, normUser);
}
