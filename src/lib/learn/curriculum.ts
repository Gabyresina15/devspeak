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
    slug: "a1-u4-asking-questions",
    unitNumber: 4,
    cefrBand: "A1",
    estimatedMinutes: 5,
    title: "Asking Clear Technical Questions (Do / Did / Can / Could)",
    goalEs:
      "Formar preguntas correctas en inglés desde cero sin olvidarte el auxiliar adelante del sujeto.",
    goalEn:
      "Ask crisp present, past, and polite technical questions using Do, Did, Can, and Could.",
    teach: {
      coreRuleEs:
        "En español hacés una pregunta solo cambiando la entonación («¿Probaste el endpoint?»). En inglés necesitás una «llave» adelante del sujeto: «Do» para presente («Do we need a migration?»), «Did» para pasado («Did you test it?» — ¡ojo, el verbo vuelve a base sin -ed!), y «Could» para pedir algo amablemente.",
      coreRuleEn:
        "English questions require an auxiliary before the subject: 'Do/Does' (present), 'Did + base verb' (past — never add -ed after 'Did'), and 'Can/Could' for capability or polite asks.",
      formulaBlocks: [
        {
          pattern: "Do we need [item] / Does this [verb]?",
          exampleEn: "Do we need a database index on this column?",
          translationEs: "¿Necesitamos un índice de base de datos en esta columna?",
          pronunciationTip: "«Do we» se une rápido como /du-wi/.",
        },
        {
          pattern: "Did you [base verb] [artifact]?",
          exampleEn: "Did you test the webhook on staging?",
          translationEs: "¿Probaste el webhook en staging?",
          pronunciationTip: "Después de «Did», el verbo SIEMPRE va sin -ed («Did you test», nunca «Did you tested»).",
        },
        {
          pattern: "Can we [action] / Could you [action]?",
          exampleEn: "Could you share the error log in Slack?",
          translationEs: "¿Podrías compartir el log del error en Slack?",
          pronunciationTip: "«Could you» (/kʊd-ju/) suena colaborativo y natural.",
        },
      ],
      hispanicTrap: {
        wrongEn: "Did you tested the login API yesterday?",
        whyWrongEs:
          "Doble marca de pasado: «Did» YA lleva el pasado. Agregarle «-ed» a «tested» es redundante y choca al oído nativo.",
        whyWrongEn:
          "'Did' already carries the past tense; the main verb must stay in its base infinitive form ('test').",
        naturalEn: "Did you test the login API yesterday?",
        patternKey: "grammar_did_plus_base_verb",
      },
    },
    inputDialogue: {
      contextLabel: "Quick Slack Check Before Merging",
      lines: [
        {
          speaker: "Tech Lead",
          textEn: "Did you run the migration on staging?",
          translationEs: "¿Corriste la migración en staging?",
          highlightedChunk: "Did you run",
        },
        {
          speaker: "Developer",
          textEn: "Yes! Do we need to update any environment variables in Vercel?",
          translationEs: "¡Sí! ¿Necesitamos actualizar alguna variable de entorno en Vercel?",
          highlightedChunk: "Do we need to",
        },
        {
          speaker: "Tech Lead",
          textEn: "Nope, all set. Could you monitor the logs for ten minutes after deploy?",
          translationEs: "No, todo listo. ¿Podrías monitorear los logs 10 minutos después del deploy?",
          highlightedChunk: "Could you monitor",
        },
      ],
    },
    drills: [
      {
        id: "a1-u4-d1",
        type: "token_assembly",
        instructionEs:
          "Ordená la pregunta en pasado: «¿Revisaste los logs de error?» (Sobra 1 verbo con -ed).",
        instructionEn:
          "Assemble: 'Did you check the error logs?' (1 distractor included).",
        availableTokens: [
          "Did",
          "you",
          "check",
          "checked",
          "the",
          "error",
          "logs?",
        ],
        expectedTokens: ["Did", "you", "check", "the", "error", "logs?"],
        explanationEs:
          "«Did» lleva el pasado y el verbo principal queda limpio («check»).",
        explanationEn: "'Did' carries past tense, so the main verb stays 'check'.",
      },
      {
        id: "a1-u4-d2",
        type: "trap_choice",
        promptEs:
          "Querés preguntar en la Daily: «¿Necesitamos crear un ticket nuevo?» ¿Cuál es correcta?",
        promptEn:
          "How do you ask if the team needs to create a new ticket?",
        options: [
          "We need create a new ticket?",
          "Do we need to create a new ticket?",
          "Does we need to create a new ticket?",
        ],
        correctIndex: 1,
        explanationEs:
          "Con «we» el auxiliar presente es «Do» + «need to + verbo».",
        explanationEn: "Plural subject 'we' pairs with 'Do' + 'need to create'.",
      },
      {
        id: "a1-u4-d3",
        type: "guided_fill",
        instructionEs:
          "Completá las 2 palabras iniciales para preguntar en pasado («¿Probaste...?»):",
        instructionEn: "Fill the 2 opening words ('___ ___ test the fix?'):",
        sentenceBefore: "",
        sentenceAfter: "test the fix on mobile?",
        acceptedAnswers: ["did you"],
        hintPlaceholder: "Did you",
        explanationEs: "Pasado simple en pregunta: «Did you + verbo base».",
        explanationEn: "Past Simple question opener: 'Did you + base verb'.",
      },
    ],
    outputBridge: {
      readyPromptEs:
        "Usá «Did you...?» y «Do we need to...?» para aclarar requisitos en una entrevista o triage.",
      readyPromptEn:
        "Practice clarifying requirements with crisp questions in the Simulator.",
      targetHref: "/simulator?scenario=interview_system_design",
      targetLabel: "Practice Asking Clarifying Questions →",
    },
  },
  {
    slug: "a1-u5-reading-code-aloud",
    unitNumber: 5,
    cefrBand: "A1",
    estimatedMinutes: 5,
    title: "Reading Code, Symbols & Pronunciation Traps Aloud",
    goalEs:
      "Pronunciar bien los términos y símbolos de programación que más se dicen mal en entrevistas y pair programming.",
    goalEn:
      "Pronounce everyday code symbols and notoriously mispronounced tech terms with confidence.",
    teach: {
      coreRuleEs:
        "Muchos devs saben escribir perfecto pero se traban leyendo código en voz alta porque el inglés técnico tiene pronunciaciones no obvias: «cache» suena /kæʃ/ (como cash), «queue» suena /kjuː/ (como la letra Q), «height» suena /haɪt/ (sin T fuerte extra) y «{}» son «curly braces».",
      coreRuleEn:
        "Clear pair programming relies on standard spoken names for symbols ({} curly braces, [] square brackets, => fat arrow) and core nouns like cache (/kæʃ/), queue (/kjuː/), and query (/ˈkwɪri/).",
      formulaBlocks: [
        {
          pattern: "cache (/kæʃ/) • queue (/kjuː/) • query (/ˈkwɪri/)",
          exampleEn: "We store the query result in the cache and push events to the queue.",
          translationEs: "Guardamos el resultado de la query en la caché y mandamos eventos a la cola.",
          pronunciationTip: "Escuchá el audio 2 veces y repetí las 3 palabras seguidas.",
        },
        {
          pattern: "{} curly braces • [] square brackets • () parentheses",
          exampleEn: "Pass the options object inside curly braces and the list in square brackets.",
          translationEs: "Pasá el objeto de opciones entre llaves y la lista entre corchetes.",
          pronunciationTip: "En entrevistas de live coding decir «curly braces» y «square brackets» te da seguridad al instante.",
        },
        {
          pattern: "width (/wɪdθ/) • height (/haɪt/) • async (/ˈeɪsɪŋk/)",
          exampleEn: "This async function checks the image width and height before upload.",
          translationEs: "Esta función async chequea el ancho y alto de la imagen antes de subirla.",
          pronunciationTip: "«height» rima con «light», nunca con «eight».",
        },
      ],
      hispanicTrap: {
        wrongEn: "Look at the 'caché' and the 'cuéue' inside the 'llaves'.",
        whyWrongEs:
          "Pronunciar «cache» como «caché» o «queue» leyendo las vocales en español hace que entrevistadores nativos no reconozcan la palabra en el primer intento.",
        whyWrongEn:
          "Spanish phonetic readings of 'cache' and 'queue' often cause misunderstandings in fast live-coding interviews.",
        naturalEn: "Look at the cache and the queue inside the curly braces.",
        patternKey: "pronunciation_cache_queue_braces",
      },
    },
    inputDialogue: {
      contextLabel: "Live Coding Interview — Thinking Out Loud",
      lines: [
        {
          speaker: "Candidate",
          textEn: "First, I will create an async function that checks the cache.",
          translationEs: "Primero voy a crear una función async que chequea la caché.",
          highlightedChunk: "an async function that checks the cache",
        },
        {
          speaker: "Candidate",
          textEn: "If the key is missing, we run the database query and push a job to the queue.",
          translationEs: "Si falta la clave, corremos la query en BD y mandamos un job a la cola.",
          highlightedChunk: "push a job to the queue",
        },
        {
          speaker: "Interviewer",
          textEn: "Nice and clear. Go ahead and type the return object in curly braces.",
          translationEs: "Bien claro. Seguí y escribí el objeto de retorno entre llaves.",
          highlightedChunk: "in curly braces",
        },
      ],
    },
    drills: [
      {
        id: "a1-u5-d1",
        type: "trap_choice",
        promptEs:
          "¿Cómo se nombran «{}» y «[]» en una entrevista de programación en inglés?",
        promptEn:
          "What are the standard spoken names for '{}' and '[]' in live coding?",
        options: [
          "Keys and hooks.",
          "Curly braces and square brackets.",
          "Round curves and box lines.",
        ],
        correctIndex: 1,
        explanationEs:
          "«{}» = curly braces (o braces), «[]» = square brackets (o brackets).",
        explanationEn: "'{}' = curly braces; '[]' = square brackets.",
      },
      {
        id: "a1-u5-d2",
        type: "token_assembly",
        instructionEs:
          "Armá la frase de live coding: «Si falta el valor en la caché, corremos la query.»",
        instructionEn:
          "Assemble: 'If the value is missing in the cache, we run the query.'",
        availableTokens: [
          "If",
          "the",
          "value",
          "is",
          "missing",
          "in",
          "the",
          "cache,",
          "we",
          "run",
          "make",
          "the",
          "query.",
        ],
        expectedTokens: [
          "If",
          "the",
          "value",
          "is",
          "missing",
          "in",
          "the",
          "cache,",
          "we",
          "run",
          "the",
          "query.",
        ],
        explanationEs:
          "En inglés las queries y tests se «corren» («run the query / run the tests», nunca «make the query»).",
        explanationEn: "Engineers 'run' queries and tests (never 'make' them).",
      },
      {
        id: "a1-u5-d3",
        type: "guided_fill",
        instructionEs:
          "Completá la palabra en inglés para «cola de mensajes» (se pronuncia /kjuː/):",
        instructionEn: "Spell the English term for message '___' (pronounced /kjuː/):",
        sentenceBefore: "We push background emails to a",
        sentenceAfter: "so the API stays fast.",
        acceptedAnswers: ["queue"],
        hintPlaceholder: "queue",
        explanationEs: "«queue» (q-u-e-u-e), pronunciado exactamente como la letra Q.",
        explanationEn: "'queue' — spelled q-u-e-u-e, pronounced like the letter 'Q'.",
      },
    ],
    outputBridge: {
      readyPromptEs:
        "Entrená el oído con el audio real de Pair Debugging en el nuevo Listening Lab.",
      readyPromptEn:
        "Test your ear on spoken code terms in the Listening Lab.",
      targetHref: "/listening",
      targetLabel: "Train Your Ear in Listening Lab →",
    },
  },
  {
    slug: "a2-u4-git-and-prs",
    unitNumber: 6,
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
    unitNumber: 7,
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
    slug: "a2-u6-reproducing-bugs",
    unitNumber: 8,
    cefrBand: "A2",
    estimatedMinutes: 5,
    title: "Reporting Bugs & Reproduction Steps Clearly",
    goalEs:
      "Explicar un bug de forma accionable en Linear, Jira o llamadas usando «When I..., X happens instead of Y».",
    goalEn:
      "Write and speak crisp bug reproduction steps separating actual vs. expected behavior.",
    teach: {
      coreRuleEs:
        "Un buen reporte de bug tiene siempre 3 piezas: la condición («When I click Save on Safari...»), lo que pasa hoy («the spinner stays stuck / it throws a 500»), y lo que debería pasar («instead of redirecting to the dashboard»). Ojo: «cargar una página» en inglés es «load», JAMÁS «charge».",
      coreRuleEn:
        "High-signal bug reports state the trigger ('When I...'), actual behavior ('the request times out'), and expected behavior ('instead of returning 200'). Always use 'load' for pages/data, never 'charge'.",
      formulaBlocks: [
        {
          pattern: "When I [action], [actual bug] instead of [expected].",
          exampleEn:
            "When I click Save twice, it creates two records instead of disabling the button.",
          translationEs:
            "Cuando hago clic en Guardar dos veces, crea dos registros en vez de deshabilitar el botón.",
          pronunciationTip: "«instead of» + verbo en «-ing».",
        },
        {
          pattern: "I can reproduce this consistently on [browser / env].",
          exampleEn: "I can reproduce this consistently on mobile Safari in staging.",
          translationEs: "Puedo reproducir esto de forma consistente en Safari móvil en staging.",
          pronunciationTip: "«consistently» comunica que no es un error aleatorio.",
        },
        {
          pattern: "The page fails to load / returns a 403 error.",
          exampleEn: "After token refresh, the dashboard fails to load and returns 403.",
          translationEs: "Después de refrescar el token, el dashboard falla al cargar y devuelve 403.",
          pronunciationTip: "«fails to load» suena mucho más técnico que «don't work».",
        },
      ],
      hispanicTrap: {
        wrongEn: "The dashboard doesn't charge when I press refresh.",
        whyWrongEs:
          "«Charge» significa cobrar dinero o cargar batería. Las páginas, imágenes y datos siempre hacen «load» («doesn't load» / «fails to load»).",
        whyWrongEn:
          "'Charge' refers to billing or battery power; UI pages and assets always 'load'.",
        naturalEn: "The dashboard fails to load when I refresh the page.",
        patternKey: "false_friend_charge_load",
      },
    },
    inputDialogue: {
      contextLabel: "Linear Bug Triage Huddle",
      lines: [
        {
          speaker: "Developer",
          textEn: "I can reproduce the issue consistently on mobile Safari.",
          translationEs: "Puedo reproducir el problema de forma consistente en Safari móvil.",
          highlightedChunk: "reproduce the issue consistently",
        },
        {
          speaker: "Developer",
          textEn: "When I submit the form, the page fails to load instead of showing a toast.",
          translationEs: "Cuando envío el formulario, la página falla al cargar en vez de mostrar un toast.",
          highlightedChunk: "fails to load instead of showing",
        },
        {
          speaker: "QA Lead",
          textEn: "Super helpful—can you attach the network trace to the ticket?",
          translationEs: "Súper útil—¿podés adjuntar la traza de red al ticket?",
          highlightedChunk: "attach the network trace",
        },
      ],
    },
    drills: [
      {
        id: "a2-u6-d1",
        type: "trap_choice",
        promptEs:
          "Querés escribir en un ticket de Jira que la tabla no carga cuando hay más de 100 filas. ¿Cuál elegís?",
        promptEn:
          "Which ticket description uses natural technical English?",
        options: [
          "The table doesn't charge when have 100 rows.",
          "The table fails to load when there are more than 100 rows.",
          "The table no loading with 100 rows.",
        ],
        correctIndex: 1,
        explanationEs:
          "«fails to load» + «when there are...» (en inglés «hay» siempre lleva «there is / there are», nunca «have»).",
        explanationEn:
          "'fails to load' + 'there are' (never 'charge' or Spanish 'have' for existence).",
      },
      {
        id: "a2-u6-d2",
        type: "token_assembly",
        instructionEs:
          "Armá el paso de reproducción: «Cuando toco Guardar, la app se congela en vez de cerrar el modal.»",
        instructionEn:
          "Assemble: 'When I tap Save, the app freezes instead of closing the modal.'",
        availableTokens: [
          "When",
          "I",
          "tap",
          "Save,",
          "the",
          "app",
          "freezes",
          "instead",
          "of",
          "closing",
          "close",
          "the",
          "modal.",
        ],
        expectedTokens: [
          "When",
          "I",
          "tap",
          "Save,",
          "the",
          "app",
          "freezes",
          "instead",
          "of",
          "closing",
          "the",
          "modal.",
        ],
        explanationEs:
          "«instead of» es una preposición, así que el verbo siguiente lleva «-ing» («closing»).",
        explanationEn: "'instead of' takes the gerund '-ing' ('closing').",
      },
      {
        id: "a2-u6-d3",
        type: "guided_fill",
        instructionEs:
          "Completá el verbo correcto para «la página no carga»:",
        instructionEn: "Fill the correct verb ('the page fails to ___'):",
        sentenceBefore: "On slow 3G connections, the checkout page fails to",
        sentenceAfter: "within five seconds.",
        acceptedAnswers: ["load"],
        hintPlaceholder: "load",
        explanationEs: "Las páginas y datos siempre hacen «load».",
        explanationEn: "Web pages and data always 'load'.",
      },
    ],
    outputBridge: {
      readyPromptEs:
        "Redacta un ticket claro de bug en Async Lab aplicando «When I..., X happens instead of Y».",
      readyPromptEn: "Draft a crisp bug ticket in the Async Writing Lab.",
      targetHref: "/async-lab",
      targetLabel: "Write a Bug Ticket in Async Lab →",
    },
  },
  {
    slug: "a2-u7-career-intro",
    unitNumber: 9,
    cefrBand: "A2",
    estimatedMinutes: 5,
    title: "Introducing Your Stack & Experience in 60 Seconds",
    goalEs:
      "Responder «Tell me about yourself» en entrevistas internacionales con estructura limpia y sin errores de tiempo.",
    goalEn:
      "Deliver a confident 60-second engineering self-introduction covering role, stack, and recent impact.",
    teach: {
      coreRuleEs:
        "Cuando un recruiter pregunta «Tell me about yourself», usá la fórmula Presente → Pasado → Futuro en 3 frases: 1) Rol y años («I've been working as a full-stack developer for three years»), 2) Qué construiste recientemente («Recently I built...»), 3) Qué buscás ahora («I'm looking for a remote team where I can...»).",
      coreRuleEn:
        "Answer 'Tell me about yourself' with Present -> Past -> Future: your experience span ('I've been building... for X years'), a concrete shipped highlight, and why you want to join a global remote team.",
      formulaBlocks: [
        {
          pattern: "I've been working with [stack] for [duration].",
          exampleEn: "I've been working with TypeScript and PostgreSQL for three years.",
          translationEs: "Vengo trabajando con TypeScript y PostgreSQL hace tres años.",
          pronunciationTip: "Usá «for» con duraciones («for three years») y «since» con años («since 2023»).",
        },
        {
          pattern: "Recently, I built [project] which handles [outcome].",
          exampleEn: "Recently, I built a full-stack platform with strict Row Level Security.",
          translationEs: "Recientemente construí una plataforma full-stack con RLS estricto.",
          pronunciationTip: "«built» suena /bɪlt/ (pasado de build).",
        },
        {
          pattern: "I'm excited to join a distributed team where I can [impact].",
          exampleEn: "I'm excited to join a distributed team where I can own end-to-end features.",
          translationEs: "Me entusiasma sumarme a un equipo distribuido donde pueda liderar features punta a punta.",
          pronunciationTip: "«own features» = hacerse cargo con responsabilidad real.",
        },
      ],
      hispanicTrap: {
        wrongEn: "I have 3 years working with React since 3 years.",
        whyWrongEs:
          "En inglés no se dice «I have X years working». Se dice «I have 3 years of experience with React» o «I've been working with React for 3 years» (y «since» solo va con fecha fija, nunca con una cantidad de años).",
        whyWrongEn:
          "Avoid 'have X years working' and 'since + duration'. Use 'for 3 years' or '3 years of experience'.",
        naturalEn: "I've been working with React for three years.",
        patternKey: "grammar_for_vs_since_experience",
      },
    },
    inputDialogue: {
      contextLabel: "First 60 Seconds of an HR Screening Call",
      lines: [
        {
          speaker: "Recruiter",
          textEn: "Thanks for joining! Could you tell me a bit about your engineering background?",
          translationEs: "¡Gracias por sumarte! ¿Podrías contarme un poco sobre tu experiencia técnica?",
          highlightedChunk: "your engineering background",
        },
        {
          speaker: "Candidate",
          textEn: "Sure! I've been working as a full-stack developer for three years, mainly with TypeScript and Node.",
          translationEs: "¡Claro! Trabajo como full-stack hace tres años, principalmente con TypeScript y Node.",
          highlightedChunk: "I've been working as ... for three years",
        },
        {
          speaker: "Candidate",
          textEn: "Recently I shipped a multi-tenant web app, and now I'm looking to grow in an international remote team.",
          translationEs: "Hace poco lancé una app multi-tenant y ahora busco crecer en un equipo remoto internacional.",
          highlightedChunk: "Recently I shipped",
        },
      ],
    },
    drills: [
      {
        id: "a2-u7-d1",
        type: "trap_choice",
        promptEs:
          "¿Cómo decís en una entrevista que venís trabajando con Node.js hace 2 años?",
        promptEn:
          "Which sentence accurately states two years of ongoing Node.js experience?",
        options: [
          "I have two years working in Node.js.",
          "I've been working with Node.js for two years.",
          "I work with Node.js since two years.",
        ],
        correctIndex: 1,
        explanationEs:
          "Acción que empezó en el pasado y sigue hoy: «I've been working with X for [duración]».",
        explanationEn:
          "Ongoing past-to-present experience takes Present Perfect Continuous + 'for [duration]'.",
      },
      {
        id: "a2-u7-d2",
        type: "guided_fill",
        instructionEs:
          "Completá con «for» o «since» según corresponda («hace cuatro años»):",
        instructionEn: "Fill 'for' or 'since' ('___ four years'):",
        sentenceBefore: "I have been building production web apps",
        sentenceAfter: "four years.",
        acceptedAnswers: ["for"],
        hintPlaceholder: "for",
        explanationEs:
          "«for» + duración (four years); «since» + punto de inicio (since 2022).",
        explanationEn: "'for' pairs with durations; 'since' pairs with start dates.",
      },
      {
        id: "a2-u7-d3",
        type: "token_assembly",
        instructionEs:
          "Armá tu cierre de presentación: «Recientemente lancé una app full-stack con Supabase.»",
        instructionEn:
          "Assemble: 'Recently I shipped a full-stack app with Supabase.'",
        availableTokens: [
          "Recently",
          "I",
          "shipped",
          "ship",
          "a",
          "full-stack",
          "app",
          "with",
          "Supabase.",
        ],
        expectedTokens: [
          "Recently",
          "I",
          "shipped",
          "a",
          "full-stack",
          "app",
          "with",
          "Supabase.",
        ],
        explanationEs:
          "«shipped» es el verbo favorito de equipos de producto para decir «llevé a producción».",
        explanationEn: "'shipped' signals production delivery in product teams.",
      },
    ],
    outputBridge: {
      readyPromptEs:
        "Practicá tu presentación real con la Talent Partner internacional en el Simulador.",
      readyPromptEn:
        "Rehearse your intro in the live HR Screening mock interview.",
      targetHref: "/simulator?scenario=interview_hr_screening",
      targetLabel: "Practice HR Screening Interview →",
    },
  },
  {
    slug: "b1-u6-present-perfect-status",
    unitNumber: 10,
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
    unitNumber: 11,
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
    slug: "b1-u8-explaining-architecture",
    unitNumber: 12,
    cefrBand: "B1",
    estimatedMinutes: 6,
    title: "Walking Through System Architecture & Data Flow",
    goalEs:
      "Explicar cómo se comunican tus servicios paso a paso sin perder a tu audiencia en entrevistas de diseño.",
    goalEn:
      "Walk engineers cleanly through request lifecycles, data flow, and architectural intent.",
    teach: {
      coreRuleEs:
        "Para explicar una arquitectura en inglés, usá conectores de flujo secuencial («First, the client sends... → which triggers... → under the hood, Postgres enforces... → so that even if X fails, Y stays safe»). Esto reemplaza el clásico «and then... and then...».",
      coreRuleEn:
        "Replace repetitive 'and then' chains with causal architecture connectors: 'First, X sends...', 'which triggers...', 'under the hood...', and 'in order to prevent...'.",
      formulaBlocks: [
        {
          pattern: "First, [component A] sends [payload] to [B], which triggers [C].",
          exampleEn:
            "First, the client sends the request to our API route, which triggers an atomic quota check.",
          translationEs:
            "Primero el cliente manda el request a nuestra ruta de API, lo que dispara el chequeo atómico de cuota.",
          pronunciationTip: "«which triggers» conecta causa y efecto de manera súper limpia.",
        },
        {
          pattern: "Under the hood, [layer] enforces [guarantee].",
          exampleEn:
            "Under the hood, PostgreSQL enforces Row Level Security on every query.",
          translationEs:
            "Por debajo, PostgreSQL aplica Row Level Security en cada consulta.",
          pronunciationTip: "«Under the hood» = cómo funciona internamente.",
        },
        {
          pattern: "We chose [design] in order to avoid [failure mode].",
          exampleEn:
            "We decoupled the AI provider behind an adapter in order to avoid vendor lock-in.",
          translationEs:
            "Desacoplamos el proveedor de IA detrás de un adaptador para evitar quedar atados a un vendor.",
          pronunciationTip: "Siempre conectá la decisión de diseño con el problema que evita.",
        },
      ],
      hispanicTrap: {
        wrongEn: "The frontend calls the API, and then calls Postgres, and then returns JSON.",
        whyWrongEs:
          "Repetir «and then» sin sujeto claro suena plano y deja dudas sobre qué componente ejecuta qué paso.",
        whyWrongEn:
          "Chaining 'and then' drops subjects and blurs which component owns each responsibility.",
        naturalEn:
          "The frontend calls our server route, which verifies the session and queries Postgres before returning JSON.",
        patternKey: "phrasing_architecture_signposting",
      },
    },
    inputDialogue: {
      contextLabel: "Technical Interview — Architecture Walkthrough",
      lines: [
        {
          speaker: "Architect",
          textEn: "Walk me through what happens when a user submits a draft.",
          translationEs: "Contame qué pasa paso a paso cuando un usuario envía un borrador.",
          highlightedChunk: "Walk me through",
        },
        {
          speaker: "Engineer",
          textEn: "First, the route validates the payload with Zod and scrubs any accidental secrets.",
          translationEs: "Primero la ruta valida el payload con Zod y redacta cualquier secreto accidental.",
          highlightedChunk: "validates ... and scrubs",
        },
        {
          speaker: "Engineer",
          textEn: "Under the hood, a Postgres RPC enforces the rate limit before calling the LLM.",
          translationEs: "Por debajo, una RPC de Postgres aplica el límite antes de llamar al LLM.",
          highlightedChunk: "Under the hood",
        },
      ],
    },
    drills: [
      {
        id: "b1-u8-d1",
        type: "token_assembly",
        instructionEs:
          "Armá la explicación de arquitectura: «Por debajo, Postgres aplica RLS en cada consulta.»",
        instructionEn:
          "Assemble: 'Under the hood, Postgres enforces RLS on every query.'",
        availableTokens: [
          "Under",
          "the",
          "hood,",
          "Postgres",
          "enforces",
          "enforce",
          "RLS",
          "on",
          "every",
          "query.",
        ],
        expectedTokens: [
          "Under",
          "the",
          "hood,",
          "Postgres",
          "enforces",
          "RLS",
          "on",
          "every",
          "query.",
        ],
        explanationEs:
          "Tercera persona singular («Postgres enforces») + «on every query».",
        explanationEn: "Singular subject takes 'enforces' + 'on every query'.",
      },
      {
        id: "b1-u8-d2",
        type: "trap_choice",
        promptEs:
          "¿Qué explicación de flujo de datos suena más clara en una entrevista técnica?",
        promptEn:
          "Which data-flow walkthrough sounds clearest in a technical interview?",
        options: [
          "The user clicks and then saves and then sends email and then finishes.",
          "First, the webhook writes the order state, which triggers an async job to send the confirmation email.",
          "In the backend makes the save and after the email.",
        ],
        correctIndex: 1,
        explanationEs:
          "Identifica cada componente con verbo preciso («writes», «which triggers») en vez de encadenar «and then».",
        explanationEn:
          "Clear component ownership + causal connector 'which triggers'.",
      },
      {
        id: "b1-u8-d3",
        type: "guided_fill",
        instructionEs:
          "Completá la expresión idiomática para «por debajo / internamente» (3 palabras):",
        instructionEn: "Fill the 3-word idiom for 'internally' ('___ ___ ___'):",
        sentenceBefore: "",
        sentenceAfter: ", Redis caches hot session lookups to reduce Postgres load.",
        acceptedAnswers: ["under the hood"],
        hintPlaceholder: "Under the hood",
        explanationEs: "«Under the hood» es el modismo estándar en arquitectura de software.",
        explanationEn: "'Under the hood' is standard software architecture idiom.",
      },
    ],
    outputBridge: {
      readyPromptEs:
        "Explicá una arquitectura en vivo paso a paso en el simulador de System Design.",
      readyPromptEn:
        "Practice walking through a system design aloud in the Simulator.",
      targetHref: "/simulator?scenario=interview_system_design",
      targetLabel: "Launch System Design Simulator →",
    },
  },
  {
    slug: "b1-u9-negotiating-scope",
    unitNumber: 13,
    cefrBand: "B1",
    estimatedMinutes: 5,
    title: "Negotiating Priorities & Saying No Without Friction",
    goalEs:
      "Decir «no llegamos con todo» presentando opciones claras (A vs. B) para que el negocio decida con vos.",
    goalEn:
      "Push back on unrealistic sprint scope by framing explicit trade-off options.",
    teach: {
      coreRuleEs:
        "En cultura de ingeniería global, un «No se puede» seco frena la conversación; un senior dice «Sí, si ajustamos X»: «We can hit Friday's deadline if we ship A now and defer B to next sprint — which one matters more to users this week?».",
      coreRuleEn:
        "Replace flat rejections with conditional trade-offs: 'We can hit [date] if we scope this to [A] and defer [B] to next sprint. Which priority matters more right now?'",
      formulaBlocks: [
        {
          pattern: "We can hit [deadline] if we ship [A] now and defer [B].",
          exampleEn:
            "We can hit Friday's launch if we ship email export now and defer PDF reports.",
          translationEs:
            "Podemos llegar al lanzamiento del viernes si sacamos exportación por email ahora y diferimos los PDFs.",
          pronunciationTip: "«defer» = postergar intencionalmente con criterio.",
        },
        {
          pattern: "Adding [extra] mid-sprint puts [goal] at risk.",
          exampleEn:
            "Adding custom roles mid-sprint puts our security audit timeline at risk.",
          translationEs:
            "Sumar roles custom a mitad de sprint pone en riesgo la fecha de auditoría de seguridad.",
          pronunciationTip: "Muestra el impacto objetivo sin sonar defensivo.",
        },
        {
          pattern: "Which trade-off would you prefer to prioritize?",
          exampleEn:
            "Given our two-day window, which trade-off would you prefer to prioritize?",
          translationEs:
            "Dada nuestra ventana de dos días, ¿qué trade-off preferirías priorizar?",
          pronunciationTip: "Devuelve la decisión de negocio al PM con respeto.",
        },
      ],
      hispanicTrap: {
        wrongEn: "No, it is impossible to finish that for Friday, you gave us too much work.",
        whyWrongEs:
          "Suena confrontativo y personal («you gave us»). Al mover el foco al *trade-off* («Adding X puts Friday's release at risk»), el PM pasa a ser tu aliado.",
        whyWrongEn:
          "Blunt refusals sound adversarial; framing constraints as explicit options builds stakeholder trust.",
        naturalEn:
          "Adding that mid-sprint puts Friday's release at risk—we can ship the core flow by Friday if we defer analytics to next week.",
        patternKey: "pragmatics_negotiate_scope_options",
      },
    },
    inputDialogue: {
      contextLabel: "Mid-Sprint Scope Change on Slack",
      lines: [
        {
          speaker: "PM",
          textEn: "Can we squeeze dark-mode PDF export into Friday's release too?",
          translationEs: "¿Podemos meter también exportación PDF en modo oscuro en el release del viernes?",
          highlightedChunk: "squeeze ... into Friday's release",
        },
        {
          speaker: "Engineer",
          textEn: "Adding PDF rendering mid-sprint puts Friday's checkout stability at risk.",
          translationEs: "Sumar renderizado PDF a mitad de sprint pone en riesgo la estabilidad del checkout.",
          highlightedChunk: "puts ... at risk",
        },
        {
          speaker: "Engineer",
          textEn: "We can hit Friday if we ship CSV first and defer PDF to Monday—does that work?",
          translationEs: "Llegamos al viernes si sacamos CSV primero y diferimos PDF al lunes—¿te cierra?",
          highlightedChunk: "defer ... to Monday",
        },
      ],
    },
    drills: [
      {
        id: "b1-u9-d1",
        type: "trap_choice",
        promptEs:
          "Te piden agregar una feature grande 48 horas antes del release. ¿Qué mensaje de Slack demuestra criterio senior?",
        promptEn:
          "A stakeholder requests a large feature 48h before launch. Which Slack reply is strongest?",
        options: [
          "No, impossible. That's too late.",
          "We can hit Friday's release if we ship the core workflow now and defer the extra filters to next sprint.",
          "Okay I compromise to work all night and maybe it works.",
        ],
        correctIndex: 1,
        explanationEs:
          "Presenta una solución concreta protegiendo calidad y fecha de salida («ship X now and defer Y»).",
        explanationEn: "Protects release quality while offering a phased trade-off.",
      },
      {
        id: "b1-u9-d2",
        type: "guided_fill",
        instructionEs:
          "Completá el verbo técnico para «postergar al próximo sprint»:",
        instructionEn: "Fill the concise verb for 'postpone to next sprint':",
        sentenceBefore: "Let's ship the webhook fix today and",
        sentenceAfter: "the dashboard redesign to next sprint.",
        acceptedAnswers: ["defer", "move", "push"],
        hintPlaceholder: "defer",
        explanationEs: "«defer» (o «move / push») es vocabulario exacto de planificación ágil.",
        explanationEn: "'defer' is crisp product/engineering planning vocabulary.",
      },
      {
        id: "b1-u9-d3",
        type: "token_assembly",
        instructionEs:
          "Armá la frase de riesgo objetivo: «Sumar esto ahora pone en riesgo el lanzamiento del viernes.»",
        instructionEn:
          "Assemble: 'Adding this now puts Friday's launch at risk.'",
        availableTokens: [
          "Adding",
          "Add",
          "this",
          "now",
          "puts",
          "Friday's",
          "launch",
          "at",
          "risk.",
        ],
        expectedTokens: [
          "Adding",
          "this",
          "now",
          "puts",
          "Friday's",
          "launch",
          "at",
          "risk.",
        ],
        explanationEs:
          "Cuando un verbo funciona como sujeto de la oración («Sumar esto»), en inglés va en gerundio «-ing» («Adding this...»).",
        explanationEn: "Verbs acting as subjects take the gerund ('Adding this...').",
      },
    ],
    outputBridge: {
      readyPromptEs:
        "Practicá redactar una negociación de alcance o aviso de retraso en Async Lab.",
      readyPromptEn: "Draft a scope negotiation message in the Async Writing Lab.",
      targetHref: "/async-lab",
      targetLabel: "Practice Scope Negotiation in Async Lab →",
    },
  },
  {
    slug: "b2-u8-diplomatic-disagreement",
    unitNumber: 14,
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
  {
    slug: "b2-u9-star-interviews",
    unitNumber: 15,
    cefrBand: "B2",
    estimatedMinutes: 6,
    title: "Quantified STAR Stories for International Interviews",
    goalEs:
      "Contar tus logros técnicos en 90 segundos con estructura STAR, verbos de ownership («I isolated / designed») y métricas concretas.",
    goalEn:
      "Deliver concise, quantified Situation-Task-Action-Result narratives without rambling.",
    teach: {
      coreRuleEs:
        "El error #1 en entrevistas conductuales en inglés es gastar 80% del tiempo en el contexto («Situation») y decir «we did» en todo. Un entrevistador busca 60% en TU acción concreta («I profiled...», «I refactored...») y un cierre medible («As a result, we cut p95 latency by 45%»).",
      coreRuleEn:
        "Keep Situation & Task under 25% of your answer, own your individual engineering actions ('I isolated...', 'I designed...'), and anchor the Result with a concrete metric.",
      formulaBlocks: [
        {
          pattern: "Context in 1 line: Earlier this year, [team] hit [bottleneck].",
          exampleEn:
            "Earlier this year, our checkout API started timing out under flash-sale traffic.",
          translationEs:
            "A principios de año, nuestra API de checkout empezó a dar timeout bajo tráfico de ofertas.",
          pronunciationTip: "Una sola oración basta para la «S» de STAR.",
        },
        {
          pattern: "Action with ownership: I profiled [X] and implemented [Y].",
          exampleEn:
            "I profiled the slow queries, added a composite index, and batched the webhook writes.",
          translationEs:
            "Perfilé las queries lentas, agregué un índice compuesto y agrupé las escrituras del webhook.",
          pronunciationTip: "Usá «I» para tus acciones concretas y «we» para el resultado del equipo.",
        },
        {
          pattern: "Quantified Result: As a result, we cut [metric] by [%] and eliminated [issue].",
          exampleEn:
            "As a result, we cut p95 latency by forty-five percent and eliminated 502 errors.",
          translationEs:
            "Como resultado, bajamos la latencia p95 un 45% y eliminamos los errores 502.",
          pronunciationTip: "«cut [metric] by X%» es conciso y de alto impacto.",
        },
      ],
      hispanicTrap: {
        wrongEn: "We had a problem and we worked very hard and in the end everything worked much better.",
        whyWrongEs:
          "Sin «I» (qué hiciste VOS exactamente) ni un número o resultado observable, el entrevistador no puede evaluar tu seniority.",
        whyWrongEn:
          "Vague 'we worked hard' answers without personal engineering actions or metrics fail senior hiring rubrics.",
        naturalEn:
          "I isolated the N+1 query and shipped a batched endpoint; as a result, checkout latency dropped from 1.8s to 320ms.",
        patternKey: "interview_star_missing_ownership_metric",
      },
    },
    inputDialogue: {
      contextLabel: "Engineering Manager Behavioral Round",
      lines: [
        {
          speaker: "Manager",
          textEn: "Tell me about a time you resolved a high-impact production bottleneck.",
          translationEs: "Contame de una vez que resolviste un cuello de botella fuerte en producción.",
          highlightedChunk: "high-impact production bottleneck",
        },
        {
          speaker: "Candidate",
          textEn: "Our nightly invoice sync began timing out once we crossed ten thousand accounts. My goal was to stabilize it before month-end billing.",
          translationEs: "Nuestra sincronización nocturna empezó a dar timeout al pasar 10.000 cuentas. Mi objetivo era estabilizarla antes del cierre mensual.",
          highlightedChunk: "My goal was to stabilize it",
        },
        {
          speaker: "Candidate",
          textEn: "I replaced per-row queries with chunked batch updates; as a result, runtime dropped from forty minutes to under three.",
          translationEs: "Reemplacé las queries fila por fila por actualizaciones en lotes; como resultado, el tiempo bajó de 40 minutos a menos de 3.",
          highlightedChunk: "as a result, runtime dropped from",
        },
      ],
    },
    drills: [
      {
        id: "b2-u9-d1",
        type: "trap_choice",
        promptEs:
          "¿Cuál de estos cierres de historia STAR tiene mayor señal de seniority en una entrevista?",
        promptEn:
          "Which STAR Result statement gives the strongest hiring signal?",
        options: [
          "So after that, the client was very happy and it was a good experience.",
          "As a result, we cut checkout p95 latency by 45% and dropped 502 errors to zero.",
          "Finally we finished on time because we made a big effort.",
        ],
        correctIndex: 1,
        explanationEs:
          "Cuantifica impacto técnico directo («cut p95 latency by 45%») en una sola frase limpia.",
        explanationEn: "Quantified technical outcomes beat generic subjective summaries.",
      },
      {
        id: "b2-u9-d2",
        type: "token_assembly",
        instructionEs:
          "Armá el cierre cuantificado: «Como resultado, redujimos la latencia en un cuarenta por ciento.»",
        instructionEn:
          "Assemble: 'As a result, we cut latency by forty percent.'",
        availableTokens: [
          "As",
          "a",
          "result,",
          "we",
          "cut",
          "latency",
          "by",
          "in",
          "forty",
          "percent.",
        ],
        expectedTokens: [
          "As",
          "a",
          "result,",
          "we",
          "cut",
          "latency",
          "by",
          "forty",
          "percent.",
        ],
        explanationEs:
          "En inglés un porcentaje de mejora/reducción SIEMPRE lleva «by» («cut latency BY 40%», nunca «in 40%»).",
        explanationEn: "Percentage changes take 'by' ('cut latency by 40%').",
      },
      {
        id: "b2-u9-d3",
        type: "guided_fill",
        instructionEs:
          "Completá la preposición correcta para una mejora porcentual («redujimos errores en un 60%»):",
        instructionEn: "Fill the percentage preposition ('reduced errors ___ 60%'):",
        sentenceBefore: "Adding strict schema validation reduced malformed payloads",
        sentenceAfter: "sixty percent.",
        acceptedAnswers: ["by"],
        hintPlaceholder: "by",
        explanationEs: "«reduced / increased / cut [metric] BY [percentage]».",
        explanationEn: "Use 'by' before the magnitude of change.",
      },
    ],
    outputBridge: {
      readyPromptEs:
        "Entrená tu historia STAR completa frente a un Engineering Manager en vivo.",
      readyPromptEn:
        "Deliver your STAR narrative in the live Behavioral Interview Simulator.",
      targetHref: "/simulator?scenario=interview_behavioral_star",
      targetLabel: "Practice Behavioral STAR Interview →",
    },
  },
  {
    slug: "c1-u10-executive-bluf",
    unitNumber: 16,
    cefrBand: "C1",
    estimatedMinutes: 6,
    title: "Executive Synthesis (BLUF) & Staff-Level RFC Alignment",
    goalEs:
      "Comunicar propuestas técnicas complejas empezando por la conclusión (BLUF) y alineando trade-offs con VPs y Staff Engineers.",
    goalEn:
      "Lead with Bottom Line Up Front (BLUF), surface second-order risks cleanly, and drive alignment across senior stakeholders.",
    teach: {
      coreRuleEs:
        "A nivel Staff/Lead, los ejecutivos y otros equipos no tienen 10 minutos para escuchar todo el historial antes de saber qué recomendás. Empezá siempre con la decisión (**BLUF** — *Bottom Line Up Front*), resumí 2 trade-offs concretos y cerrá pidiendo una decisión específica.",
      coreRuleEn:
        "Staff-level communication flips academic order: state the recommendation and business/system impact in sentence one (BLUF), name the explicit trade-offs honestly, and end with a crisp decision ask.",
      formulaBlocks: [
        {
          pattern: "Bottom line up front: I recommend [X] because [impact], accepting [trade-off].",
          exampleEn:
            "Bottom line up front: I recommend moving webhooks to a partitioned queue—it cuts p99 latency by 60% at the cost of enforcing consumer idempotency.",
          translationEs:
            "Conclusión al frente: recomiendo mover webhooks a una cola particionada—baja p99 un 60% a cambio de exigir idempotencia en consumidores.",
          pronunciationTip: "Marca autoridad ejecutiva en los primeros 10 segundos de una reunión o RFC.",
        },
        {
          pattern: "My main concern isn't [surface detail]—it's [systemic risk].",
          exampleEn:
            "My main concern isn't the extra 20ms hop—it's noisy-neighbor exhaustion during peak imports.",
          translationEs:
            "Mi principal preocupación no es el salto extra de 20ms—sino el agotamiento por tenants ruidosos en picos de importación.",
          pronunciationTip: "Estructura contrastiva de altísima claridad («isn't A — it's B»).",
        },
        {
          pattern: "Unless there are strong objections by [time], we'll proceed with [Option A].",
          exampleEn:
            "Unless there are strong objections by Thursday EOD, we'll proceed with the phased rollout.",
          translationEs:
            "Salvo objeciones fuertes para el jueves al cierre, avanzamos con el despliegue gradual.",
          pronunciationTip: "Evita parálisis de decisiones en equipos distribuidos en múltiples husos horarios.",
        },
      ],
      hispanicTrap: {
        wrongEn: "First I want to explain the history of the project from last year, then three details, and maybe at the end we could consider changing the queue.",
        whyWrongEs:
          "Esconder la recomendación al final («burying the lede») hace perder atención en reuniones ejecutivas y RFCs largos.",
        whyWrongEn:
          "Burying the recommendation behind lengthy chronology loses executive clarity in async RFCs and architecture reviews.",
        naturalEn:
          "TL;DR: We should adopt a partitioned queue to cut p99 latency by 60%; below are the two migration trade-offs and rollout gates.",
        patternKey: "executive_bluf_burying_the_lede",
      },
    },
    inputDialogue: {
      contextLabel: "Staff RFC Sign-Off Thread",
      lines: [
        {
          speaker: "Staff Engineer",
          textEn: "Bottom line up front: we recommend migrating auth quotas to a SECURITY DEFINER RPC to close direct PostgREST tampering.",
          translationEs: "Conclusión al frente: recomendamos migrar las cuotas a una RPC SECURITY DEFINER para cerrar la manipulación directa por PostgREST.",
          highlightedChunk: "Bottom line up front:",
        },
        {
          speaker: "Principal Reviewer",
          textEn: "My main concern isn't latency—it's ensuring every RPC verifies auth.uid() and clamps inputs.",
          translationEs: "Mi principal preocupación no es la latencia—sino asegurar que cada RPC verifique auth.uid() y acote inputs.",
          highlightedChunk: "My main concern isn't ... — it's",
        },
        {
          speaker: "Staff Engineer",
          textEn: "Already covered with unit tests. Unless there are strong objections by EOD, we'll ship migration 0006 tonight.",
          translationEs: "Ya cubierto con tests unitarios. Salvo objeciones fuertes al cierre del día, subimos la migración 0006 esta noche.",
          highlightedChunk: "Unless there are strong objections by EOD",
        },
      ],
    },
    drills: [
      {
        id: "c1-u10-d1",
        type: "trap_choice",
        promptEs:
          "Abrís un mini-RFC para proponer una migración de base de datos a un equipo ocupado. ¿Qué apertura aplica BLUF?",
        promptEn:
          "Which RFC opening applies Staff-level Bottom Line Up Front (BLUF) clarity?",
        options: [
          "Last year when we started building the backend we used a simple table and now I have some thoughts...",
          "TL;DR: We recommend partitioning the events table this quarter to cut query costs by 50%, with zero downtime via dual writes.",
          "Here are twelve background metrics before I share my opinion at the bottom.",
        ],
        correctIndex: 1,
        explanationEs:
          "Pone decisión, impacto medible y estrategia de riesgo en las primeras dos líneas.",
        explanationEn: "Leads immediately with decision, impact, and risk mitigation.",
      },
      {
        id: "c1-u10-d2",
        type: "token_assembly",
        instructionEs:
          "Armá el cierre asíncrono de alineación: «Salvo objeciones fuertes al cierre del día, avanzaremos con la Opción A.»",
        instructionEn:
          "Assemble: 'Unless there are strong objections by EOD, we will proceed with Option A.'",
        availableTokens: [
          "Unless",
          "there",
          "are",
          "strong",
          "objections",
          "by",
          "until",
          "EOD,",
          "we",
          "will",
          "proceed",
          "with",
          "Option",
          "A.",
        ],
        expectedTokens: [
          "Unless",
          "there",
          "are",
          "strong",
          "objections",
          "by",
          "EOD,",
          "we",
          "will",
          "proceed",
          "with",
          "Option",
          "A.",
        ],
        explanationEs:
          "«Unless there are strong objections by EOD...» es el estándar de «lazy consensus» en equipos remotos de alto nivel.",
        explanationEn:
          "'Unless there are strong objections by EOD' drives async lazy consensus cleanly.",
      },
      {
        id: "c1-u10-d3",
        type: "guided_fill",
        instructionEs:
          "Completá el contraste ejecutivo («My main concern ___ latency — it's data isolation»):",
        instructionEn:
          "Complete the contrastive frame ('My main concern ___ latency — it's data isolation'):",
        sentenceBefore: "My main concern",
        sentenceAfter: "latency — it's tenant data isolation.",
        acceptedAnswers: ["isn't", "is not"],
        hintPlaceholder: "isn't",
        explanationEs: "«My main concern isn't A — it's B» enfoca el debate en lo que de verdad importa.",
        explanationEn: "'isn't A — it's B' sharpens architectural debates immediately.",
      },
    ],
    outputBridge: {
      readyPromptEs:
        "Escribí un Mini-RFC de arquitectura aplicando BLUF y consenso asíncrono en Async Lab.",
      readyPromptEn: "Draft a Staff-level Mini-RFC in the Async Writing Lab.",
      targetHref: "/async-lab",
      targetLabel: "Write a Mini-RFC in Async Lab →",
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

export interface UnitPretestChallenge {
  questionEs: string;
  questionEn: string;
  options: readonly [string, string];
  correctIndex: 0 | 1;
  primeMessagePassEs: string;
  primeMessagePassEn: string;
  primeMessageFailEs: string;
  primeMessageFailEn: string;
}

/**
 * Generates a 10-second Pretest ("Productive Failure / Forward-Testing Effect",
 * Roediger & Kapur) BEFORE revealing the explicit rule in Stage 1.
 */
export function buildUnitPretestChallenge(
  unit: FoundationUnit
): UnitPretestChallenge {
  const naturalFirst = unit.unitNumber % 2 === 0;
  const options: readonly [string, string] = naturalFirst
    ? [unit.teach.hispanicTrap.naturalEn, unit.teach.hispanicTrap.wrongEn]
    : [unit.teach.hispanicTrap.wrongEn, unit.teach.hispanicTrap.naturalEn];

  return {
    questionEs:
      "Micro-Pretest (10s antes de ver la regla): ¿Cuál de estas dos frases suena natural y correcta en un equipo internacional?",
    questionEn:
      "10-Second Pretest (guess BEFORE reading the rule to prime memory): Which phrasing is natural and accurate in a global team?",
    options,
    correctIndex: naturalFirst ? 0 : 1,
    primeMessagePassEs:
      "¡Intuición afilada! Ahora confirmá abajo la regla exacta para poder aplicarla bajo presión.",
    primeMessagePassEn:
      "Sharp intuition! Confirm the structural rule below so you can deploy it automatically under pressure.",
    primeMessageFailEs:
      "¡Excelente que haya saltado ahora! Fallar el pretest activa atención selectiva (Productive Failure): mirá abajo exactamente por qué era una trampa.",
    primeMessageFailEn:
      "Productive Failure activated! Guessing the trap first primes your brain to encode the rule below 2x deeper.",
  };
}
