import type { CefrLevel } from "@/types/database";
import { CEFR_LEVELS } from "@/lib/validations/domain";

export interface FormulaBlock {
  pattern: string;
  exampleEn: string;
  translationEs: string;
  pronunciationTip: string;
}

export interface HispanicTrapCard {
  wrongEn: string;
  whyWrongEs: string;
  whyWrongEn: string;
  naturalEn: string;
  patternKey: string;
}

export interface DialogueTurnLine {
  speaker: string;
  textEn: string;
  translationEs: string;
  highlightedChunk: string;
}

export type FoundationDrill =
  | {
      id: string;
      type: "token_assembly";
      instructionEs: string;
      instructionEn: string;
      availableTokens: readonly string[];
      expectedTokens: readonly string[];
      explanationEs: string;
      explanationEn: string;
    }
  | {
      id: string;
      type: "trap_choice";
      promptEs: string;
      promptEn: string;
      options: readonly [string, string, string];
      correctIndex: 0 | 1 | 2;
      explanationEs: string;
      explanationEn: string;
    }
  | {
      id: string;
      type: "guided_fill";
      instructionEs: string;
      instructionEn: string;
      sentenceBefore: string;
      sentenceAfter: string;
      acceptedAnswers: readonly string[];
      hintPlaceholder: string;
      explanationEs: string;
      explanationEn: string;
    };

export interface FoundationUnit {
  slug: string;
  unitNumber: number;
  cefrBand: CefrLevel;
  estimatedMinutes: number;
  title: string;
  goalEs: string;
  goalEn: string;
  teach: {
    coreRuleEs: string;
    coreRuleEn: string;
    formulaBlocks: readonly FormulaBlock[];
    hispanicTrap: HispanicTrapCard;
  };
  inputDialogue: {
    contextLabel: string;
    lines: readonly DialogueTurnLine[];
  };
  drills: readonly [FoundationDrill, FoundationDrill, FoundationDrill];
  outputBridge: {
    readyPromptEs: string;
    readyPromptEn: string;
    targetHref: string;
    targetLabel: string;
  };
}

export const FOUNDATION_UNITS: readonly FoundationUnit[] = [
  {
    slug: "a1-u1-present-work",
    unitNumber: 1,
    cefrBand: "A1",
    estimatedMinutes: 5,
    title: "Your Role & What You Are Building Today",
    goalEs:
      "Armar tus primeras frases de trabajo desde cero para decir quién sos y en qué tarea estás trabajando hoy.",
    goalEn:
      "Build your first workplace sentences from zero to introduce your role and current task.",
    teach: {
      coreRuleEs:
        "En español decimos «Estoy arreglando el login» sin decir «Yo». En inglés NUNCA se omite el sujeto: toda oración de trabajo hoy arranca con «I am» + verbo terminado en «-ing» + «on» cuando hablás de una tarea o proyecto.",
      coreRuleEn:
        "English never drops the subject pronoun. To describe active tasks in progress today, always pair 'I am' + verb-ing + 'on [task/feature]'.",
      formulaBlocks: [
        {
          pattern: "I am a [track] developer.",
          exampleEn: "I am a full-stack developer on the payments team.",
          translationEs: "Soy desarrollador full-stack en el equipo de pagos.",
          pronunciationTip: "«I am a» suena unido como /ai-æm-ə/.",
        },
        {
          pattern: "Today I am working on [task].",
          exampleEn: "Today I am working on the authentication form.",
          translationEs: "Hoy estoy trabajando en el formulario de autenticación.",
          pronunciationTip: "Siempre usá «working ON» para tareas (nunca «working in»).",
        },
        {
          pattern: "Right now I am fixing / testing [target].",
          exampleEn: "Right now I am testing the checkout endpoint.",
          translationEs: "Ahora mismo estoy probando el endpoint de pagos.",
          pronunciationTip: "«Right now» reemplaza al falso amigo «Actually».",
        },
      ],
      hispanicTrap: {
        wrongEn: "Actually I work in the login bug.",
        whyWrongEs:
          "Doble trampa clásica: «Actually» significa «en realidad» (NO «actualmente»), y «work in» es para lugares físicos («in an office»).",
        whyWrongEn:
          "'Actually' means 'in reality', not 'currently', and tasks take the preposition 'on', not 'in'.",
        naturalEn: "Right now I am working on the login bug.",
        patternKey: "false_friend_actually_right_now",
      },
    },
    inputDialogue: {
      contextLabel: "Morning Standup — First 20 Seconds",
      lines: [
        {
          speaker: "Tech Lead",
          textEn: "Good morning! What are you focusing on today?",
          translationEs: "¡Buen día! ¿En qué te estás enfocando hoy?",
          highlightedChunk: "focusing on today",
        },
        {
          speaker: "Developer",
          textEn: "Morning! Today I am working on the user profile page.",
          translationEs: "¡Buen día! Hoy estoy trabajando en la página de perfil.",
          highlightedChunk: "Today I am working on",
        },
        {
          speaker: "Developer",
          textEn: "Right now I am testing the save button on mobile.",
          translationEs: "Ahora mismo estoy probando el botón de guardar en móvil.",
          highlightedChunk: "Right now I am testing",
        },
      ],
    },
    drills: [
      {
        id: "a1-u1-d1",
        type: "token_assembly",
        instructionEs:
          "Tocá los bloques en orden para decir: «Hoy estoy trabajando en la API de login.» (Cuidado: sobra 1 palabra trampa).",
        instructionEn:
          "Tap the blocks in order to say: 'Today I am working on the login API.' (1 distractor token included).",
        availableTokens: [
          "working",
          "Today",
          "in",
          "I",
          "the",
          "am",
          "on",
          "login",
          "API.",
        ],
        expectedTokens: [
          "Today",
          "I",
          "am",
          "working",
          "on",
          "the",
          "login",
          "API.",
        ],
        explanationEs:
          "Estructura fija: Today + I am + working + ON + the login API («on» para tareas, nunca «in»).",
        explanationEn:
          "Fixed structure: Today + I am + working + ON + the login API.",
      },
      {
        id: "a1-u1-d2",
        type: "trap_choice",
        promptEs:
          "Querés decir en tu Daily: «Actualmente estoy arreglando un error en producción.» ¿Cuál suena natural?",
        promptEn:
          "How do you naturally say that you are currently fixing a bug in production?",
        options: [
          "Actually fixing a bug in production.",
          "Right now I am fixing a bug in production.",
          "Today am fix a bug on production.",
        ],
        correctIndex: 1,
        explanationEs:
          "«Right now I am fixing...» incluye el sujeto obligatorio «I», el verbo en «-ing» y evita el falso amigo «Actually».",
        explanationEn:
          "'Right now I am fixing...' keeps the required subject 'I' and avoids the false friend 'Actually'.",
      },
      {
        id: "a1-u1-d3",
        type: "guided_fill",
        instructionEs:
          "Completá los 3 espacios cortos para decir «Hoy estoy trabajando en...»:",
        instructionEn: "Fill the 3 short words for 'Today ___ ___ ___ the dashboard':",
        sentenceBefore: "Today",
        sentenceAfter: "the new dashboard.",
        acceptedAnswers: [
          "i am working on",
          "i'm working on",
          "i am focusing on",
          "i'm focusing on",
        ],
        hintPlaceholder: "I am working on",
        explanationEs:
          "Podés usar «I am working on» (o contraído «I'm working on»).",
        explanationEn:
          "Use 'I am working on' (or contracted 'I'm working on').",
      },
    ],
    outputBridge: {
      readyPromptEs:
        "Ya sabés construir tu estado de hoy sin caer en «Actually» ni omitir «I am». Probá decirlo en un Daily Standup real.",
      readyPromptEn:
        "You now own the present-progress building block. Deploy it in a live Daily Standup.",
      targetHref: "/simulator?scenario=daily_standup_sync",
      targetLabel: "Practice in Daily Standup →",
    },
  },
  {
    slug: "a1-u2-past-yesterday",
    unitNumber: 2,
    cefrBand: "A1",
    estimatedMinutes: 5,
    title: "Reporting What You Finished Yesterday (Past Simple)",
    goalEs:
      "Contar qué cerraste ayer usando los 8 verbos de ingeniería más frecuentes en pasado sin trabarte.",
    goalEn:
      "Report completed tasks from yesterday using high-frequency past-tense engineering verbs.",
    teach: {
      coreRuleEs:
        "Para algo que terminó ayer («Yesterday»), el verbo lleva «-ed» para todas las personas (I fixed, we deployed, she merged). Secreto clave de pronunciación: la «e» de «-ed» casi nunca suena; «fixed» se pronuncia /fikst/ (1 sola sílaba) y «deployed» /di-ploid/.",
      coreRuleEn:
        "For finished actions in a closed past timeframe ('Yesterday'), use Past Simple (-ed for regular verbs, plus core irregulars like 'built', 'ran', 'wrote', 'found').",
      formulaBlocks: [
        {
          pattern: "Yesterday I finished / fixed / merged [item].",
          exampleEn: "Yesterday I fixed the validation bug and merged the PR.",
          translationEs: "Ayer arreglé el bug de validación y mergeé el PR.",
          pronunciationTip: "«fixed» = /fikst/, «merged» = /mɜːrdʒd/ (sin vocal extra).",
        },
        {
          pattern: "Yesterday I built / wrote [artifact].",
          exampleEn: "Yesterday I wrote unit tests for the auth service.",
          translationEs: "Ayer escribí tests unitarios para el servicio de auth.",
          pronunciationTip: "Irregulares clave: build → built, write → wrote, run → ran.",
        },
        {
          pattern: "We deployed [feature] to staging.",
          exampleEn: "Yesterday afternoon we deployed the hotfix to staging.",
          translationEs: "Ayer a la tarde desplegamos el hotfix a staging.",
          pronunciationTip: "«deployed to staging» (siempre con «to»).",
        },
      ],
      hispanicTrap: {
        wrongEn: "Yesterday I finish the ticket and deploy to staging.",
        whyWrongEs:
          "Dejar el verbo en presente («finish / deploy») después de «Yesterday» confunde al equipo sobre si ya está terminado o sigue pendiente.",
        whyWrongEn:
          "Using base present verbs with 'Yesterday' creates ambiguity about whether the ticket actually shipped.",
        naturalEn: "Yesterday I finished the ticket and deployed it to staging.",
        patternKey: "past_simple_yesterday_ed",
      },
    },
    inputDialogue: {
      contextLabel: "Standup Update — Yesterday + Today",
      lines: [
        {
          speaker: "Tech Lead",
          textEn: "Where did the password reset ticket land yesterday?",
          translationEs: "¿Cómo quedó ayer el ticket de reseteo de contraseña?",
          highlightedChunk: "Where did ... land yesterday",
        },
        {
          speaker: "Developer",
          textEn: "Yesterday I finished the API route and wrote three unit tests.",
          translationEs: "Ayer terminé la ruta de API y escribí tres tests unitarios.",
          highlightedChunk: "Yesterday I finished ... and wrote",
        },
        {
          speaker: "Developer",
          textEn: "We deployed it to staging, and today I am checking the logs.",
          translationEs: "Lo desplegamos a staging, y hoy estoy revisando los logs.",
          highlightedChunk: "We deployed it to staging",
        },
      ],
    },
    drills: [
      {
        id: "a1-u2-d1",
        type: "token_assembly",
        instructionEs:
          "Ordená la frase: «Ayer arreglé el bug y escribí un test.» (Sobra 1 verbo en presente).",
        instructionEn:
          "Assemble: 'Yesterday I fixed the bug and wrote a test.' (1 present-tense distractor included).",
        availableTokens: [
          "fixed",
          "Yesterday",
          "write",
          "I",
          "the",
          "bug",
          "and",
          "wrote",
          "a",
          "test.",
        ],
        expectedTokens: [
          "Yesterday",
          "I",
          "fixed",
          "the",
          "bug",
          "and",
          "wrote",
          "a",
          "test.",
        ],
        explanationEs:
          "Ambos verbos van en pasado porque ocurrieron ayer: «fixed» (regular) y «wrote» (pasado de write).",
        explanationEn:
          "Both verbs take Past Simple under 'Yesterday': 'fixed' and 'wrote'.",
      },
      {
        id: "a1-u2-d2",
        type: "trap_choice",
        promptEs:
          "¿Cuál es la forma correcta para decir «Ayer desplegamos la nueva versión a staging»?",
        promptEn:
          "Which sentence accurately reports deploying the new version to staging yesterday?",
        options: [
          "Yesterday we deploy the new version in staging.",
          "Yesterday we deployed the new version to staging.",
          "Yesterday we was deployed the new version to staging.",
        ],
        correctIndex: 1,
        explanationEs:
          "«We deployed ... to staging»: verbo directo con «-ed» (sin «was») + preposición «to».",
        explanationEn:
          "Active Past Simple 'we deployed' (without 'was') + destination preposition 'to staging'.",
      },
      {
        id: "a1-u2-d3",
        type: "guided_fill",
        instructionEs:
          "Escribí el pasado simple de «fix» para completar la frase:",
        instructionEn: "Type the Past Simple form of 'fix':",
        sentenceBefore: "Yesterday morning I",
        sentenceAfter: "two layout bugs on mobile.",
        acceptedAnswers: ["fixed", "resolved"],
        hintPlaceholder: "fixed",
        explanationEs: "Pasado regular: fix + ed → «fixed» (/fikst/).",
        explanationEn: "Regular past: fix + ed -> 'fixed'.",
      },
    ],
    outputBridge: {
      readyPromptEs:
        "Ahora podés unir Unidad 1 + Unidad 2 («Yesterday I fixed...» + «Today I am working on...») en un Standup completo.",
      readyPromptEn:
        "Combine Unit 1 + Unit 2 to deliver a complete Yesterday + Today standup readout.",
      targetHref: "/simulator?scenario=daily_standup_sync",
      targetLabel: "Deliver Full Standup →",
    },
  },
  {
    slug: "a1-u3-blockers-and-help",
    unitNumber: 3,
    cefrBand: "A1",
    estimatedMinutes: 5,
    title: "Reporting Blockers & Asking for Help on Slack",
    goalEs:
      "Pedir ayuda sin sonar brusco ni inseguro, y explicar qué te está frenando en una tarea.",
    goalEn:
      "Flag blockers clearly and ask teammates for quick help in Slack or standups.",
    teach: {
      coreRuleEs:
        "En equipos remotos nadie adivina que estás trabado si no lo avisás temprano. Usá tres piezas simples: «I am blocked on...» (qué está frenado), «I have a question about...» (tu consulta) y «Could you take a quick look at...?» (pedido amable).",
      coreRuleEn:
        "Flagging blockers early builds trust in remote teams. Pair 'I'm blocked on [X]' with a specific, polite ask: 'Could you take a quick look at [Y]?'",
      formulaBlocks: [
        {
          pattern: "I am blocked on [task] because [reason].",
          exampleEn: "I am blocked on the webhook test because staging is down.",
          translationEs:
            "Estoy bloqueado con el test del webhook porque staging está caído.",
          pronunciationTip: "«blocked on» /blokt-on/.",
        },
        {
          pattern: "I have a quick question about [topic].",
          exampleEn: "I have a quick question about the database schema.",
          translationEs: "Tengo una consulta rápida sobre el esquema de base de datos.",
          pronunciationTip: "Usá «question about», jamás «doubt».",
        },
        {
          pattern: "Could you take a look at [PR / error] when you have 5 minutes?",
          exampleEn:
            "Could you take a look at PR #142 when you have five minutes?",
          translationEs:
            "¿Podrías pegarle una mirada al PR #142 cuando tengas 5 minutos?",
          pronunciationTip: "«Could you» suena mucho más profesional que «Give me / Check this».",
        },
      ],
      hispanicTrap: {
        wrongEn: "I have a doubt with the API token.",
        whyWrongEs:
          "En inglés «doubt» significa desconfianza o sospecha («dudo que funcione»). Para una duda/consulta técnica siempre se dice «I have a question about...».",
        whyWrongEn:
          "'Doubt' implies skepticism or mistrust in English. Use 'I have a question about...' for technical inquiries.",
        naturalEn: "I have a quick question about the API token.",
        patternKey: "false_friend_doubt_question",
      },
    },
    inputDialogue: {
      contextLabel: "Async #backend-dev Slack Thread",
      lines: [
        {
          speaker: "Developer",
          textEn: "Hey Sarah! I have a quick question about the staging environment.",
          translationEs: "¡Hola Sarah! Tengo una consulta rápida sobre el entorno de staging.",
          highlightedChunk: "I have a quick question about",
        },
        {
          speaker: "Developer",
          textEn: "I'm blocked on the payment test because the API returns 403.",
          translationEs:
            "Estoy bloqueado en el test de pagos porque la API devuelve 403.",
          highlightedChunk: "I'm blocked on",
        },
        {
          speaker: "Senior Dev",
          textEn: "Sure! Let me rotate the test key and send you the new config.",
          translationEs: "¡Claro! Dejame rotar la clave de prueba y te paso la nueva config.",
          highlightedChunk: "Let me rotate",
        },
      ],
    },
    drills: [
      {
        id: "a1-u3-d1",
        type: "trap_choice",
        promptEs:
          "Querés escribirle a una compañera por Slack porque tenés una duda sobre una migración SQL. ¿Qué frase usás?",
        promptEn:
          "You want to ask a teammate on Slack about a SQL migration question. Which opener is natural?",
        options: [
          "Hi! I have a doubt with the SQL migration.",
          "Hi! I have a quick question about the SQL migration.",
          "Hi! Explain me the SQL migration please.",
        ],
        correctIndex: 1,
        explanationEs:
          "«I have a quick question about...» es el estándar diario en Slack (y además en inglés nunca se dice «explain me», sino «explain X to me»).",
        explanationEn:
          "'I have a quick question about...' is idiomatic Slack English (avoid 'doubt' and 'explain me').",
      },
      {
        id: "a1-u3-d2",
        type: "token_assembly",
        instructionEs:
          "Ordená el pedido amable: «¿Podrías revisar mi PR cuando tengas un minuto?» (Sobra 1 palabra).",
        instructionEn:
          "Assemble: 'Could you look at my PR when you have a minute?' (1 distractor token).",
        availableTokens: [
          "Could",
          "you",
          "look",
          "at",
          "see",
          "my",
          "PR",
          "when",
          "you",
          "have",
          "a",
          "minute?",
        ],
        expectedTokens: [
          "Could",
          "you",
          "look",
          "at",
          "my",
          "PR",
          "when",
          "you",
          "have",
          "a",
          "minute?",
        ],
        explanationEs:
          "«Could you look at...» respeta el tiempo asíncrono del compañero cuando sumás «when you have a minute?».",
        explanationEn:
          "'Could you look at [X] when you have a minute?' is polite, clear, and async-friendly.",
      },
      {
        id: "a1-u3-d3",
        type: "guided_fill",
        instructionEs:
          "Completá con las 2 palabras para decir «Estoy bloqueado con...»:",
        instructionEn: "Fill the 2 words for 'I am ___ ___ the OAuth callback':",
        sentenceBefore: "Right now I am",
        sentenceAfter: "the OAuth callback.",
        acceptedAnswers: ["blocked on", "stuck on"],
        hintPlaceholder: "blocked on",
        explanationEs:
          "Tanto «blocked on» como «stuck on» son expresiones reales de standup diario.",
        explanationEn:
          "Both 'blocked on' and 'stuck on' are natural engineering idioms.",
      },
    ],
    outputBridge: {
      readyPromptEs:
        "Probá redactar un pedido real de ayuda en Slack aplicando «I have a quick question about...» y «I'm blocked on...».",
      readyPromptEn:
        "Draft a real async Slack help request using these exact blocks.",
      targetHref: "/async-lab",
      targetLabel: "Write a Slack Ask in Async Lab →",
    },
  },
  {
    slug: "a2-u4-git-and-prs",
    unitNumber: 4,
    cefrBand: "A2",
    estimatedMinutes: 6,
    title: "Explaining Pull Requests & Responding to Reviews",
    goalEs:
      "Explicar qué cambia tu PR, agradecer observaciones y decir que estás de acuerdo sin errores típicos.",
    goalEn:
      "Summarize pull request changes, acknowledge reviewer feedback, and agree naturally.",
    teach: {
      coreRuleEs:
        "Las descripciones de PR usan presente simple activo: «This PR adds / fixes / removes...». Y al responder comentarios, recordá la regla de oro: «agree» ya es un verbo («I agree»), ¡jamás lleva «am» adelante!",
      coreRuleEn:
        "PR summaries use crisp Present Simple verbs ('This PR adds / fixes / prevents...'), and 'agree' is a full verb ('I agree', never 'I am agree').",
      formulaBlocks: [
        {
          pattern: "This PR fixes [problem] by [mechanism].",
          exampleEn: "This PR fixes the memory leak by cleaning up the listener.",
          translationEs:
            "Este PR corrige la fuga de memoria limpiando el listener.",
          pronunciationTip: "«by + verbo-ing» explica el «cómo» en inglés técnico.",
        },
        {
          pattern: "Good catch! I agree — I'll update [part].",
          exampleEn: "Good catch! I agree — I'll add a null check here.",
          translationEs:
            "¡Buena observación! Estoy de acuerdo — voy a agregar un chequeo de null acá.",
          pronunciationTip: "«I'll» (/ail/) = decisión rápida que tomás en el momento.",
        },
        {
          pattern: "I chose this approach because [reason].",
          exampleEn: "I chose this approach because it keeps the diff small.",
          translationEs: "Elegí este enfoque porque mantiene el diff chico.",
          pronunciationTip: "«chose» (/tʃoʊz/) es el pasado de «choose».",
        },
      ],
      hispanicTrap: {
        wrongEn: "I am agree with your suggestion.",
        whyWrongEs:
          "Traducción literal de «estoy de acuerdo». En inglés «agree» es el verbo «acordar/coincidir», por eso va directo: «I agree with your suggestion» (y en negativo: «I don't agree»).",
        whyWrongEn:
          "Literal translation of Spanish 'estoy de acuerdo'. 'Agree' is a main verb: say 'I agree' / 'I don't agree'.",
        naturalEn: "I agree with your suggestion.",
        patternKey: "grammar_i_agree_no_be",
      },
    },
    inputDialogue: {
      contextLabel: "GitHub Pull Request Review Thread",
      lines: [
        {
          speaker: "Reviewer",
          textEn: "What happens here if the webhook payload is empty?",
          translationEs: "¿Qué pasa acá si el payload del webhook viene vacío?",
          highlightedChunk: "What happens here if",
        },
        {
          speaker: "Author",
          textEn: "Good catch! I agree — it would throw an unhandled error.",
          translationEs:
            "¡Buena observación! Estoy de acuerdo — tiraría un error no manejado.",
          highlightedChunk: "Good catch! I agree",
        },
        {
          speaker: "Author",
          textEn: "I'll add Zod validation now and push a new commit.",
          translationEs: "Voy a agregar validación con Zod ahora y subir un nuevo commit.",
          highlightedChunk: "I'll add ... and push",
        },
      ],
    },
    drills: [
      {
        id: "a2-u4-d1",
        type: "trap_choice",
        promptEs:
          "Un revisor encuentra un bug real en tu código y querés darle la razón. ¿Qué respondés?",
        promptEn:
          "A reviewer spots a valid edge case in your PR. How do you acknowledge it?",
        options: [
          "Good catch! I am agree with you, I fix now.",
          "Good catch! I agree — I'll add a check for that edge case.",
          "You have reason, I am updating the file.",
        ],
        correctIndex: 1,
        explanationEs:
          "«I agree» (sin «am») + «I'll add...» (promesa inmediata). Nota: «tener razón» en inglés es «You're right», nunca «You have reason».",
        explanationEn:
          "'I agree' (no 'am') + 'I'll add...' is idiomatic; also avoid literal 'you have reason' (say 'you're right').",
      },
      {
        id: "a2-u4-d2",
        type: "token_assembly",
        instructionEs:
          "Armá el resumen de PR: «Este PR evita envíos duplicados deshabilitando el botón.»",
        instructionEn:
          "Assemble: 'This PR prevents duplicate submissions by disabling the button.'",
        availableTokens: [
          "This",
          "PR",
          "prevents",
          "duplicate",
          "submissions",
          "by",
          "for",
          "disabling",
          "the",
          "button.",
        ],
        expectedTokens: [
          "This",
          "PR",
          "prevents",
          "duplicate",
          "submissions",
          "by",
          "disabling",
          "the",
          "button.",
        ],
        explanationEs:
          "Fórmula de oro para PRs: «This PR [verbo] [resultado] by [verbo-ing]...».",
        explanationEn:
          "High-signal PR formula: 'This PR [verb-s] [outcome] by [verb-ing]...'.",
      },
      {
        id: "a2-u4-d3",
        type: "guided_fill",
        instructionEs:
          "Completá para decir «Estoy totalmente de acuerdo con tu punto»:",
        instructionEn: "Fill the verb for 'I completely ___ with your point':",
        sentenceBefore: "Thanks for flagging that — I completely",
        sentenceAfter: "with your point.",
        acceptedAnswers: ["agree"],
        hintPlaceholder: "agree",
        explanationEs: "Directo «I completely agree» (sin verbo to be).",
        explanationEn: "Direct verb: 'I completely agree'.",
      },
    ],
    outputBridge: {
      readyPromptEs:
        "Poné a prueba «I chose this approach because...» y «Good catch! I agree...» defendiendo un PR en vivo.",
      readyPromptEn:
        "Test your PR defense phrasing with a Principal Engineer reviewer.",
      targetHref: "/simulator?scenario=pr_code_defense",
      targetLabel: "Practice PR Code Defense →",
    },
  },
  {
    slug: "a2-u5-plans-and-estimates",
    unitNumber: 5,
    cefrBand: "A2",
    estimatedMinutes: 5,
    title: "Next Steps, Realistic Estimates & Deadlines",
    goalEs:
      "Dar estimaciones de tiempo realistas, avisar un retraso a tiempo y evitar falsos amigos peligrosos.",
    goalEn:
      "Communicate next steps, realistic ETAs, and early delay heads-ups without false friends.",
    teach: {
      coreRuleEs:
        "Para planes ya decididos usá «Next, I'm going to...». Para estimar sin prometer de más usá «It should be ready by [día/hora]» («by» = a más tardar en ese momento). Y si algo se atrasa, avisá con «Quick heads-up: ...».",
      coreRuleEn:
        "Use 'I'm going to...' for planned next steps, 'by [time]' for upper-bound ETAs, and 'Quick heads-up:' to flag timeline shifts early.",
      formulaBlocks: [
        {
          pattern: "Next, I'm going to [action].",
          exampleEn: "Next, I'm going to run the end-to-end tests.",
          translationEs: "A continuación voy a correr los tests end-to-end.",
          pronunciationTip: "«going to» en conversación suena suave, pero en escrito siempre escribilo completo.",
        },
        {
          pattern: "It should be ready for review by [time].",
          exampleEn: "It should be ready for review by tomorrow morning.",
          translationEs: "Debería estar listo para revisión para mañana a la mañana.",
          pronunciationTip: "«by Friday» = antes o el viernes; «until Friday» = acción continua hasta el viernes.",
        },
        {
          pattern: "Quick heads-up: [task] will take [extra time] because [reason].",
          exampleEn:
            "Quick heads-up: the migration will take one extra day because we found legacy nulls.",
          translationEs:
            "Aviso rápido: la migración va a llevar un día más porque encontramos nulls viejos.",
          pronunciationTip: "«Quick heads-up» transmite proactividad y madurez senior.",
        },
      ],
      hispanicTrap: {
        wrongEn: "I compromise to finish the feature until Friday.",
        whyWrongEs:
          "Doble error: «compromise» en inglés significa «vulnerar seguridad» o «ceder a medias» (NUNCA «comprometerse», que es «commit to»). Y para fechas límite se usa «by Friday», no «until Friday».",
        whyWrongEn:
          "'Compromise' means exposing security or settling a dispute (use 'commit to'), and deadlines take 'by Friday', not 'until Friday'.",
        naturalEn: "I commit to having the feature ready by Friday.",
        patternKey: "false_friend_compromise_commit",
      },
    },
    inputDialogue: {
      contextLabel: "Sprint Check-in with Product Manager",
      lines: [
        {
          speaker: "PM",
          textEn: "Do you think the CSV export will make tomorrow's release?",
          translationEs: "¿Creés que la exportación CSV llega al release de mañana?",
          highlightedChunk: "make tomorrow's release",
        },
        {
          speaker: "Developer",
          textEn: "Quick heads-up: large files need streaming so memory doesn't spike.",
          translationEs:
            "Aviso rápido: los archivos grandes necesitan streaming para que no explote la memoria.",
          highlightedChunk: "Quick heads-up:",
        },
        {
          speaker: "Developer",
          textEn: "It should be ready for QA by Thursday afternoon.",
          translationEs: "Debería estar listo para QA para el jueves a la tarde.",
          highlightedChunk: "ready for QA by Thursday",
        },
      ],
    },
    drills: [
      {
        id: "a2-u5-d1",
        type: "trap_choice",
        promptEs:
          "Querés confirmar que vas a tener el PR listo a más tardar mañana al mediodía. ¿Cuál elegís?",
        promptEn:
          "How do you give a reliable ETA for tomorrow noon?",
        options: [
          "I compromise to finish the PR until tomorrow noon.",
          "The PR should be ready for review by tomorrow noon.",
          "I pretend to finish the PR for tomorrow noon.",
        ],
        correctIndex: 1,
        explanationEs:
          "«by tomorrow noon» marca fecha límite exacta (y ojo: «pretend» es «fingir», otro falso amigo clásico de «pretender»).",
        explanationEn:
          "'by tomorrow noon' sets a clear deadline ('compromise' and 'pretend' are both false friends).",
      },
      {
        id: "a2-u5-d2",
        type: "guided_fill",
        instructionEs:
          "Completá la preposición correcta de fecha límite («para el viernes a la tarde»):",
        instructionEn: "Fill the deadline preposition ('___ Friday afternoon'):",
        sentenceBefore: "The hotfix should be live in production",
        sentenceAfter: "Friday afternoon.",
        acceptedAnswers: ["by"],
        hintPlaceholder: "by",
        explanationEs:
          "Deadlines y entregas puntuales siempre llevan «by» («by Friday», «by EOD»).",
        explanationEn: "Deadlines always use 'by' ('by Friday', 'by EOD').",
      },
      {
        id: "a2-u5-d3",
        type: "token_assembly",
        instructionEs:
          "Armá el aviso proactivo: «Aviso rápido: esta tarea va a llevar un día extra.»",
        instructionEn:
          "Assemble: 'Quick heads-up: this task will take one extra day.'",
        availableTokens: [
          "Quick",
          "heads-up:",
          "this",
          "task",
          "will",
          "take",
          "carry",
          "one",
          "extra",
          "day.",
        ],
        expectedTokens: [
          "Quick",
          "heads-up:",
          "this",
          "task",
          "will",
          "take",
          "one",
          "extra",
          "day.",
        ],
        explanationEs:
          "En inglés el tiempo «toma» («will take one extra day», nunca «will carry»).",
        explanationEn:
          "Duration in English always uses 'take' ('will take one extra day').",
      },
    ],
    outputBridge: {
      readyPromptEs:
        "Practicá decir tu estimación y próximos pasos en voz alta en un ejercicio de 60 segundos.",
      readyPromptEn:
        "Speak a 60-second status & ETA update aloud in the Speaking Lab.",
      targetHref: "/speaking",
      targetLabel: "Practice Oral Update in Speaking Lab →",
    },
  },
  {
    slug: "b1-u6-present-perfect-status",
    unitNumber: 6,
    cefrBand: "B1",
    estimatedMinutes: 6,
    title: "Present Perfect vs. Past Simple for Engineering Impact",
    goalEs:
      "Dominar cuándo usar «I've deployed» (impacto actual) vs. «I deployed» (momento cerrado) como un nativo.",
    goalEn:
      "Master when global engineers use 'I've just pushed' vs. 'I pushed two hours ago'.",
    teach: {
      coreRuleEs:
        "Regla simple de ingeniería: si nombrás CUÁNDO pasó («yesterday», «two hours ago», «in the last sprint»), el tiempo está cerrado → usá Past Simple («I pushed the fix two hours ago»). Si NO ponés reloj y lo que importa es el estado ACTUAL («ya está arriba / recién lo subí»), usá Present Perfect («I've just pushed the fix» / «We haven't merged it yet»).",
      coreRuleEn:
        "Closed timestamp ('yesterday', 'at 9 AM') -> Past Simple ('I deployed'). Present impact with no closed timestamp ('just', 'already', 'yet') -> Present Perfect ('I've just deployed').",
      formulaBlocks: [
        {
          pattern: "I've just / already [past participle] [artifact].",
          exampleEn: "I've just pushed a fix for the flaky CI test.",
          translationEs: "Recién subí un fix para el test inestable de CI.",
          pronunciationTip: "Contraé siempre «I have» → «I've» (/aiv/) para sonar fluido.",
        },
        {
          pattern: "We haven't [past participle] [target] yet.",
          exampleEn: "We haven't enabled the feature flag in production yet.",
          translationEs: "Todavía no habilitamos el feature flag en producción.",
          pronunciationTip: "«yet» va al final de la oración negativa o pregunta.",
        },
        {
          pattern: "I [past simple] [target] [closed time] ago.",
          exampleEn: "I enabled the flag on staging twenty minutes ago.",
          translationEs: "Habilité el flag en staging hace veinte minutos.",
          pronunciationTip: "Apenas aparece «ago» o «yesterday», prohibido usar «have».",
        },
      ],
      hispanicTrap: {
        wrongEn: "I have deployed the hotfix yesterday afternoon.",
        whyWrongEs:
          "Mezclar «I have deployed» con «yesterday» choca al oído en inglés: «yesterday» es una caja cerrada en el pasado y exige «I deployed».",
        whyWrongEn:
          "Combining Present Perfect ('have deployed') with a finished past marker ('yesterday') is ungrammatical in English.",
        naturalEn: "I deployed the hotfix yesterday afternoon.",
        patternKey: "tense_present_perfect_with_yesterday",
      },
    },
    inputDialogue: {
      contextLabel: "Release Coordination Channel",
      lines: [
        {
          speaker: "Release Lead",
          textEn: "Have we rolled out the billing migration yet?",
          translationEs: "¿Ya desplegamos la migración de facturación?",
          highlightedChunk: "Have we rolled out ... yet?",
        },
        {
          speaker: "Backend Dev",
          textEn: "I ran it on staging an hour ago, and metrics look clean.",
          translationEs: "La corrí en staging hace una hora y las métricas se ven limpias.",
          highlightedChunk: "I ran it ... an hour ago",
        },
        {
          speaker: "Backend Dev",
          textEn: "I've just opened the production rollout PR for approval.",
          translationEs: "Recién abrí el PR de despliegue a producción para aprobación.",
          highlightedChunk: "I've just opened",
        },
      ],
    },
    drills: [
      {
        id: "b1-u6-d1",
        type: "trap_choice",
        promptEs:
          "¿Cuál de estas tres actualizaciones de estado es 100% gramatical y natural?",
        promptEn:
          "Which status update follows natural English tense rules?",
        options: [
          "I've merged the security patch two hours ago.",
          "I merged the security patch two hours ago, and CI has just passed.",
          "Did you merged the security patch yet?",
        ],
        correctIndex: 1,
        explanationEs:
          "«two hours ago» lleva Past Simple («I merged»), mientras que el resultado recién ocurrido lleva Present Perfect («CI has just passed»).",
        explanationEn:
          "'two hours ago' pairs with Past Simple ('I merged'), while immediate present relevance uses 'CI has just passed'.",
      },
      {
        id: "b1-u6-d2",
        type: "guided_fill",
        instructionEs:
          "Completá en Present Perfect («Recién subí» → contracción + participio de push):",
        instructionEn: "Complete with 've just pushed' / 'have just pushed':",
        sentenceBefore: "I",
        sentenceAfter: "a new commit addressing your review comments.",
        acceptedAnswers: [
          "have just pushed",
          "'ve just pushed",
          "just pushed",
        ],
        hintPlaceholder: "have just pushed",
        explanationEs:
          "«I have just pushed» (o «I've just pushed»; en inglés de EE. UU. también se escucha «I just pushed»).",
        explanationEn:
          "'I've just pushed' (or US informal 'I just pushed') signals fresh state.",
      },
      {
        id: "b1-u6-d3",
        type: "token_assembly",
        instructionEs:
          "Armá: «Todavía no probamos el webhook con tráfico real.»",
        instructionEn:
          "Assemble: 'We haven't tested the webhook under real traffic yet.'",
        availableTokens: [
          "We",
          "haven't",
          "tested",
          "test",
          "the",
          "webhook",
          "under",
          "real",
          "traffic",
          "yet.",
        ],
        expectedTokens: [
          "We",
          "haven't",
          "tested",
          "the",
          "webhook",
          "under",
          "real",
          "traffic",
          "yet.",
        ],
        explanationEs:
          "«haven't + participio (tested) ... yet» comunica con precisión qué falta validar antes de salir a prod.",
        explanationEn:
          "'haven't + past participle ... yet' clearly frames pending validation steps.",
      },
    ],
    outputBridge: {
      readyPromptEs:
        "Usá esta distinción entre pasado cerrado y estado actual en tu próximo resumen asíncrono de PR.",
      readyPromptEn:
        "Apply crisp Past Simple vs. Present Perfect framing in Async Lab.",
      targetHref: "/async-lab",
      targetLabel: "Write a Release Update in Async Lab →",
    },
  },
  {
    slug: "b1-u7-incident-triage",
    unitNumber: 7,
    cefrBand: "B1",
    estimatedMinutes: 6,
    title: "Production Incident Triage, Hypotheses & Prepositions",
    goalEs:
      "Formular hipótesis sin adivinar a ciegas, proponer mitigación primero y dominar colaciones técnicas.",
    goalEn:
      "Frame incident hypotheses calmly, prioritize user-impact mitigation, and nail technical prepositions.",
    teach: {
      coreRuleEs:
        "En un incidente real nunca afirmás al 100% sin pruebas ni tirás culpas: usás lenguaje de hipótesis basada en evidencia («Based on the logs, it looks like...») + mitigación inmediata («Let's roll back first to stop the bleeding, then dig into the root cause»).",
      coreRuleEn:
        "During incidents, separate evidence-backed hypotheses ('Based on p95 logs, it looks like...') from immediate mitigation ('Let's roll back first to stop user impact').",
      formulaBlocks: [
        {
          pattern: "Based on [evidence], it looks like [hypothesis].",
          exampleEn:
            "Based on the pool metrics, it looks like connections aren't being released.",
          translationEs:
            "Según las métricas del pool, parece que las conexiones no se están liberando.",
          pronunciationTip: "Evita sonar dogmático si luego la causa raíz era otra.",
        },
        {
          pattern: "Let's [mitigate] first to restore service, then investigate [root cause].",
          exampleEn:
            "Let's roll back v2.9.1 first to restore checkout, then inspect the slow query.",
          translationEs:
            "Hagamos rollback de v2.9.1 primero para restaurar el checkout y después revisemos la query lenta.",
          pronunciationTip: "Prioridad SRE: restaurar servicio antes de depurar.",
        },
        {
          pattern: "[Service A] depends on [Service B].",
          exampleEn: "Checkout latency depends on the external fraud API.",
          translationEs: "La latencia del checkout depende de la API externa de fraude.",
          pronunciationTip: "SIEMPRE «depends ON» (jamás «depends of»).",
        },
      ],
      hispanicTrap: {
        wrongEn: "The timeout error depends of the database load.",
        whyWrongEs:
          "Calco directo del español «depende de». En inglés «depend» SIEMPRE va con «on»: «depends on the database load».",
        whyWrongEn:
          "Direct calque from Spanish 'depende de'. In English, 'depend' always pairs with 'on'.",
        naturalEn: "The timeout error depends on the database load.",
        patternKey: "preposition_depend_on",
      },
    },
    inputDialogue: {
      contextLabel: "Live #incident-checkout Triage Huddle",
      lines: [
        {
          speaker: "Incident Lead",
          textEn: "Checkout 502s spiked right after v2.9.1. What's our first move?",
          translationEs:
            "Los 502 en checkout subieron justo después de v2.9.1. ¿Cuál es nuestro primer paso?",
          highlightedChunk: "What's our first move?",
        },
        {
          speaker: "Engineer",
          textEn: "Based on the logs, the DB pool is saturated at 50 out of 50 connections.",
          translationEs:
            "Según los logs, el pool de base de datos está saturado en 50 de 50 conexiones.",
          highlightedChunk: "Based on the logs",
        },
        {
          speaker: "Engineer",
          textEn: "Let's roll back v2.9.1 first to stop user impact, then profile the query.",
          translationEs:
            "Hagamos rollback de v2.9.1 primero para frenar el impacto en usuarios y después perfilemos la query.",
          highlightedChunk: "Let's roll back ... first to stop user impact",
        },
      ],
    },
    drills: [
      {
        id: "b1-u7-d1",
        type: "guided_fill",
        instructionEs:
          "Completá con el verbo + preposición correcta para «Este servicio depende de Redis»:",
        instructionEn: "Fill the verb + preposition ('This service ___ ___ Redis'):",
        sentenceBefore: "Our session middleware",
        sentenceAfter: "Redis availability.",
        acceptedAnswers: ["depends on", "relies on"],
        hintPlaceholder: "depends on",
        explanationEs:
          "«depends on» o «relies on» (ambos usan «on», nunca «of»).",
        explanationEn: "Both 'depends on' and 'relies on' require 'on'.",
      },
      {
        id: "b1-u7-d2",
        type: "trap_choice",
        promptEs:
          "Hay caída parcial en producción tras un deploy. ¿Qué respuesta demuestra criterio técnico internacional?",
        promptEn:
          "Checkout errors spike right after a release. Which response sounds like an experienced remote engineer?",
        options: [
          "Is fault of the new deploy, we need debug the code now in prod.",
          "Based on the 502 spike post-release, let's roll back first to restore checkout and then inspect the query plan.",
          "The error depends of the database, wait I check.",
        ],
        correctIndex: 1,
        explanationEs:
          "Combina evidencia («Based on...»), acción de mitigación sin culpas («let's roll back first») y paso siguiente claro.",
        explanationEn:
          "Combines blameless evidence framing with mitigation-first triage.",
      },
      {
        id: "b1-u7-d3",
        type: "token_assembly",
        instructionEs:
          "Ordená la hipótesis: «Según los logs, parece un agotamiento del pool de conexiones.»",
        instructionEn:
          "Assemble: 'Based on the logs, it looks like connection pool exhaustion.'",
        availableTokens: [
          "Based",
          "on",
          "in",
          "the",
          "logs,",
          "it",
          "looks",
          "like",
          "connection",
          "pool",
          "exhaustion.",
        ],
        expectedTokens: [
          "Based",
          "on",
          "the",
          "logs,",
          "it",
          "looks",
          "like",
          "connection",
          "pool",
          "exhaustion.",
        ],
        explanationEs:
          "«Based ON» + «it looks like [sustantivo / cláusula]».",
        explanationEn:
          "'Based ON' + 'it looks like...' is the standard diagnostic opener.",
      },
    ],
    outputBridge: {
      readyPromptEs:
        "Entrá directo al escenario de incidente 502 y resolvelo con tu compañero senior.",
      readyPromptEn:
        "Jump straight into the live 502 Incident Triage simulation.",
      targetHref: "/simulator?scenario=pair_bug_triage",
      targetLabel: "Launch 502 Bug Triage Simulation →",
    },
  },
  {
    slug: "b2-u8-diplomatic-disagreement",
    unitNumber: 8,
    cefrBand: "B2",
    estimatedMinutes: 6,
    title: "Diplomatic Pushback, Hedging & Trade-offs in RFCs/PRs",
    goalEs:
      "Desacordar con arquitectos o PMs con firmeza técnica y tacto ejecutivo sin sonar agresivo ni pasivo.",
    goalEn:
      "Push back on risky scope or architecture proposals with senior diplomatic precision.",
    teach: {
      coreRuleEs:
        "En español un «No, eso va a escalar mal, hay que usar una cola» suena directo y normal; traducido literal al inglés suena combativo. La estructura senior global valida primero la intención, introduce el riesgo como *trade-off* compartido y cierra con una propuesta accionable.",
      coreRuleEn:
        "Direct blunt rejections create friction in async cultures. Senior engineers use a 3-part frame: Acknowledge intent -> Surface the concrete trade-off -> Propose a low-risk alternative.",
      formulaBlocks: [
        {
          pattern: "I see where you're coming from — one trade-off to keep in mind is [risk].",
          exampleEn:
            "I see where you're coming from — one trade-off to keep in mind is N+1 query load at peak traffic.",
          translationEs:
            "Entiendo a dónde apuntás — un trade-off a tener en cuenta es la carga de queries N+1 en hora pico.",
          pronunciationTip: "Valida a la persona mientras cuestiona el diseño técnico.",
        },
        {
          pattern: "Would it make sense to [pragmatic option] so we don't block [goal]?",
          exampleEn:
            "Would it make sense to batch these reads now so we don't risk connection timeouts?",
          translationEs:
            "¿Tendría sentido agrupar estas lecturas ahora para no arriesgar timeouts de conexión?",
          pronunciationTip: "«Would it make sense to...» invita a alinear en vez de imponer.",
        },
        {
          pattern: "To keep scope manageable for this sprint, I'd suggest [split].",
          exampleEn:
            "To keep scope manageable for this sprint, I'd suggest shipping the core API first and tracking retries in a follow-up.",
          translationEs:
            "Para mantener el alcance manejable en este sprint, sugeriría sacar la API base primero y seguir los reintentos en un ticket aparte.",
          pronunciationTip: "Ideal para negociar alcance con Product Managers.",
        },
      ],
      hispanicTrap: {
        wrongEn: "No, doing synchronous emails here is bad, you must use a queue.",
        whyWrongEs:
          "Usar «is bad» + «you must» en un PR suena a orden personal. En equipos globales se evalúa el sistema («sending emails synchronously risks blocking the webhook response»), nunca a la persona.",
        whyWrongEn:
          "'You must' and 'is bad' sound accusatory in written reviews; critique system behavior and frame alternatives collaboratively.",
        naturalEn:
          "Sending emails synchronously here could block webhook responses if SMTP slows down — would it make sense to enqueue them instead?",
        patternKey: "pragmatics_blunt_imperative_in_pr",
      },
    },
    inputDialogue: {
      contextLabel: "Architecture Review on Webhook Handler PR",
      lines: [
        {
          speaker: "Staff Reviewer",
          textEn: "Should we add full dead-letter replay before merging this PR?",
          translationEs:
            "¿Deberíamos agregar reintento completo con dead-letter queue antes de mergear este PR?",
          highlightedChunk: "before merging this PR",
        },
        {
          speaker: "Author",
          textEn: "I see where you're coming from on durability under downstream outages.",
          translationEs:
            "Entiendo tu punto respecto a la durabilidad ante caídas aguas abajo.",
          highlightedChunk: "I see where you're coming from",
        },
        {
          speaker: "Author",
          textEn: "To keep this hotfix low-risk today, would it make sense to add idempotency keys now and ship DLQ replay next sprint?",
          translationEs:
            "Para mantener este hotfix de bajo riesgo hoy, ¿tendría sentido sumar claves de idempotencia ahora y sacar el replay de DLQ el próximo sprint?",
          highlightedChunk: "would it make sense to",
        },
      ],
    },
    drills: [
      {
        id: "b2-u8-d1",
        type: "trap_choice",
        promptEs:
          "Un PM pide sumar permisos complejos a 2 días del release. ¿Cómo negociás el alcance como Senior?",
        promptEn:
          "A PM asks to add granular RBAC two days before launch. Which reply negotiates scope diplomatically?",
        options: [
          "Impossible, we don't have time and that breaks the release.",
          "To keep Friday's release low-risk, I'd suggest shipping admin-only access first and following up with granular roles next sprint.",
          "I try to compromise to code it fast until Friday.",
        ],
        correctIndex: 1,
        explanationEs:
          "Protege la fecha de salida del PM («To keep Friday's release low-risk») mientras separa el MVP del alcance extra.",
        explanationEn:
          "Aligns with the PM's release goal while cleanly phasing risky scope.",
      },
      {
        id: "b2-u8-d2",
        type: "token_assembly",
        instructionEs:
          "Armá la pregunta diplomática de diseño: «¿Tendría sentido agrupar estas queries antes de mergear?»",
        instructionEn:
          "Assemble: 'Would it make sense to batch these queries before merging?'",
        availableTokens: [
          "Would",
          "it",
          "make",
          "have",
          "sense",
          "to",
          "batch",
          "these",
          "queries",
          "before",
          "merging?",
        ],
        expectedTokens: [
          "Would",
          "it",
          "make",
          "sense",
          "to",
          "batch",
          "these",
          "queries",
          "before",
          "merging?",
        ],
        explanationEs:
          "En inglés algo «MAKES sense» (nunca «has sense», calco de «tiene sentido»).",
        explanationEn:
          "English collocation is always 'make sense' (never 'have sense').",
      },
      {
        id: "b2-u8-d3",
        type: "guided_fill",
        instructionEs:
          "Completá la frase para validar la postura del otro («I see where you're ___ ___»):",
        instructionEn:
          "Complete the diplomatic acknowledgment ('I see where you're ___ ___'):",
        sentenceBefore: "I see where you're",
        sentenceAfter: "— one latency trade-off to watch out for is cold starts.",
        acceptedAnswers: ["coming from"],
        hintPlaceholder: "coming from",
        explanationEs:
          "«I see where you're coming from» = entiendo tu perspectiva y el problema que buscás resolver.",
        explanationEn:
          "'I see where you're coming from' acknowledges the reviewer's underlying concern.",
      },
    ],
    outputBridge: {
      readyPromptEs:
        "Aplicá este marco de negociación técnica en una defensa real de PR o entrevista STAR.",
      readyPromptEn:
        "Deploy diplomatic trade-off framing in PR Code Defense.",
      targetHref: "/simulator?scenario=pr_code_defense",
      targetLabel: "Defend Trade-offs in Simulator →",
    },
  },
];

function normalizeAnswerText(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[.,!?;:]+$/g, "")
    .replace(/\s+/g, " ");
}

export function evaluateFoundationDrill(
  drill: FoundationDrill,
  attempt: {
    assembledTokens?: readonly string[];
    selectedOptionIndex?: number | null;
    filledText?: string;
  }
): { passed: boolean; expectedDisplay: string } {
  switch (drill.type) {
    case "token_assembly": {
      const userJoined = (attempt.assembledTokens ?? []).join(" ").trim();
      const targetJoined = drill.expectedTokens.join(" ").trim();
      return {
        passed:
          normalizeAnswerText(userJoined) === normalizeAnswerText(targetJoined),
        expectedDisplay: targetJoined,
      };
    }
    case "trap_choice": {
      return {
        passed: attempt.selectedOptionIndex === drill.correctIndex,
        expectedDisplay: drill.options[drill.correctIndex] ?? "",
      };
    }
    case "guided_fill": {
      const userClean = normalizeAnswerText(attempt.filledText ?? "");
      const passed = drill.acceptedAnswers.some(
        (ans) => normalizeAnswerText(ans) === userClean
      );
      return {
        passed,
        expectedDisplay: drill.acceptedAnswers[0] ?? "",
      };
    }
  }
}

export function getRecommendedNextUnit(
  completedSlugs: ReadonlySet<string>,
  userCefrLevel: CefrLevel
): FoundationUnit | null {
  const userIdx = CEFR_LEVELS.indexOf(userCefrLevel);

  // For A1/A2 learners, always build sequentially from Unit 1 upward so there are zero knowledge gaps
  if (userIdx <= 1) {
    const firstUnfinished = FOUNDATION_UNITS.find(
      (u) => !completedSlugs.has(u.slug)
    );
    return firstUnfinished ?? null;
  }

  // For B1+ learners, prioritize uncompleted units at or near their band first, then any earlier unfinished unit
  const atOrAboveBand = FOUNDATION_UNITS.find(
    (u) =>
      CEFR_LEVELS.indexOf(u.cefrBand) >= Math.min(userIdx, 3) &&
      !completedSlugs.has(u.slug)
  );
  if (atOrAboveBand) return atOrAboveBand;

  return FOUNDATION_UNITS.find((u) => !completedSlugs.has(u.slug)) ?? null;
}
