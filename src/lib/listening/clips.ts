import type { CefrLevel } from "@/types/database";
import type {
  ClientListeningClip,
  ClientListeningQuestion,
  ConnectedSpeechDrill,
  ConnectedSpeechPhenomenon,
  DictationScoreResult,
  ListeningComprehensionGradeResult,
  ListeningTranscriptLine,
  SpokenFeatureCallout,
} from "@/lib/listening/types";
import {
  CONNECTED_SPEECH_DRILLS,
  scoreConnectedSpeechDecode,
  scoreListeningDictation,
} from "@/lib/listening/connected-speech";

export {
  CONNECTED_SPEECH_DRILLS,
  scoreConnectedSpeechDecode,
  scoreListeningDictation,
};
export type {
  ClientListeningClip,
  ClientListeningQuestion,
  ConnectedSpeechDrill,
  ConnectedSpeechPhenomenon,
  DictationScoreResult,
  ListeningComprehensionGradeResult,
  ListeningTranscriptLine,
  SpokenFeatureCallout,
};

export interface ListeningComprehensionQuestion {
  id: string;
  questionEs: string;
  questionEn: string;
  options: readonly [string, string, string];
  correctIndex: 0 | 1 | 2;
  explanationEs: string;
  explanationEn: string;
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

/**
 * Strips `correctIndex` and explanations so listening answer keys never ship
 * in client bundles (SEC-06).
 */
export function getPublicListeningClips(): ClientListeningClip[] {
  return LISTENING_CLIPS.map((clip) => ({
    id: clip.id,
    lessonSlug: clip.lessonSlug,
    cefrBand: clip.cefrBand,
    defaultSpeed: clip.defaultSpeed,
    durationLabel: clip.durationLabel,
    scenarioTag: clip.scenarioTag,
    title: clip.title,
    briefingEs: clip.briefingEs,
    briefingEn: clip.briefingEn,
    transcript: clip.transcript,
    comprehension: [
      {
        id: clip.comprehension[0].id,
        questionEs: clip.comprehension[0].questionEs,
        questionEn: clip.comprehension[0].questionEn,
        options: clip.comprehension[0].options,
      },
      {
        id: clip.comprehension[1].id,
        questionEs: clip.comprehension[1].questionEs,
        questionEn: clip.comprehension[1].questionEn,
        options: clip.comprehension[1].options,
      },
    ],
    dictation: clip.dictation,
    spokenFeatures: clip.spokenFeatures,
  }));
}

/**
 * Server-authoritative grading for Listening Lab submissions (SEC-02).
 */
export function gradeListeningClipSubmission(
  clip: ListeningClip,
  answers: Readonly<Record<string, number>>,
  dictationText: string
): {
  combinedScore: number;
  comprehensionPercent: number;
  dictationResult: DictationScoreResult;
  comprehensionResults: ListeningComprehensionGradeResult[];
} {
  let compCorrect = 0;
  const comprehensionResults: ListeningComprehensionGradeResult[] =
    clip.comprehension.map((q) => {
      const picked = answers[q.id];
      const selectedIndex =
        typeof picked === "number" && Number.isInteger(picked) ? picked : null;
      const isCorrect = selectedIndex === q.correctIndex;
      if (isCorrect) {
        compCorrect += 1;
      }
      return {
        questionId: q.id,
        correctIndex: q.correctIndex,
        selectedIndex,
        isCorrect,
        explanationEs: q.explanationEs,
        explanationEn: q.explanationEn,
      };
    });

  const comprehensionPercent = Math.round(
    (compCorrect / clip.comprehension.length) * 100
  );
  const trimmedDictation = dictationText.trim();
  const dictationResult = scoreListeningDictation(
    clip.dictation.targetSentence,
    trimmedDictation
  );
  const dictationWeightScore =
    trimmedDictation.length > 0 ? dictationResult.accuracyPercent : 50;
  const combinedScore = Math.max(
    0,
    Math.min(
      100,
      Math.round(comprehensionPercent * 0.6 + dictationWeightScore * 0.4)
    )
  );

  return {
    combinedScore,
    comprehensionPercent,
    dictationResult,
    comprehensionResults,
  };
}
