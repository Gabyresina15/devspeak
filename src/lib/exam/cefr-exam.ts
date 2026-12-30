import type { CefrLevel } from "@/types/database";
import { FOUNDATION_UNITS } from "@/lib/learn/curriculum";
import {
  LISTENING_CLIPS,
  scoreListeningDictation,
} from "@/lib/listening/clips";
import {
  EF_SET_BAND_RANGES,
  EXAM_POLICY,
  type ClientCefrExamBlueprint,
  type ClientExamListeningQuestion,
  type ClientExamReadingQuestion,
  type ExamEligibilitySummary,
  type ExamSkillKey,
  type MasteryGateStatus,
  type NonCompensatoryExamVerdict,
  type PromotableCefrTarget,
} from "@/lib/exam/types";

export {
  EF_SET_BAND_RANGES,
  EXAM_POLICY,
  type ClientCefrExamBlueprint,
  type ClientExamListeningQuestion,
  type ClientExamReadingQuestion,
  type ExamEligibilitySummary,
  type ExamSkillKey,
  type MasteryGateStatus,
  type NonCompensatoryExamVerdict,
  type PromotableCefrTarget,
};

export interface ExamReadingQuestion {
  id: string;
  contextSnippet: string | null;
  prompt: string;
  options: readonly [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  canDoDescriptor: string;
}

export interface ExamListeningQuestion {
  id: string;
  prompt: string;
  options: readonly [string, string, string];
  correctIndex: 0 | 1 | 2;
}

export interface CefrExamBlueprint {
  fromLevel: CefrLevel;
  targetLevel: PromotableCefrTarget;
  cefrStageName: string;
  durationMinutes: number;
  canDoSummary: string;
  reading: {
    items: readonly ExamReadingQuestion[];
  };
  listening: {
    playbackRate: number;
    contextLabel: string;
    scriptLines: readonly { speaker: string; textEn: string }[];
    questions: readonly [
      ExamListeningQuestion,
      ExamListeningQuestion,
      ExamListeningQuestion,
    ];
    dictationTarget: string;
  };
  writing: {
    scenarioTitle: string;
    prompt: string;
    minWords: number;
    recommendedMinutes: number;
    rubricFocus: string;
  };
  speaking: {
    scenarioTitle: string;
    prompt: string;
    targetSeconds: number;
    minWords: number;
    rubricFocus: string;
  };
}

export const CEFR_PROMOTION_EXAMS: Record<
  PromotableCefrTarget,
  CefrExamBlueprint
> = {
  A2: {
    fromLevel: "A1",
    targetLevel: "A2",
    cefrStageName: "Waystage — Routine Remote Engineering Exchange",
    durationMinutes: 12,
    canDoSummary:
      "Independently report yesterday's completed work, today's tasks, basic blockers, simple questions, and routine Slack updates without Spanish crutches.",
    reading: {
      items: [
        {
          id: "ex-a2-r1",
          contextSnippet:
            "Ticket #214: 'The signup email fails to load on Safari mobile. Deployed fix v1.4 to staging yesterday. Please verify before 3 p.m.'",
          prompt: "Where is fix v1.4 currently deployed?",
          options: [
            "Only on the developer's laptop.",
            "On the staging environment.",
            "Already live in production for all users.",
            "It has not been coded yet.",
          ],
          correctIndex: 1,
          canDoDescriptor: "A2 Reading — Locate factual details in a short ticket.",
        },
        {
          id: "ex-a2-r2",
          contextSnippet: null,
          prompt:
            "Choose the grammatically accurate way to ask a teammate about yesterday's test run:",
          options: [
            "You tested the checkout route yesterday?",
            "Did you tested the checkout route yesterday?",
            "Did you test the checkout route yesterday?",
            "Was you test the checkout route yesterday?",
          ],
          correctIndex: 2,
          canDoDescriptor: "A2 Grammar — Past Simple question syntax ('Did + base verb').",
        },
        {
          id: "ex-a2-r3",
          contextSnippet: null,
          prompt:
            "Which sentence avoids Hispanic false friends when reporting your current task?",
          options: [
            "Actually I work in the payment bug.",
            "Right now I am working on the payment bug.",
            "Actually I am working in the payment bug.",
            "Today working on the payment bug.",
          ],
          correctIndex: 1,
          canDoDescriptor: "A2 Lexis — Avoid 'actually' and 'work in' interference.",
        },
        {
          id: "ex-a2-r4",
          contextSnippet: null,
          prompt:
            "Select the natural Slack opener when you need clarification on a database table:",
          options: [
            "Hi! I have a doubt with the users table.",
            "Hi! Explain me the users table now.",
            "Hi! I have a quick question about the users table.",
            "Hi! I am doubt about the users table.",
          ],
          correctIndex: 2,
          canDoDescriptor: "A2 Pragmatics — Polite technical inquiry without 'doubt'.",
        },
        {
          id: "ex-a2-r5",
          contextSnippet:
            "Slack message: 'Yesterday I wrote three tests and merged PR #88. Today I am blocked on the OAuth key.'",
          prompt: "What is blocking the developer today?",
          options: [
            "PR #88 has merge conflicts.",
            "The three unit tests failed.",
            "A missing or pending OAuth key.",
            "The developer forgot to write tests.",
          ],
          correctIndex: 2,
          canDoDescriptor: "A2 Reading — Distinguish completed work from active blockers.",
        },
        {
          id: "ex-a2-r6",
          contextSnippet: null,
          prompt:
            "Choose the correct spoken name for the symbols '{}' and '[]' in code:",
          options: [
            "Keys and boxes",
            "Curly braces and square brackets",
            "Round lines and hooks",
            "Parentheses and arrows",
          ],
          correctIndex: 1,
          canDoDescriptor: "A2 Technical Lexis — Core spoken code symbols.",
        },
      ],
    },
    listening: {
      playbackRate: 0.9,
      contextLabel: "A2 Certification Audio — Standup & Staging Handoff (Max 2 Plays)",
      scriptLines: [
        {
          speaker: "Lead",
          textEn: "Good morning! Did you finish the profile upload feature yesterday?",
        },
        {
          speaker: "Dev",
          textEn: "Yes, yesterday I finished the upload API and ran all unit tests.",
        },
        {
          speaker: "Dev",
          textEn: "Today I am checking the image size limit, but I need QA access to staging.",
        },
        {
          speaker: "Lead",
          textEn: "Got it. I will send you the staging login by eleven a.m.",
        },
      ],
      questions: [
        {
          id: "ex-a2-l1",
          prompt: "What did the developer complete yesterday?",
          options: [
            "Created the staging login for QA.",
            "Finished the upload API and ran all unit tests.",
            "Deployed the mobile app to the store.",
          ],
          correctIndex: 1,
        },
        {
          id: "ex-a2-l2",
          prompt: "What does the developer need today?",
          options: [
            "QA access to the staging environment.",
            "A new database password.",
            "Help writing unit tests.",
          ],
          correctIndex: 0,
        },
        {
          id: "ex-a2-l3",
          prompt: "By what time will the Lead send the access?",
          options: [
            "By 3:00 p.m.",
            "By 11:00 a.m.",
            "Tomorrow morning.",
          ],
          correctIndex: 1,
        },
      ],
      dictationTarget:
        "Yesterday I finished the upload API and ran all unit tests.",
    },
    writing: {
      scenarioTitle: "Morning Slack Update (No Scaffolding)",
      prompt:
        "Write a clear 45–80 word English Slack update to your Tech Lead covering: (1) one task you finished yesterday using Past Simple, (2) what you are working on today, (3) one concrete blocker, and (4) a polite request for help.",
      minWords: 35,
      recommendedMinutes: 4,
      rubricFocus:
        "A2 Waystage standard: consistent subject pronouns, accurate Past Simple vs. Present Continuous, polite question form, zero Spanish crutches.",
    },
    speaking: {
      scenarioTitle: "45-Second Standup Readout (No Hints)",
      prompt:
        "Speak for 45–60 seconds as if you are live on a team standup call: introduce your role, explain one feature or bug you fixed recently, what you are working on today, and when it should be ready for review.",
      targetSeconds: 50,
      minWords: 30,
      rubricFocus:
        "A2 Oral Production: intelligible connected sentences (not isolated fragments), basic past/present tense control, minimal filler collapse.",
    },
  },
  B1: {
    fromLevel: "A2",
    targetLevel: "B1",
    cefrStageName: "Threshold — Independent Remote Contributor",
    durationMinutes: 14,
    canDoSummary:
      "Independently explain bugs, justify PR decisions, distinguish Past Simple vs. Present Perfect, and handle unscripted routine team discussions.",
    reading: {
      items: [
        {
          id: "ex-b1-r1",
          contextSnippet:
            "PR #412 Note: 'I chose to validate payloads with Zod on the server instead of trusting client checks. Good catch on the empty array case—I've just pushed a guard for that.'",
          prompt: "What did the author just update in PR #412?",
          options: [
            "Removed Zod from the server route.",
            "Added a guard for the empty array edge case.",
            "Moved validation exclusively to the browser.",
            "Closed the PR to redesign the schema.",
          ],
          correctIndex: 1,
          canDoDescriptor: "B1 Reading — Track technical PR revisions and intent.",
        },
        {
          id: "ex-b1-r2",
          contextSnippet: null,
          prompt:
            "Choose the sentence that uses Present Perfect and Past Simple accurately:",
          options: [
            "I have deployed the hotfix two hours ago.",
            "I deployed the hotfix two hours ago, and error rates have already dropped.",
            "I already deploy the hotfix yesterday afternoon.",
            "Did you have deployed the hotfix yet?",
          ],
          correctIndex: 1,
          canDoDescriptor: "B1 Grammar — Closed past timestamp vs. present impact.",
        },
        {
          id: "ex-b1-r3",
          contextSnippet: null,
          prompt:
            "Which response agrees with a code reviewer naturally without grammatical interference?",
          options: [
            "Good catch! I am agree with your comment, I fix it until Friday.",
            "Good catch! I agree—I'll update the query and push by Friday.",
            "You have reason, I compromise to change it for Friday.",
            "I am agreeing with you and pretend to merge tomorrow.",
          ],
          correctIndex: 1,
          canDoDescriptor: "B1 Lexis/Grammar — 'I agree', 'by Friday', zero false friends.",
        },
        {
          id: "ex-b1-r4",
          contextSnippet: null,
          prompt:
            "Complete the bug reproduction statement: 'When I tap Submit twice, the app creates two invoices ___ showing a loading state.'",
          options: [
            "instead to",
            "instead of",
            "for not",
            "without to",
          ],
          correctIndex: 1,
          canDoDescriptor: "B1 Syntax — Preposition + gerund ('instead of showing').",
        },
        {
          id: "ex-b1-r5",
          contextSnippet: null,
          prompt:
            "Choose the accurate way to describe ongoing experience with TypeScript:",
          options: [
            "I have three years working with TypeScript.",
            "I work with TypeScript since three years.",
            "I've been working with TypeScript for three years.",
            "I am working with TypeScript from three years.",
          ],
          correctIndex: 2,
          canDoDescriptor: "B1 Grammar — Present Perfect Continuous + 'for' vs. 'since'.",
        },
        {
          id: "ex-b1-r6",
          contextSnippet: null,
          prompt:
            "Which phrase correctly expresses a service dependency?",
          options: [
            "Checkout latency depends of the Redis cache.",
            "Checkout latency depends on the Redis cache.",
            "Checkout latency is depend from the Redis cache.",
            "Checkout latency depends in the Redis cache.",
          ],
          correctIndex: 1,
          canDoDescriptor: "B1 Collocation — 'depends on'.",
        },
      ],
    },
    listening: {
      playbackRate: 1.0,
      contextLabel: "B1 Certification Audio — PR Review & Bug Reproduction (Max 2 Plays)",
      scriptLines: [
        {
          speaker: "Reviewer",
          textEn: "I tested your checkout branch on mobile Safari twenty minutes ago.",
        },
        {
          speaker: "Reviewer",
          textEn: "When the network drops mid-request, the form stays frozen instead of showing an error toast.",
        },
        {
          speaker: "Author",
          textEn: "Good catch—I agree that's a bad user experience. I've just added a timeout wrapper around fetch.",
        },
        {
          speaker: "Author",
          textEn: "It should be ready for re-review by three p.m. once integration tests pass.",
        },
      ],
      questions: [
        {
          id: "ex-b1-l1",
          prompt: "What happens when the network drops mid-request on mobile Safari?",
          options: [
            "The user is automatically logged out.",
            "The form stays frozen instead of showing an error toast.",
            "The browser reloads the payment page twice.",
          ],
          correctIndex: 1,
        },
        {
          id: "ex-b1-l2",
          prompt: "What fix did the author just implement?",
          options: [
            "Switched the app from Safari to Chrome.",
            "Added a timeout wrapper around fetch.",
            "Disabled mobile checkout temporarily.",
          ],
          correctIndex: 1,
        },
        {
          id: "ex-b1-l3",
          prompt: "When will the branch be ready for re-review?",
          options: [
            "By 3:00 p.m. once integration tests pass.",
            "Immediately without running tests.",
            "At the end of the sprint.",
          ],
          correctIndex: 0,
        },
      ],
      dictationTarget:
        "It should be ready for re-review by three p.m. once integration tests pass.",
    },
    writing: {
      scenarioTitle: "Async Pull Request Reply & Bug Triage (No Scaffolding)",
      prompt:
        "A teammate reviewed your PR and flagged that your form doesn't prevent duplicate clicks on slow networks. Write a 65–110 word English reply acknowledging the feedback, explaining what you changed (using Present Perfect or Past Simple accurately), and giving a clear ETA for re-review.",
      minWords: 50,
      recommendedMinutes: 4,
      rubricFocus:
        "B1 Threshold standard: connected multi-clause paragraphs, accurate tense contrast, natural PR collocations, zero false friends.",
    },
    speaking: {
      scenarioTitle: "60-Second Bug & Fix Walkthrough",
      prompt:
        "Speak for 50–60 seconds explaining a real or realistic bug you recently fixed: describe how to reproduce it, what caused it under the hood, how you fixed it, and how you verified it won't happen again.",
      targetSeconds: 60,
      minWords: 45,
      rubricFocus:
        "B1 Oral Production: sustained connected discourse with clear signposting (cause -> action -> verification), independent grammar control.",
    },
  },
  B2: {
    fromLevel: "B1",
    targetLevel: "B2",
    cefrStageName: "Vantage — Fluent & Diplomatic Global Engineer",
    durationMinutes: 15,
    canDoSummary:
      "Participate spontaneously in incident triage, negotiate sprint scope diplomatically, explain architectural trade-offs, and produce clear detailed technical writing.",
    reading: {
      items: [
        {
          id: "ex-b2-r1",
          contextSnippet:
            "Incident Log: '14:02 UTC — p95 jumped to 4.8s right after v3.2.0. DB pool 50/50 saturated. Decision: rolled back v3.2.0 at 14:05; SLO burn stabilized at 14:07. Root cause traced to unindexed foreign key.'",
          prompt: "How long did it take from the p95 spike until SLO burn stabilized?",
          options: [
            "2 minutes",
            "5 minutes",
            "7 minutes",
            "14 minutes",
          ],
          correctIndex: 1,
          canDoDescriptor: "B2 Reading — Synthesize operational timelines accurately.",
        },
        {
          id: "ex-b2-r2",
          contextSnippet: null,
          prompt:
            "Which phrasing negotiates mid-sprint scope with a PM most constructively?",
          options: [
            "No, that's impossible before Friday and you changed the scope too late.",
            "Adding granular RBAC mid-sprint puts Friday's release at risk; we can ship admin-only access by Friday if we defer custom roles to next sprint.",
            "I will compromise to finish RBAC until Friday even if tests fail.",
            "Please don't add more tasks because the team is tired.",
          ],
          correctIndex: 1,
          canDoDescriptor: "B2 Pragmatics — Constructive trade-off negotiation.",
        },
        {
          id: "ex-b2-r3",
          contextSnippet: null,
          prompt:
            "Choose the sentence with natural English collocation for proposing a design check:",
          options: [
            "Would it have sense to batch these reads before merging?",
            "Would it make sense to batch these reads before merging?",
            "Does it do sense to batch these reads before merging?",
            "Is it making sense batching these reads?",
          ],
          correctIndex: 1,
          canDoDescriptor: "B2 Collocation — 'Would it make sense to...'",
        },
        {
          id: "ex-b2-r4",
          contextSnippet: null,
          prompt:
            "Select the sentence that uses a gerund subject and accurate preposition:",
          options: [
            "Add this index cut query latency in 45%.",
            "Adding this index cut query latency by 45%.",
            "To adding this index reduced query latency of 45%.",
            "Adding this index cut query latency on 45%.",
          ],
          correctIndex: 1,
          canDoDescriptor: "B2 Grammar — Gerund subject + 'cut [metric] by [%]'.",
        },
        {
          id: "ex-b2-r5",
          contextSnippet:
            "RFC Excerpt: 'Rather than debugging live in prod, we opted to gate the backfill behind a feature flag so we can throttle throughput without redeploying.'",
          prompt: "What is the primary operational benefit of the feature flag here?",
          options: [
            "It eliminates the need for database backups.",
            "It allows throttling throughput dynamically without a new deployment.",
            "It automatically fixes malformed SQL rows.",
            "It replaces unit tests in CI.",
          ],
          correctIndex: 1,
          canDoDescriptor: "B2 Reading — Infer architectural rationale in technical prose.",
        },
        {
          id: "ex-b2-r6",
          contextSnippet: null,
          prompt:
            "Which opening diplomatically acknowledges a reviewer before raising a scalability concern?",
          options: [
            "Your idea is wrong because it doesn't scale.",
            "I see where you're coming from—one trade-off to keep in mind is connection pool exhaustion under peak load.",
            "I am not agree because the pool will break.",
            "Actually, we must change this immediately.",
          ],
          correctIndex: 1,
          canDoDescriptor: "B2 Mediation — Diplomatic hedging in technical disagreement.",
        },
      ],
    },
    listening: {
      playbackRate: 1.05,
      contextLabel: "B2 Certification Audio — Incident & Scope Alignment (Max 2 Plays)",
      scriptLines: [
        {
          speaker: "PM",
          textEn: "Customer support is asking if we can include bulk CSV imports in Thursday's release.",
        },
        {
          speaker: "Engineer",
          textEn: "I see where you're coming from, especially with two enterprise accounts onboarding.",
        },
        {
          speaker: "Engineer",
          textEn: "However, adding bulk imports mid-sprint puts checkout stability at risk because large files need background streaming.",
        },
        {
          speaker: "Engineer",
          textEn: "We can hit Thursday if we ship single-row imports now and defer bulk streaming to next Tuesday.",
        },
      ],
      questions: [
        {
          id: "ex-b2-l1",
          prompt: "Why is customer support requesting bulk CSV imports quickly?",
          options: [
            "Because single-row imports are broken.",
            "Because two enterprise accounts are onboarding.",
            "Because the database is running out of disk space.",
          ],
          correctIndex: 1,
        },
        {
          id: "ex-b2-l2",
          prompt: "What technical constraint makes bulk imports risky mid-sprint?",
          options: [
            "CSV parsing is not supported in Node.js.",
            "Large files require background streaming to avoid risking checkout stability.",
            "Enterprise users don't have login permissions yet.",
          ],
          correctIndex: 1,
        },
        {
          id: "ex-b2-l3",
          prompt: "What concrete compromise does the engineer propose?",
          options: [
            "Delay the entire release until next month.",
            "Ship single-row imports Thursday and defer bulk streaming to next Tuesday.",
            "Drop checkout testing to finish bulk imports faster.",
          ],
          correctIndex: 1,
        },
      ],
      dictationTarget:
        "We can hit Thursday if we ship single-row imports now and defer bulk streaming to next Tuesday.",
    },
    writing: {
      scenarioTitle: "Diplomatic PR Trade-Off & Risk Memo (No Scaffolding)",
      prompt:
        "A Staff Engineer wants you to rewrite a synchronous email call inside your webhook handler into a full distributed queue before merging today's hotfix. Write an 80–130 word English response validating their reliability concern, outlining the immediate risk of delaying the hotfix, and proposing a pragmatic two-step rollout.",
      minWords: 65,
      recommendedMinutes: 5,
      rubricFocus:
        "B2 Vantage standard: fluent diplomatic register, clear argumentation of trade-offs, precise engineering vocabulary, strong cohesion.",
    },
    speaking: {
      scenarioTitle: "60-Second Incident Triage & Architecture Trade-Off",
      prompt:
        "Speak for 60 seconds: Checkout 502s spiked to 3% right after a release and the database pool is saturated at 50/50. Walk your team through your mitigation-first plan, your top root-cause hypothesis, and one safeguard to prevent recurrence.",
      targetSeconds: 60,
      minWords: 60,
      rubricFocus:
        "B2 Oral Fluency: spontaneous structured speech with low filler density, accurate modal/conditional structures, crisp operational framing.",
    },
  },
  C1: {
    fromLevel: "B2",
    targetLevel: "C1",
    cefrStageName: "Effective Operational Proficiency — Senior / Staff Communication",
    durationMinutes: 15,
    canDoSummary:
      "Lead with Bottom Line Up Front (BLUF), deliver quantified STAR narratives, apply nuanced diplomatic hedging, and align cross-functional leadership.",
    reading: {
      items: [
        {
          id: "ex-c1-r1",
          contextSnippet:
            "Staff RFC: 'TL;DR: Partitioning webhook queues cuts p99 latency by 60% and isolates noisy tenants, at the cost of relaxing strict FIFO ordering—requiring consumer idempotency prior to flag rollout.'",
          prompt: "Which statement accurately captures the RFC's non-negotiable rollout gate?",
          options: [
            "Strict FIFO ordering must be preserved across all partitions.",
            "Consumers must enforce idempotency before enabling the feature flag.",
            "Noisy tenants will be migrated to a separate cloud provider.",
            "p99 latency must drop to zero before rollout.",
          ],
          correctIndex: 1,
          canDoDescriptor: "C1 Reading — Extract dense architectural constraints accurately.",
        },
        {
          id: "ex-c1-r2",
          contextSnippet: null,
          prompt:
            "Choose the sharpest Staff-level contrastive framing during a heated architecture review:",
          options: [
            "I don't like this idea because it adds latency and feels messy.",
            "My main concern isn't the extra 15ms hop—it's noisy-neighbor pool exhaustion during peak batch imports.",
            "Latency is bad and also pool exhaustion is bad too.",
            "Maybe we shouldn't do this unless everybody agrees completely.",
          ],
          correctIndex: 1,
          canDoDescriptor: "C1 Discourse — Contrastive precision ('My main concern isn't A—it's B').",
        },
        {
          id: "ex-c1-r3",
          contextSnippet: null,
          prompt:
            "Which closing drives async 'lazy consensus' cleanly across US and EU time zones?",
          options: [
            "Please everyone reply yes or no whenever you can so we can maybe start.",
            "Unless there are strong objections by Thursday EOD UTC, we'll proceed with Option A behind a 10% canary.",
            "I already decided Option A so don't complain later.",
            "Wait until next week's meeting to talk about this again.",
          ],
          correctIndex: 1,
          canDoDescriptor: "C1 Pragmatics — Async decision velocity with explicit objection window.",
        },
        {
          id: "ex-c1-r4",
          contextSnippet: null,
          prompt:
            "Which STAR interview sentence demonstrates the highest senior ownership and precision?",
          options: [
            "We had lots of bugs and worked really hard to make the site much faster.",
            "I profiled the hot checkout path, replaced per-row lookups with a composite-indexed batch query, and cut p95 latency from 1.9s to 280ms.",
            "The team decided to optimize the database and the manager was pleased.",
            "I tried to improve performance and it went down by a good amount.",
          ],
          correctIndex: 1,
          canDoDescriptor: "C1 Production — Quantified individual ownership & lexical precision.",
        },
        {
          id: "ex-c1-r5",
          contextSnippet: null,
          prompt:
            "Identify the sentence using formal inversion or nuanced concession accurately:",
          options: [
            "Not only the migration reduced costs, it also simplified auth.",
            "Not only did the migration cut database costs by 35%, it also eliminated cross-tenant leakage risks.",
            "Despite it was complex, the rollout succeeded cleanly.",
            "Although the tight deadline, we shipped zero regressions.",
          ],
          correctIndex: 1,
          canDoDescriptor: "C1 Syntax — Negative inversion ('Not only did...') & concession clauses.",
        },
        {
          id: "ex-c1-r6",
          contextSnippet: null,
          prompt:
            "What does 'burying the lede' mean in executive engineering writing?",
          options: [
            "Archiving deprecated database migrations.",
            "Hiding the core recommendation or impact at the bottom behind lengthy background.",
            "Hiding API keys inside environment variables.",
            "Deferring low-priority Jira tickets.",
          ],
          correctIndex: 1,
          canDoDescriptor: "C1 Register — Executive BLUF meta-communication.",
        },
      ],
    },
    listening: {
      playbackRate: 1.1,
      contextLabel: "C1 Certification Audio — VP & Staff Architecture Alignment (Max 2 Plays)",
      scriptLines: [
        {
          speaker: "Staff Eng",
          textEn: "Bottom line up front: moving rate-limiting into a SECURITY DEFINER Postgres RPC closes client tampering with zero extra infrastructure.",
        },
        {
          speaker: "VP Eng",
          textEn: "I'm aligned on avoiding a new Redis cluster for now. My main concern isn't lock contention—it's ensuring no client can inflate their own quota arguments.",
        },
        {
          speaker: "Staff Eng",
          textEn: "We clamp limits inside SQL and enforce a global thousand-request circuit breaker. Unless there are objections by EOD, we'll ship migration six tonight.",
        },
      ],
      questions: [
        {
          id: "ex-c1-l1",
          prompt: "Why does the VP favor the Postgres RPC approach right now?",
          options: [
            "Because it avoids provisioning a new Redis cluster.",
            "Because Redis does not support rate limiting.",
            "Because SQL queries are always faster than in-memory caches.",
          ],
          correctIndex: 0,
        },
        {
          id: "ex-c1-l2",
          prompt: "What is the VP's primary security concern?",
          options: [
            "Row-level lock contention under heavy traffic.",
            "Clients passing inflated quota arguments directly to the RPC.",
            "Migration downtime during peak hours.",
          ],
          correctIndex: 1,
        },
        {
          id: "ex-c1-l3",
          prompt: "How does the Staff Engineer mitigate that concern?",
          options: [
            "By trusting frontend Zod validation only.",
            "By clamping limits inside SQL plus enforcing a global 1,000-request circuit breaker.",
            "By requiring manual admin approval for every request.",
          ],
          correctIndex: 1,
        },
      ],
      dictationTarget:
        "My main concern isn't lock contention, it's ensuring no client can inflate their own quota arguments.",
    },
    writing: {
      scenarioTitle: "Staff Mini-RFC (BLUF + Second-Order Trade-Offs)",
      prompt:
        "Write a crisp 100–160 word Mini-RFC proposing a migration from synchronous third-party API calls to an async job queue. You must lead with BLUF, explicitly state two concrete trade-offs, specify a measurable success gate, and close with an async lazy-consensus decision deadline.",
      minWords: 80,
      recommendedMinutes: 5,
      rubricFocus:
        "C1 Advanced standard: executive BLUF structure, precise idiomatic lexis, nuanced hedging, complex syntax with near-zero grammatical errors.",
    },
    speaking: {
      scenarioTitle: "60-Second Quantified STAR Leadership Narrative",
      prompt:
        "Speak for 60 seconds answering a Staff-level behavioral prompt: describe a high-stakes technical disagreement where you had incomplete data. State the situation in one sentence, highlight your exact analytical/alignment actions, and close with measurable impact.",
      targetSeconds: 60,
      minWords: 75,
      rubricFocus:
        "C1 Spoken Proficiency: fluid, well-paced executive delivery, natural rhetorical signposting, quantified impact, minimal hesitation crutches.",
    },
  },
  C2: {
    fromLevel: "C1",
    targetLevel: "C2",
    cefrStageName: "Mastery — Principal / Executive Global Precision",
    durationMinutes: 15,
    canDoSummary:
      "Demonstrate effortless lexical precision, subtle rhetorical diplomacy under high-stakes scrutiny, and seamless comprehension of rapid nuanced discourse.",
    reading: {
      items: [
        {
          id: "ex-c2-r1",
          contextSnippet:
            "Postmortem Summary: 'While the immediate trigger was an unindexed cascade delete, the systemic failure stemmed from treating backwards-compatible schema linting as advisory rather than release-blocking.'",
          prompt: "What does the author identify as the deeper systemic root cause?",
          options: [
            "A junior developer accidentally ran DELETE without WHERE.",
            "Schema linting checks were non-blocking rather than enforced as release gates.",
            "Postgres lacked support for cascade foreign keys.",
            "Production traffic unexpectedly doubled during maintenance.",
          ],
          correctIndex: 1,
          canDoDescriptor: "C2 Reading — Distinguish proximate triggers from systemic framing.",
        },
        {
          id: "ex-c2-r2",
          contextSnippet: null,
          prompt:
            "Choose the sentence exhibiting C2 syntactic control and subtle diplomatic precision:",
          options: [
            "Were we to decouple billing before Q3, we'd mitigate compliance blast radius without stalling core product velocity.",
            "If we would decouple billing before Q3, we mitigate compliance risk fast.",
            "Decoupling billing before Q3 makes us to avoid compliance problems.",
            "We should decouple billing before Q3 so nothing bad happens.",
          ],
          correctIndex: 0,
          canDoDescriptor: "C2 Syntax — Formal inverted conditional ('Were we to...').",
        },
        {
          id: "ex-c2-r3",
          contextSnippet: null,
          prompt:
            "Which phrase reframes sunk-cost attachment constructively during an executive review?",
          options: [
            "We wasted two months on this prototype so let's throw it away.",
            "The prototype gave us clarity on the bottleneck; sunsetting it now lets us double down on the architecture that actually meets our latency bar.",
            "Stop defending the prototype because it doesn't work.",
            "Let's keep the prototype even though it fails SLOs.",
          ],
          correctIndex: 1,
          canDoDescriptor: "C2 Executive Mediation — High-trust strategic reframing.",
        },
        {
          id: "ex-c2-r4",
          contextSnippet: null,
          prompt:
            "Select the sentence with exact collocation for subtle risk calibration:",
          options: [
            "This change carries a non-trivial migration burden that outweighs its marginal throughput gain.",
            "This change brings a very big migration problem more heavy than its small speed.",
            "This change makes a non-trivial migration cost bigger of the throughput.",
            "This change carries migration burden bigger than throughput.",
          ],
          correctIndex: 0,
          canDoDescriptor: "C2 Lexis — Precision collocations ('non-trivial', 'outweighs', 'marginal').",
        },
        {
          id: "ex-c2-r5",
          contextSnippet: null,
          prompt:
            "Identify the most precise blameless postmortem phrasing:",
          options: [
            "The on-call engineer made a careless mistake during failover.",
            "Our runbook lacked a pre-flight safeguard, making a manual failover error unnecessarily easy to trigger under stress.",
            "Someone forgot to check the flag and caused the outage.",
            "The outage happened because people weren't careful enough.",
          ],
          correctIndex: 1,
          canDoDescriptor: "C2 Pragmatics — Blameless systems-oriented accountability.",
        },
        {
          id: "ex-c2-r6",
          contextSnippet: null,
          prompt:
            "Choose the sentence using precise parallel structure:",
          options: [
            "The new pipeline lowers cold-start overhead, reduces memory pressure, and making deploys predictable.",
            "The new pipeline lowers cold-start overhead, reduces memory pressure, and makes rollbacks deterministic.",
            "The new pipeline is lowering cold starts, reduced memory, and deterministic rollbacks.",
            "The new pipeline lowers cold starts, less memory pressure, and predictable rollbacks.",
          ],
          correctIndex: 1,
          canDoDescriptor: "C2 Style — Crisp parallelism in executive prose.",
        },
      ],
    },
    listening: {
      playbackRate: 1.12,
      contextLabel: "C2 Certification Audio — Principal Architecture Pushback (Max 2 Plays)",
      scriptLines: [
        {
          speaker: "Principal",
          textEn: "Were we to split the monolith into six microservices ahead of product-market fit, we'd trade straightforward debugging for distributed coordination tax.",
        },
        {
          speaker: "CTO",
          textEn: "Fair challenge—so how do we keep domain boundaries clean without incurring that operational overhead prematurely?",
        },
        {
          speaker: "Principal",
          textEn: "Enforce modular boundaries and strict schema ownership inside one deployable unit first; only extract a service once independent scaling justifies the tax.",
        },
      ],
      questions: [
        {
          id: "ex-c2-l1",
          prompt: "What risk does the Principal Engineer warn against?",
          options: [
            "Monoliths cannot scale past 100 users.",
            "Taking on distributed coordination overhead before product-market fit justifies it.",
            "Modular boundaries slow down local builds.",
          ],
          correctIndex: 1,
        },
        {
          id: "ex-c2-l2",
          prompt: "What intermediate architecture does the Principal recommend?",
          options: [
            "A single deployable unit with enforced modular boundaries and strict schema ownership.",
            "Six serverless microservices with shared tables.",
            "Removing all schema ownership checks.",
          ],
          correctIndex: 0,
        },
        {
          id: "ex-c2-l3",
          prompt: "Under what condition should a service eventually be extracted?",
          options: [
            "As soon as a new engineer joins the team.",
            "Once independent scaling demands genuinely justify the operational tax.",
            "Every quarter on a fixed schedule.",
          ],
          correctIndex: 1,
        },
      ],
      dictationTarget:
        "Only extract a service once independent scaling justifies the tax.",
    },
    writing: {
      scenarioTitle: "Principal Blameless Postmortem & Architectural Strategy",
      prompt:
        "Write a 110–170 word Principal-level executive memo summarizing a 15-minute checkout outage caused by a non-blocking migration check. Distinguish proximate trigger from systemic root cause, maintain a 100% blameless tone, and outline two high-leverage structural safeguards with crisp parallelism.",
      minWords: 85,
      recommendedMinutes: 5,
      rubricFocus:
        "C2 Mastery standard: effortless nuance, exact technical/executive register, flawless syntax, persuasive synthesis.",
    },
    speaking: {
      scenarioTitle: "60-Second Executive Architectural Pushback",
      prompt:
        "Speak for 60 seconds advising a CTO who wants to split your core product into microservices right before a major launch. Acknowledge their long-term scaling vision, articulate the immediate coordination tax, and propose a pragmatic modular-monolith milestone.",
      targetSeconds: 60,
      minWords: 85,
      rubricFocus:
        "C2 Oral Mastery: natural idiomatic precision, seamless cadence, diplomatic authority, zero hesitation breakdown.",
    },
  },
};

/**
 * Projects a full server exam blueprint into a client-safe payload stripped of
 * `correctIndex` and `dictationTarget` (SEC-06).
 */
export function toClientExamBlueprint(
  blueprint: CefrExamBlueprint
): ClientCefrExamBlueprint {
  return {
    fromLevel: blueprint.fromLevel,
    targetLevel: blueprint.targetLevel,
    cefrStageName: blueprint.cefrStageName,
    durationMinutes: blueprint.durationMinutes,
    canDoSummary: blueprint.canDoSummary,
    reading: {
      items: blueprint.reading.items.map((item) => ({
        id: item.id,
        contextSnippet: item.contextSnippet,
        prompt: item.prompt,
        options: item.options,
        canDoDescriptor: item.canDoDescriptor,
      })),
    },
    listening: {
      playbackRate: blueprint.listening.playbackRate,
      contextLabel: blueprint.listening.contextLabel,
      scriptLines: blueprint.listening.scriptLines,
      questions: [
        {
          id: blueprint.listening.questions[0].id,
          prompt: blueprint.listening.questions[0].prompt,
          options: blueprint.listening.questions[0].options,
        },
        {
          id: blueprint.listening.questions[1].id,
          prompt: blueprint.listening.questions[1].prompt,
          options: blueprint.listening.questions[1].options,
        },
        {
          id: blueprint.listening.questions[2].id,
          prompt: blueprint.listening.questions[2].prompt,
          options: blueprint.listening.questions[2].options,
        },
      ],
    },
    writing: blueprint.writing,
    speaking: blueprint.speaking,
  };
}

export function getPromotionTargetForLevel(
  current: CefrLevel
): PromotableCefrTarget | null {
  switch (current) {
    case "A1":
      return "A2";
    case "A2":
      return "B1";
    case "B1":
      return "B2";
    case "B2":
      return "C1";
    case "C1":
      return "C2";
    case "C2":
      return null;
  }
}

export function evaluateExamEligibility(params: {
  currentLevel: CefrLevel;
  distinctPracticeDates: ReadonlySet<string>;
  completedLearnSlugs: ReadonlySet<string>;
  approvedListeningSlugs: ReadonlySet<string>;
  completedSessionsCount: number;
  averageSessionScore: number | null;
  vaultReviewedOrMasteredCount: number;
  activeCooldownUntilIso: string | null;
  nowMs?: number;
}): ExamEligibilitySummary {
  const targetLevel = getPromotionTargetForLevel(params.currentLevel);
  const nowMs = params.nowMs ?? Date.now();

  if (!targetLevel) {
    return {
      canStartExam: false,
      targetLevel: null,
      gatesPassedCount: 5,
      totalGatesCount: 5,
      gates: [],
      cooldownUntilIso: null,
      cooldownActive: false,
    };
  }

  // Gate 1: >= 5 distinct calendar days of real activity
  const daysCount = params.distinctPracticeDates.size;
  const gate1Passed = daysCount >= EXAM_POLICY.minDistinctPracticeDays;

  // Gate 2: All `/learn` units matching the current CEFR band
  const requiredLearnUnits = FOUNDATION_UNITS.filter(
    (u) => u.cefrBand === params.currentLevel
  );
  const doneLearnCount = requiredLearnUnits.filter((u) =>
    params.completedLearnSlugs.has(u.slug)
  ).length;
  const gate2Passed =
    requiredLearnUnits.length === 0 ||
    doneLearnCount >= requiredLearnUnits.length;

  // Gate 3: All `/listening` clips matching the current CEFR band approved >= 75%
  const requiredListening = LISTENING_CLIPS.filter(
    (c) => c.cefrBand === params.currentLevel
  );
  const doneListeningCount = requiredListening.filter((c) =>
    params.approvedListeningSlugs.has(c.lessonSlug)
  ).length;
  const gate3Passed =
    requiredListening.length === 0 ||
    doneListeningCount >= requiredListening.length;

  // Gate 4: >= 4 completed practice sessions with average score >= 72
  const avg = params.averageSessionScore ?? 0;
  const gate4Passed =
    params.completedSessionsCount >= EXAM_POLICY.minCompletedSessions &&
    avg >= EXAM_POLICY.minAverageSessionScore;

  // Gate 5: >= 3 active SM-2 reviews or mastered Error Vault patterns
  const gate5Passed =
    params.vaultReviewedOrMasteredCount >=
    EXAM_POLICY.minVaultReviewsOrMastered;

  const gates: MasteryGateStatus[] = [
    {
      id: "practice_days",
      label: "Distributed Practice Days",
      currentValue: `${daysCount} day${daysCount === 1 ? "" : "s"}`,
      targetValue: `${EXAM_POLICY.minDistinctPracticeDays} distinct days`,
      passed: gate1Passed,
      actionHref: "/dashboard",
      actionLabel: "Daily Mission",
    },
    {
      id: "curriculum_units",
      label: `${params.currentLevel} Guided Path Units`,
      currentValue: `${doneLearnCount}/${requiredLearnUnits.length} units`,
      targetValue: `All ${requiredLearnUnits.length} ${params.currentLevel} units`,
      passed: gate2Passed,
      actionHref: "/learn",
      actionLabel: "Open /learn",
    },
    {
      id: "listening_clips",
      label: `${params.currentLevel} Listening Calls (≥ 75%)`,
      currentValue: `${doneListeningCount}/${requiredListening.length} calls`,
      targetValue: `All ${requiredListening.length} ${params.currentLevel} calls`,
      passed: gate3Passed,
      actionHref: "/listening",
      actionLabel: "Open /listening",
    },
    {
      id: "practice_sessions",
      label: "Live Output Sessions & Quality",
      currentValue: `${params.completedSessionsCount} sessions (avg ${params.averageSessionScore ?? "—"}/100)`,
      targetValue: `${EXAM_POLICY.minCompletedSessions}+ sessions & avg ≥ ${EXAM_POLICY.minAverageSessionScore}`,
      passed: gate4Passed,
      actionHref: "/simulator",
      actionLabel: "Open Simulator",
    },
    {
      id: "vault_mastery",
      label: "Spaced Repetition Consolidation",
      currentValue: `${params.vaultReviewedOrMasteredCount} reviews/mastered`,
      targetValue: `${EXAM_POLICY.minVaultReviewsOrMastered}+ SM-2 reviews`,
      passed: gate5Passed,
      actionHref: "/vault",
      actionLabel: "Open Error Vault",
    },
  ];

  const gatesPassedCount = gates.filter((g) => g.passed).length;
  const cooldownMs = params.activeCooldownUntilIso
    ? Date.parse(params.activeCooldownUntilIso)
    : Number.NaN;
  const cooldownActive = Number.isFinite(cooldownMs) && cooldownMs > nowMs;

  return {
    canStartExam: gatesPassedCount === gates.length && !cooldownActive,
    targetLevel,
    gatesPassedCount,
    totalGatesCount: gates.length,
    gates,
    cooldownUntilIso: cooldownActive ? params.activeCooldownUntilIso : null,
    cooldownActive,
  };
}

export function scoreExamReadingSection(
  blueprint: CefrExamBlueprint,
  selectedIndices: readonly (number | null | undefined)[]
): { score: number; correctCount: number; totalCount: number } {
  const totalCount = blueprint.reading.items.length;
  let correctCount = 0;

  blueprint.reading.items.forEach((item, idx) => {
    if (selectedIndices[idx] === item.correctIndex) {
      correctCount += 1;
    }
  });

  const score =
    totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
  return { score, correctCount, totalCount };
}

export function scoreExamListeningSection(
  blueprint: CefrExamBlueprint,
  selectedIndices: readonly (number | null | undefined)[],
  dictationText: string
): {
  score: number;
  mcqCorrectCount: number;
  mcqTotalCount: number;
  dictationAccuracy: number;
} {
  const mcqTotalCount = blueprint.listening.questions.length;
  let mcqCorrectCount = 0;

  blueprint.listening.questions.forEach((q, idx) => {
    if (selectedIndices[idx] === q.correctIndex) {
      mcqCorrectCount += 1;
    }
  });

  const mcqScore =
    mcqTotalCount > 0 ? (mcqCorrectCount / mcqTotalCount) * 100 : 0;
  const dict = scoreListeningDictation(
    blueprint.listening.dictationTarget,
    dictationText
  );

  // 65% comprehension MCQs + 35% key-line spoken dictation
  const score = Math.round(mcqScore * 0.65 + dict.accuracyPercent * 0.35);

  return {
    score,
    mcqCorrectCount,
    mcqTotalCount,
    dictationAccuracy: dict.accuracyPercent,
  };
}

/**
 * Maps a promotion exam score (0-100) onto the official EF SET 0-100 continuous scale
 * anchored at the target CEFR band's cut-score boundary.
 */
export function mapExamScoreToEfSetScale(
  fromLevel: CefrLevel,
  targetLevel: PromotableCefrTarget,
  overallScore: number,
  passed: boolean
): number {
  const clamped = Math.max(0, Math.min(100, Math.round(overallScore)));
  const fromRange = EF_SET_BAND_RANGES[fromLevel];
  const targetRange = EF_SET_BAND_RANGES[targetLevel];

  if (passed) {
    // Score 75..100 maps smoothly across targetRange.min .. targetRange.max
    const ratio = Math.max(0, Math.min(1, (clamped - 75) / 25));
    return Math.round(
      targetRange.min + ratio * (targetRange.max - targetRange.min)
    );
  }

  // Not yet certified at targetLevel -> remains inside fromLevel band
  const ratio = Math.max(0, Math.min(1, clamped / 75));
  return Math.round(fromRange.min + ratio * (fromRange.max - fromRange.min));
}

/**
 * Non-compensatory CEFR evaluation: passing requires BOTH overall >= 75 AND
 * clearing every individual skill floor (Reading >= 70, Listening/Writing/Speaking >= 65).
 */
export function evaluateNonCompensatoryExamResult(params: {
  fromLevel: CefrLevel;
  targetLevel: PromotableCefrTarget;
  readingScore: number;
  listeningScore: number;
  writingScore: number;
  speakingScore: number;
}): NonCompensatoryExamVerdict {
  const r = Math.max(0, Math.min(100, Math.round(params.readingScore)));
  const l = Math.max(0, Math.min(100, Math.round(params.listeningScore)));
  const w = Math.max(0, Math.min(100, Math.round(params.writingScore)));
  const s = Math.max(0, Math.min(100, Math.round(params.speakingScore)));

  const overallScore = Math.round((r + l + w + s) / 4);
  const blockingSkills: (
    | "reading"
    | "listening"
    | "writing"
    | "speaking"
    | "overall"
  )[] = [];

  if (r < EXAM_POLICY.cutScores.reading) blockingSkills.push("reading");
  if (l < EXAM_POLICY.cutScores.listening) blockingSkills.push("listening");
  if (w < EXAM_POLICY.cutScores.writing) blockingSkills.push("writing");
  if (s < EXAM_POLICY.cutScores.speaking) blockingSkills.push("speaking");
  if (overallScore < EXAM_POLICY.cutScores.overall) {
    blockingSkills.push("overall");
  }

  const passed = blockingSkills.length === 0;
  const efSetEquivalent = mapExamScoreToEfSetScale(
    params.fromLevel,
    params.targetLevel,
    overallScore,
    passed
  );

  return {
    overallScore,
    passed,
    blockingSkills,
    efSetEquivalent,
    skillProfile: {
      reading: {
        score: r,
        floor: EXAM_POLICY.cutScores.reading,
        metFloor: r >= EXAM_POLICY.cutScores.reading,
        achievedLevelLabel:
          r >= EXAM_POLICY.cutScores.reading
            ? params.targetLevel
            : params.fromLevel,
        remediationHref: "/learn",
      },
      listening: {
        score: l,
        floor: EXAM_POLICY.cutScores.listening,
        metFloor: l >= EXAM_POLICY.cutScores.listening,
        achievedLevelLabel:
          l >= EXAM_POLICY.cutScores.listening
            ? params.targetLevel
            : params.fromLevel,
        remediationHref: "/listening",
      },
      writing: {
        score: w,
        floor: EXAM_POLICY.cutScores.writing,
        metFloor: w >= EXAM_POLICY.cutScores.writing,
        achievedLevelLabel:
          w >= EXAM_POLICY.cutScores.writing
            ? params.targetLevel
            : params.fromLevel,
        remediationHref: "/async-lab",
      },
      speaking: {
        score: s,
        floor: EXAM_POLICY.cutScores.speaking,
        metFloor: s >= EXAM_POLICY.cutScores.speaking,
        achievedLevelLabel:
          s >= EXAM_POLICY.cutScores.speaking
            ? params.targetLevel
            : params.fromLevel,
        remediationHref: "/speaking",
      },
    },
  };
}
