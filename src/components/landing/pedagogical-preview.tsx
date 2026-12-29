"use client";

import * as React from "react";
import {
  BrainCircuit,
  Lightbulb,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CopyPhraseButton } from "@/components/ui/copy-phrase-button";
import { TtsPlayButton } from "@/components/speech/tts-play-button";

const SAMPLE_LEARNER_INPUT =
  "Actually I had a compromise with QA and didn't finished the payment webhook PR. Change the database schema in your branch because it breaks my test.";

interface PreviewBandSpec {
  id: "A1" | "B2" | "C1";
  tabLabel: string;
  bandBadge: string;
  ttsSpeed: number;
  languagePolicy: string;
  rewrittenOutput: string;
  coachHeading: string;
  coachExplanation: string;
  highlightsTitle: string;
  highlights: { label: string; detail: string }[];
  vaultExtraction: {
    category: string;
    patternKey: string;
    before: string;
    after: string;
    schedule: string;
  };
}

const PREVIEW_SPECS: readonly PreviewBandSpec[] = [
  {
    id: "A1",
    tabLabel: "A1 • Foundation (ES Scaffolding)",
    bandBadge: "Foundation & Scaffolding • Spanish Support ON",
    ttsSpeed: 0.85,
    languagePolicy: "Explanations in Spanish • Sentence Starters • 0.85x TTS",
    rewrittenOutput:
      "Today I had a meeting with QA, so I didn't finish the payment webhook PR yet. Could we check the database schema in your branch? My local test is failing.",
    coachHeading: "Corrección Bilingüe y Andamiaje (Español Claro)",
    coachExplanation:
      "¡Muy buen intento comunicando tu bloqueo! Dos ajustes clave: 1) Después del auxiliar 'didn't', el verbo principal siempre va en infinitivo ('didn't finish', no 'finished'). 2) Para pedir un cambio a un compañero, usá una pregunta amable ('Could we check...?') en lugar de una orden directa.",
    highlightsTitle: "Sentence Starters & Keyword Bank Injected for Next Turn",
    highlights: [
      {
        label: "Starter 1",
        detail: '"Yesterday I worked on..., but I didn\'t finish... yet."',
      },
      {
        label: "Starter 2",
        detail: '"Could you help me check why my test is failing?"',
      },
      {
        label: "Keyword Bank",
        detail: "meeting = reunión • branch = rama Git • failing = fallando",
      },
    ],
    vaultExtraction: {
      category: "Grammar & Tense",
      patternKey: "past_simple_negative_didnt_infinitive",
      before: "didn't finished the payment webhook PR",
      after: "didn't finish the payment webhook PR",
      schedule: "SM-2 Queued • Active Cloze (+1d • EF 2.50)",
    },
  },
  {
    id: "B2",
    tabLabel: "B2 • Remote Team Readiness",
    bandBadge: "Remote Work Readiness • 100% English Immersion",
    ttsSpeed: 1.0,
    languagePolicy: "100% English • Hispanic False-Friend Elimination • 1.00x TTS",
    rewrittenOutput:
      "Quick update: I was in a QA sync earlier and haven't wrapped up the payment webhook PR yet. Could we align on the schema change in your branch? It's currently breaking my integration test.",
    coachHeading: "Functional Fluency & False-Friend Diagnostics",
    coachExplanation:
      "Watch out for two classic Hispanic false friends: 'Actually' means 'in fact' (use 'Currently' or 'Quick update'), and 'compromise' means a mutual concession (use 'commitment' or 'QA sync'). Switching from Past Simple to Present Perfect ('haven't wrapped up... yet') also signals an ongoing sprint task accurately.",
    highlightsTitle: "Detected False Friends & Tense Upgrades",
    highlights: [
      {
        label: 'False Friend #1 ("Actually")',
        detail: 'Replaced with "currently / quick update" (≠ actualmente).',
      },
      {
        label: 'False Friend #2 ("compromise")',
        detail: 'Replaced with "QA sync / commitment" (≠ compromiso).',
      },
      {
        label: "Status Tense Contrast",
        detail: '"didn\'t finished" → "haven\'t wrapped up yet" (Present Perfect).',
      },
    ],
    vaultExtraction: {
      category: "False Friend",
      patternKey: "false_friend_compromise_vs_commitment",
      before: "I had a compromise with QA",
      after: "I had a commitment / sync with QA",
      schedule: "SM-2 Queued • Error Refactor (+1d • EF 2.50)",
    },
  },
  {
    id: "C1",
    tabLabel: "C1 • Senior Global Register",
    bandBadge: "Senior Global Communication • Diplomatic Hedging",
    ttsSpeed: 1.05,
    languagePolicy: "Staff/Principal Register • Diplomatic Hedging • Zero Scaffolding",
    rewrittenOutput:
      "Heads-up: QA sign-off took priority this morning, so the payment webhook PR will land by EOD. One quick flag on your branch—the latest schema migration seems to be breaking our webhook test fixture. Open to pairing for 5 mins to see whether we adjust the fixture or gate the column change?",
    coachHeading: "Executive Synthesis & Diplomatic Code-Review Hedging",
    coachExplanation:
      "At a Senior/Staff bar in US/EU distributed teams, lead with the delivery ETA ('will land by EOD') rather than excuses, and replace imperative commands ('Change the schema...') with collaborative hedging ('seems to be breaking...', 'Open to pairing to see whether...'). This preserves psychological safety while unblocking fast.",
    highlightsTitle: "Executive & Diplomatic Register Deltas",
    highlights: [
      {
        label: "Top-Down Delivery Signal",
        detail: 'Frames concrete impact & new ETA ("will land by EOD") upfront.',
      },
      {
        label: "Collaborative Hedging",
        detail:
          '"Change the database schema..." → "seems to be breaking... see whether we adjust..."',
      },
      {
        label: "Actionable Unblock Proposal",
        detail: "Proposes a bounded 5-minute pair check with two concrete options.",
      },
    ],
    vaultExtraction: {
      category: "Natural Phrasing",
      patternKey: "diplomatic_hedging_schema_conflict",
      before: "Change the database schema in your branch because it breaks my test.",
      after:
        "The latest schema migration seems to be breaking our test fixture—open to aligning on whether we update the fixture or gate the change?",
      schedule: "SM-2 Queued • Context Production (+1d • EF 2.50)",
    },
  },
];

export function PedagogicalPreview() {
  return (
    <section
      aria-labelledby="live-preview-heading"
      className="mt-20 space-y-6"
    >
      <div className="mx-auto max-w-2xl text-center">
        <Badge variant="indigo" className="mb-2.5">
          Interactive Engine Demo • Zero Sign-Up Required
        </Badge>
        <h2
          id="live-preview-heading"
          className="text-2xl font-semibold tracking-tight sm:text-3xl"
        >
          Live Pedagogical Preview: Same Developer Input,{" "}
          <span className="text-primary">3 CEFR Calibration Matrices</span>
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground sm:text-sm">
          Click between <strong>A1</strong>, <strong>B2</strong>, and{" "}
          <strong>C1</strong> to inspect how DevSpeak adapts linguistic coaching,
          scaffolding, diplomatic register, and semantic Error Vault extraction
          from the exact same standup message.
        </p>
      </div>

      <Card className="border-border/80 bg-card/90 shadow-lg">
        <CardHeader className="border-b border-border/60 pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span className="font-mono text-[11px] uppercase tracking-wider text-primary">
              Raw Developer Input Sample
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px]">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              Isolated in &lt;user_linguistic_sample&gt; • Secrets scrubbed
            </span>
          </div>
          <p className="mt-2 rounded-lg border border-border/80 bg-background/70 p-3.5 font-mono text-xs leading-relaxed text-zinc-200 sm:text-sm">
            &ldquo;{SAMPLE_LEARNER_INPUT}&rdquo;
          </p>
        </CardHeader>

        <CardContent className="pt-5">
          <Tabs defaultValue="B2">
            <TabsList className="grid h-auto w-full grid-cols-1 gap-1 sm:grid-cols-3">
              {PREVIEW_SPECS.map((spec) => (
                <TabsTrigger
                  key={spec.id}
                  value={spec.id}
                  className="py-2 text-xs font-medium"
                >
                  {spec.tabLabel}
                </TabsTrigger>
              ))}
            </TabsList>

            {PREVIEW_SPECS.map((spec) => (
              <TabsContent
                key={spec.id}
                value={spec.id}
                className="mt-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/70 bg-background/50 px-3.5 py-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant={
                        spec.id === "A1"
                          ? "emerald"
                          : spec.id === "B2"
                            ? "indigo"
                            : "amber"
                      }
                    >
                      CEFR {spec.id}
                    </Badge>
                    <span className="font-medium text-foreground">
                      {spec.bandBadge}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {spec.languagePolicy}
                  </span>
                </div>

                {/* Rewritten Output */}
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                      <Sparkles className="h-3.5 w-3.5" />
                      Calibrated {spec.id} Engineering Phrasing
                    </span>
                    <div className="flex items-center gap-1">
                      <TtsPlayButton
                        text={spec.rewrittenOutput}
                        speed={spec.ttsSpeed}
                        label="Hear"
                      />
                      <CopyPhraseButton text={spec.rewrittenOutput} />
                    </div>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-emerald-100 sm:text-sm">
                    &ldquo;{spec.rewrittenOutput}&rdquo;
                  </p>
                </div>

                {/* Coaching + Band-specific Scaffolding/Deltas */}
                <div className="grid gap-4 lg:grid-cols-2">
                  <div className="rounded-xl border border-border/70 bg-background/60 p-4 text-xs">
                    <div className="flex items-center gap-1.5 font-semibold text-foreground">
                      <Lightbulb className="h-3.5 w-3.5 text-primary" />
                      <span>{spec.coachHeading}</span>
                    </div>
                    <p className="mt-2 leading-relaxed text-muted-foreground">
                      {spec.coachExplanation}
                    </p>

                    <div className="mt-3.5 space-y-2 border-t border-border/50 pt-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {spec.highlightsTitle}
                      </p>
                      {spec.highlights.map((h, i) => (
                        <div
                          key={i}
                          className="rounded-md border border-border/60 bg-card/70 px-2.5 py-1.5"
                        >
                          <span className="font-semibold text-foreground">
                            {h.label}:
                          </span>{" "}
                          <span className="text-muted-foreground">
                            {h.detail}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Semantic Error Vault Auto-Capture Card */}
                  <Card className="border-border/70 bg-background/60">
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between">
                        <CardTitle className="flex items-center gap-1.5 text-xs font-semibold">
                          <BrainCircuit className="h-4 w-4 text-emerald-400" />
                          Auto-Captured to Semantic Error Vault
                        </CardTitle>
                        <Badge variant="amber" className="text-[10px]">
                          {spec.vaultExtraction.category}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3 text-xs">
                      <div className="rounded-md border border-border/60 bg-card/80 px-2.5 py-1.5 font-mono text-[11px] text-muted-foreground">
                        pattern_key:{" "}
                        <span className="text-primary">
                          {spec.vaultExtraction.patternKey}
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        <p className="rounded border border-red-500/20 bg-red-500/5 px-2.5 py-1.5 text-red-300/90 line-through">
                          {spec.vaultExtraction.before}
                        </p>
                        <p className="rounded border border-emerald-500/25 bg-emerald-500/5 px-2.5 py-1.5 font-medium text-emerald-200">
                          {spec.vaultExtraction.after}
                        </p>
                      </div>

                      <div className="flex items-center justify-between border-t border-border/50 pt-2 font-mono text-[11px] text-muted-foreground">
                        <span>SHA-256 Deduplicated</span>
                        <span className="text-emerald-300">
                          {spec.vaultExtraction.schedule}
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>
            ))}
          </Tabs>
        </CardContent>
      </Card>
    </section>
  );
}
