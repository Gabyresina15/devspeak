"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookmarkCheck,
  BookmarkPlus,
  BookOpen,
  BrainCircuit,
  CheckCircle2,
  Clock,
  Loader2,
  RotateCcw,
  Sparkles,
  Wrench,
} from "lucide-react";
import type { CefrLevel, DevRole } from "@/types/database";
import {
  buildUnitPretestChallenge,
  evaluateFoundationDrill,
  getRecommendedNextClientUnit,
  type ClientFoundationDrill,
  type ClientFoundationUnit,
  type FoundationDrill,
} from "@/lib/learn/types";
import {
  getRoleTrackLabel,
  ROLE_CONTEXT_LEXICON,
  type DynamicVaultMicroLesson,
} from "@/lib/learn/remediation";
import type { EngagementRewardSummary } from "@/lib/engagement/service";
import { TtsPlayButton } from "@/components/speech/tts-play-button";
import { CopyPhraseButton } from "@/components/ui/copy-phrase-button";
import { RewardToast } from "@/components/pedagogy/reward-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

export interface CompletedUnitRecord {
  unitSlug: string;
  drillScore: number;
  attemptsCount: number;
}

interface LearnWorkspaceProps {
  cefrLevel: CefrLevel;
  devRole: DevRole;
  spanishSupport: boolean;
  ttsSpeed: number;
  units: readonly ClientFoundationUnit[];
  initialCompletions: CompletedUnitRecord[];
  vaultMicroLessons: DynamicVaultMicroLesson[];
  initialUnitSlug?: string | null;
}

type LessonStage = "briefing" | "dialogue" | "drills" | "bridge";
type VaultStage = "diagnosis" | "drills" | "done";

const STAGE_ORDER: readonly {
  id: LessonStage;
  labelEn: string;
  labelEs: string;
}[] = [
  { id: "briefing", labelEn: "1. Key Rule", labelEs: "1. Regla clave" },
  { id: "dialogue", labelEn: "2. Real Audio", labelEs: "2. Diálogo real" },
  { id: "drills", labelEn: "3. Guided Practice", labelEs: "3. Práctica guiada" },
  { id: "bridge", labelEn: "4. Use It Live", labelEs: "4. Usar en vivo" },
];

export function LearnWorkspace({
  cefrLevel,
  devRole,
  spanishSupport,
  ttsSpeed,
  units,
  initialCompletions,
  vaultMicroLessons,
  initialUnitSlug,
}: LearnWorkspaceProps) {
  const router = useRouter();
  const useSpanish =
    spanishSupport || cefrLevel === "A1" || cefrLevel === "A2";

  const [completionsMap, setCompletionsMap] = React.useState<
    Record<string, CompletedUnitRecord>
  >(() => {
    const acc: Record<string, CompletedUnitRecord> = {};
    for (const item of initialCompletions) {
      acc[item.unitSlug] = item;
    }
    return acc;
  });

  const [activeUnitSlug, setActiveUnitSlug] = React.useState<string | null>(
    () => {
      if (initialUnitSlug && units.some((u) => u.slug === initialUnitSlug)) {
        return initialUnitSlug;
      }
      return null;
    }
  );
  const [stage, setStage] = React.useState<LessonStage>("briefing");
  const [pretestChoice, setPretestChoice] = React.useState<number | null>(null);
  const [pretestBypassed, setPretestBypassed] = React.useState<boolean>(false);

  // Dynamic Vault Remediation Micro-Lesson state
  const [activeVaultLessonId, setActiveVaultLessonId] = React.useState<
    string | null
  >(null);
  const [vaultStage, setVaultStage] = React.useState<VaultStage>("diagnosis");
  const [drilledVaultIds, setDrilledVaultIds] = React.useState<Set<string>>(
    new Set()
  );
  const [syncingVaultSrs, setSyncingVaultSrs] = React.useState<boolean>(false);

  // Shared interactive drill progression state (used by both Foundation Units and Vault Micro-Lessons)
  const [drillIdx, setDrillIdx] = React.useState<number>(0);
  const [selectedTokenIndices, setSelectedTokenIndices] = React.useState<
    number[]
  >([]);
  const [selectedChoice, setSelectedChoice] = React.useState<number | null>(
    null
  );
  const [filledText, setFilledText] = React.useState<string>("");
  const [drillChecked, setDrillChecked] = React.useState<{
    passed: boolean;
    expectedDisplay?: string;
    explanationEs?: string;
    explanationEn?: string;
  } | null>(null);
  const [checkingDrill, setCheckingDrill] = React.useState<boolean>(false);
  const [completedDrillSolutions, setCompletedDrillSolutions] = React.useState<
    {
      drillId: string;
      passed: boolean;
      expectedDisplay: string;
      explanationEs: string;
      explanationEn: string;
    }[]
  >([]);
  const [firstTryCorrectCount, setFirstTryCorrectCount] =
    React.useState<number>(0);
  const [firstAttemptSubmissions, setFirstAttemptSubmissions] = React.useState<
    Record<
      string,
      {
        assembledTokens?: string[];
        selectedOptionIndex?: number | null;
        filledText?: string;
      }
    >
  >({});
  const [attemptedCurrentDrill, setAttemptedCurrentDrill] =
    React.useState<boolean>(false);

  // Chunk saving & lesson completion state
  const [bandFilter, setBandFilter] = React.useState<"ALL" | CefrLevel>("ALL");
  const [savedPhrases, setSavedPhrases] = React.useState<Set<string>>(
    new Set()
  );
  const [savingPhrase, setSavingPhrase] = React.useState<string | null>(null);
  const [savingCompletion, setSavingCompletion] =
    React.useState<boolean>(false);
  const [latestReward, setLatestReward] =
    React.useState<EngagementRewardSummary | null>(null);

  const completedSlugsSet = React.useMemo(
    () => new Set(Object.keys(completionsMap)),
    [completionsMap]
  );

  const recommendedUnit = React.useMemo(
    () => getRecommendedNextClientUnit(units, completedSlugsSet, cefrLevel),
    [units, completedSlugsSet, cefrLevel]
  );

  const activeUnit: ClientFoundationUnit | null = React.useMemo(
    () => units.find((u) => u.slug === activeUnitSlug) ?? null,
    [units, activeUnitSlug]
  );

  const activeVaultLesson: DynamicVaultMicroLesson | null = React.useMemo(
    () =>
      vaultMicroLessons.find((v) => v.vaultItemId === activeVaultLessonId) ??
      null,
    [vaultMicroLessons, activeVaultLessonId]
  );

  const roleLexicon = ROLE_CONTEXT_LEXICON[devRole];

  function resetSingleDrillInputs() {
    setSelectedTokenIndices([]);
    setSelectedChoice(null);
    setFilledText("");
    setDrillChecked(null);
    setAttemptedCurrentDrill(false);
  }

  function openUnit(unit: ClientFoundationUnit) {
    setActiveVaultLessonId(null);
    setActiveUnitSlug(unit.slug);
    setStage("briefing");
    setPretestChoice(null);
    setPretestBypassed(Boolean(completionsMap[unit.slug]));
    setDrillIdx(0);
    resetSingleDrillInputs();
    setFirstTryCorrectCount(0);
    setFirstAttemptSubmissions({});
    setCompletedDrillSolutions([]);
  }

  function openVaultMicroLesson(lesson: DynamicVaultMicroLesson) {
    setActiveUnitSlug(null);
    setActiveVaultLessonId(lesson.vaultItemId);
    setVaultStage("diagnosis");
    setDrillIdx(0);
    resetSingleDrillInputs();
    setFirstTryCorrectCount(0);
    setFirstAttemptSubmissions({});
    setCompletedDrillSolutions([]);
  }

  async function handleSaveFormulaChunk(
    phrase: string,
    noteEs: string,
    band: CefrLevel
  ) {
    if (savedPhrases.has(phrase) || savingPhrase === phrase) return;
    setSavingPhrase(phrase);
    try {
      const response = await fetch("/api/chunks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chunkPhrase: phrase,
          usageContext: "Guided Foundations Curriculum",
          translationOrNote: noteEs,
          cefrTarget: band,
          sourceModule: null,
        }),
      });
      if (response.ok) {
        setSavedPhrases((prev) => new Set(prev).add(phrase));
      }
    } finally {
      setSavingPhrase(null);
    }
  }

  async function handleCheckCurrentDrill(
    drill: ClientFoundationDrill | FoundationDrill
  ) {
    const assembled =
      drill.type === "token_assembly"
        ? selectedTokenIndices.map((idx) => drill.availableTokens[idx] ?? "")
        : undefined;

    const submissionPayload = {
      assembledTokens: assembled,
      selectedOptionIndex: selectedChoice,
      filledText,
    };

    // Dynamic Vault micro-lessons are generated from the learner's own vault item
    // and re-graded server-side in /api/srs/review on completion.
    if ("explanationEs" in drill) {
      const evaluation = evaluateFoundationDrill(drill, submissionPayload);
      if (!attemptedCurrentDrill) {
        if (evaluation.passed) {
          setFirstTryCorrectCount((prev) => prev + 1);
        }
      }
      setAttemptedCurrentDrill(true);
      setDrillChecked({
        ...evaluation,
        explanationEs: drill.explanationEs,
        explanationEn: drill.explanationEn,
      });
      return;
    }

    if (!activeUnit) return;
    setCheckingDrill(true);
    try {
      const response = await fetch("/api/learn/check-drill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          unitSlug: activeUnit.slug,
          drillId: drill.id,
          submission: submissionPayload,
        }),
      });
      if (!response.ok) return;
      const evaluation = (await response.json()) as {
        passed: boolean;
      };

      if (!attemptedCurrentDrill) {
        setFirstAttemptSubmissions((prev) => ({
          ...prev,
          [drill.id]: submissionPayload,
        }));
        if (evaluation.passed) {
          setFirstTryCorrectCount((prev) => prev + 1);
        }
      }
      setAttemptedCurrentDrill(true);
      setDrillChecked({ passed: evaluation.passed });
    } finally {
      setCheckingDrill(false);
    }
  }

  async function handleAdvanceAfterUnitDrill(unit: ClientFoundationUnit) {
    if (drillIdx < unit.drills.length - 1) {
      setDrillIdx((prev) => prev + 1);
      resetSingleDrillInputs();
      return;
    }

    setStage("bridge");
    setSavingCompletion(true);

    try {
      const response = await fetch("/api/learn/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          unitSlug: unit.slug,
          drillSubmissions: firstAttemptSubmissions,
        }),
      });
      if (response.ok) {
        const payload = (await response.json()) as {
          completion?: { drill_score: number; attempts_count: number };
          gradedScore?: number;
          drillSolutions?: {
            drillId: string;
            passed: boolean;
            expectedDisplay: string;
            explanationEs: string;
            explanationEn: string;
          }[];
          reward?: EngagementRewardSummary;
        };
        if (payload.drillSolutions) {
          setCompletedDrillSolutions(payload.drillSolutions);
        }
        const serverScore =
          payload.completion?.drill_score ?? payload.gradedScore ?? 0;
        setCompletionsMap((prev) => {
          const existing = prev[unit.slug];
          return {
            ...prev,
            [unit.slug]: {
              unitSlug: unit.slug,
              drillScore: Math.max(existing?.drillScore ?? 0, serverScore),
              attemptsCount:
                payload.completion?.attempts_count ??
                (existing?.attemptsCount ?? 0) + 1,
            },
          };
        });
        if (payload.reward) {
          setLatestReward(payload.reward);
        }
        router.refresh();
      }
    } finally {
      setSavingCompletion(false);
    }
  }

  async function handleAdvanceAfterVaultDrill(lesson: DynamicVaultMicroLesson) {
    if (drillIdx < lesson.drills.length - 1) {
      setDrillIdx((prev) => prev + 1);
      resetSingleDrillInputs();
      return;
    }

    setVaultStage("done");
    setSyncingVaultSrs(true);
    try {
      const response = await fetch("/api/srs/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemId: lesson.vaultItemId,
          exerciseType: "rephrase_professional",
          promptShown: `Targeted micro-lesson remediation for "${lesson.originalPhrase}"`,
          userAnswer: lesson.correctedPhrase,
          usedHint: firstTryCorrectCount < lesson.drills.length,
        }),
      });
      if (response.ok) {
        const payload = (await response.json()) as {
          reward?: EngagementRewardSummary;
        };
        setDrilledVaultIds((prev) => new Set(prev).add(lesson.vaultItemId));
        if (payload.reward) {
          setLatestReward(payload.reward);
        }
        router.refresh();
      }
    } finally {
      setSyncingVaultSrs(false);
    }
  }

  function renderInteractiveDrillCard(
    activeDrill: ClientFoundationDrill | FoundationDrill,
    totalDrills: number,
    onBack: () => void,
    backLabel: string,
    onAdvance: () => void,
    finalLabel: string
  ) {
    const canCheckDrill =
      activeDrill.type === "token_assembly"
        ? selectedTokenIndices.length > 0
        : activeDrill.type === "trap_choice"
          ? selectedChoice !== null
          : filledText.trim().length > 0;

    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between text-xs">
          <span className="font-mono uppercase tracking-wider text-primary">
            Guided Exercise {drillIdx + 1} of {totalDrills}
          </span>
          <span className="font-mono text-muted-foreground">
            Zero AI quota used • Instant feedback
          </span>
        </div>

        <Progress
          value={Math.round(
            ((drillIdx + (drillChecked?.passed ? 1 : 0)) / totalDrills) * 100
          )}
          className="h-1.5"
        />

        <div className="space-y-5 rounded-xl border border-border/70 bg-card/45 p-5">
          {activeDrill.type === "token_assembly" && (
            <div className="space-y-4">
              <p className="text-sm font-medium leading-relaxed text-foreground">
                {useSpanish
                  ? activeDrill.instructionEs
                  : activeDrill.instructionEn}
              </p>

              <div className="min-h-14 rounded-lg border border-dashed border-border bg-background/60 p-3">
                {selectedTokenIndices.length === 0 ? (
                  <span className="text-xs text-muted-foreground">
                    Tap word blocks below in order...
                  </span>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedTokenIndices.map((tokenIdx, pos) => (
                      <button
                        key={`${tokenIdx}-${pos}`}
                        type="button"
                        disabled={Boolean(drillChecked?.passed)}
                        onClick={() => {
                          setDrillChecked(null);
                          setSelectedTokenIndices((prev) =>
                            prev.filter((_, i) => i !== pos)
                          );
                        }}
                        className="rounded-md border border-primary/40 bg-primary/15 px-2.5 py-1 font-mono text-xs font-medium text-foreground transition-colors hover:border-red-400/50"
                      >
                        {activeDrill.availableTokens[tokenIdx]}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {activeDrill.availableTokens.map((token, idx) => {
                  const alreadyPicked = selectedTokenIndices.includes(idx);
                  return (
                    <button
                      key={`${token}-${idx}`}
                      type="button"
                      disabled={alreadyPicked || Boolean(drillChecked?.passed)}
                      onClick={() => {
                        setDrillChecked(null);
                        setSelectedTokenIndices((prev) => [...prev, idx]);
                      }}
                      className={cn(
                        "rounded-md border px-3 py-1.5 font-mono text-xs transition-all",
                        alreadyPicked
                          ? "border-border/30 bg-white/[0.02] text-muted-foreground/30"
                          : "border-border/80 bg-background hover:border-primary/50 hover:text-foreground"
                      )}
                    >
                      {token}
                    </button>
                  );
                })}
              </div>

              {selectedTokenIndices.length > 0 && !drillChecked?.passed && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTokenIndices([]);
                    setDrillChecked(null);
                  }}
                  className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                >
                  <RotateCcw className="h-3 w-3" />
                  Clear blocks
                </button>
              )}
            </div>
          )}

          {activeDrill.type === "trap_choice" && (
            <div className="space-y-3.5">
              <p className="text-sm font-medium leading-relaxed text-foreground">
                {useSpanish ? activeDrill.promptEs : activeDrill.promptEn}
              </p>
              <div className="space-y-2">
                {activeDrill.options.map((opt, idx) => {
                  const chosen = selectedChoice === idx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={Boolean(drillChecked?.passed)}
                      onClick={() => {
                        setSelectedChoice(idx);
                        setDrillChecked(null);
                      }}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-lg border p-3 text-left text-xs transition-all sm:text-sm",
                        chosen
                          ? "border-primary bg-primary/10 text-foreground"
                          : "border-border/70 bg-background/50 text-muted-foreground hover:border-border hover:text-foreground"
                      )}
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-border font-mono text-[11px]">
                        {String.fromCharCode(65 + idx)}
                      </span>
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {activeDrill.type === "guided_fill" && (
            <div className="space-y-4">
              <p className="text-sm font-medium leading-relaxed text-foreground">
                {useSpanish
                  ? activeDrill.instructionEs
                  : activeDrill.instructionEn}
              </p>
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border/60 bg-background/60 p-3.5 text-sm">
                {activeDrill.sentenceBefore && (
                  <span>{activeDrill.sentenceBefore}</span>
                )}
                <Input
                  value={filledText}
                  disabled={Boolean(drillChecked?.passed)}
                  placeholder="Type your answer..."
                  onChange={(e) => {
                    setFilledText(e.target.value);
                    setDrillChecked(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && filledText.trim()) {
                      e.preventDefault();
                      void handleCheckCurrentDrill(activeDrill);
                    }
                  }}
                  className="h-8 w-52 font-mono text-xs"
                />
                {activeDrill.sentenceAfter && (
                  <span>{activeDrill.sentenceAfter}</span>
                )}
              </div>
            </div>
          )}

          {drillChecked && (
            <div
              className={cn(
                "space-y-1.5 rounded-lg border p-3.5 text-xs",
                drillChecked.passed
                  ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-100"
                  : "border-amber-500/35 bg-amber-500/10 text-amber-100"
              )}
            >
              <p className="font-semibold">
                {drillChecked.passed
                  ? "Correct — pattern locked in!"
                  : drillChecked.expectedDisplay
                    ? `Not quite yet. Target pattern: "${drillChecked.expectedDisplay}"`
                    : useSpanish
                      ? "Todavía no coincide — probá de nuevo o avanzá para ver las soluciones al completar la unidad."
                      : "Not quite yet — try again or continue to see full solutions once the unit is saved."}
              </p>
              {(drillChecked.explanationEs || drillChecked.explanationEn) && (
                <p className="leading-relaxed opacity-90">
                  {useSpanish
                    ? drillChecked.explanationEs
                    : drillChecked.explanationEn}
                </p>
              )}
            </div>
          )}

          <div className="flex items-center justify-between border-t border-border/40 pt-3">
            <Button type="button" variant="ghost" size="sm" onClick={onBack}>
              <ArrowLeft className="h-3.5 w-3.5" />
              {backLabel}
            </Button>

            <div className="flex items-center gap-2">
              {!drillChecked?.passed && (
                <Button
                  type="button"
                  size="sm"
                  disabled={!canCheckDrill || checkingDrill}
                  onClick={() => void handleCheckCurrentDrill(activeDrill)}
                >
                  {checkingDrill ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Checking...
                    </>
                  ) : (
                    "Check Answer"
                  )}
                </Button>
              )}
              {(drillChecked?.passed || attemptedCurrentDrill) && (
                <Button
                  type="button"
                  size="sm"
                  variant={drillChecked?.passed ? "default" : "outline"}
                  onClick={onAdvance}
                >
                  {drillIdx < totalDrills - 1 ? "Next Exercise" : finalLabel}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==========================================================================
  // VIEW A: DYNAMIC ERROR-VAULT REMEDIATION MICRO-LESSON
  // ==========================================================================
  if (activeVaultLesson) {
    const currentDrill =
      activeVaultLesson.drills[drillIdx] ?? activeVaultLesson.drills[0];

    return (
      <div className="mx-auto max-w-3xl space-y-7">
        <header className="space-y-3 border-b border-border/45 pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setActiveVaultLessonId(null)}
              className="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Learning Path
            </button>

            <span className="rounded border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 font-mono text-[11px] font-medium text-amber-200">
              Vault Remediation • Seen {activeVaultLesson.recurrenceCount}x
            </span>
          </div>

          <div>
            <h1 className="text-xl font-semibold tracking-tight">
              Fix Pattern:{" "}
              <code className="font-mono text-primary">
                {activeVaultLesson.patternKey}
              </code>
            </h1>
            <p className="mt-1 text-xs text-muted-foreground">
              {activeVaultLesson.categoryLabel} • Context:{" "}
              {activeVaultLesson.technicalContext}
            </p>
          </div>
        </header>

        <RewardToast reward={latestReward} />

        {vaultStage === "diagnosis" && (
          <div className="space-y-6">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-red-500/25 bg-red-500/[0.06] p-4">
                <span className="font-mono text-[10px] uppercase tracking-wider text-red-300">
                  Your Recurring Mistake
                </span>
                <p className="mt-1.5 text-sm font-medium text-red-100 line-through">
                  &ldquo;{activeVaultLesson.originalPhrase}&rdquo;
                </p>
              </div>

              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/[0.06] p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-emerald-300">
                    Natural Engineering Upgrade
                  </span>
                  <div className="flex items-center gap-1">
                    <TtsPlayButton
                      text={activeVaultLesson.correctedPhrase}
                      speed={ttsSpeed}
                      label="Hear"
                    />
                    <CopyPhraseButton
                      text={activeVaultLesson.correctedPhrase}
                    />
                  </div>
                </div>
                <p className="mt-1.5 text-sm font-medium text-emerald-100">
                  &ldquo;{activeVaultLesson.correctedPhrase}&rdquo;
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-border/60 bg-card/45 p-4 text-sm leading-relaxed text-foreground">
              <span className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-primary">
                Why This Matters
              </span>
              {activeVaultLesson.explanation}
            </div>

            <div className="flex justify-end">
              <Button
                type="button"
                onClick={() => {
                  setVaultStage("drills");
                  setDrillIdx(0);
                  resetSingleDrillInputs();
                }}
              >
                Start 3 Targeted Drills
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}

        {vaultStage === "drills" &&
          renderInteractiveDrillCard(
            currentDrill,
            activeVaultLesson.drills.length,
            () => setVaultStage("diagnosis"),
            "Review Fix",
            () => void handleAdvanceAfterVaultDrill(activeVaultLesson),
            "Sync to SM-2 Vault"
          )}

        {vaultStage === "done" && (
          <div className="space-y-5 rounded-2xl border border-emerald-500/30 bg-emerald-500/[0.06] p-6">
            <div className="flex items-center gap-2 text-emerald-300">
              <CheckCircle2 className="h-5 w-5" />
              <span className="font-mono text-xs font-semibold uppercase tracking-wider">
                Pattern Drilled &amp; SM-2 Interval Updated
              </span>
              {syncingVaultSrs && (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
              )}
            </div>
            <p className="text-sm text-foreground">
              &ldquo;{activeVaultLesson.correctedPhrase}&rdquo; has been logged
              as an active recall review in your Error Vault.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button
                type="button"
                onClick={() => setActiveVaultLessonId(null)}
              >
                Back to Learning Path
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link href="/vault">Open Error Vault</Link>
              </Button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==========================================================================
  // VIEW B: ACTIVE GUIDED UNIT (Centered 4-Stage Focus Canvas)
  // ==========================================================================
  if (activeUnit) {
    const activeDrill = activeUnit.drills[drillIdx] ?? activeUnit.drills[0];
    const fullDialogueAudioText = activeUnit.inputDialogue.lines
      .map((l) => l.textEn)
      .join(" ");

    return (
      <div className="mx-auto max-w-3xl space-y-7">
        <header className="space-y-4 border-b border-border/45 pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setActiveUnitSlug(null)}
              className="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              All Curriculum Units
            </button>

            <span className="rounded border border-primary/30 bg-primary/10 px-2 py-0.5 font-mono text-[11px] font-medium text-primary">
              Unit {activeUnit.unitNumber} • CEFR {activeUnit.cefrBand}
            </span>
          </div>

          <div>
            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
              {activeUnit.title}
            </h1>
            <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
              {useSpanish ? activeUnit.goalEs : activeUnit.goalEn}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {STAGE_ORDER.map((s) => {
              const currentIdx = STAGE_ORDER.findIndex((x) => x.id === stage);
              const thisIdx = STAGE_ORDER.findIndex((x) => x.id === s.id);
              const isCurrent = s.id === stage;
              const isDone = thisIdx < currentIdx;

              return (
                <button
                  key={s.id}
                  type="button"
                  disabled={s.id === "bridge" && stage !== "bridge"}
                  onClick={() => {
                    if (s.id !== "bridge") setStage(s.id);
                  }}
                  className={cn(
                    "rounded-lg border px-2.5 py-1.5 text-left text-[11px] font-medium transition-colors",
                    isCurrent
                      ? "border-primary/50 bg-primary/10 text-foreground"
                      : isDone
                        ? "border-emerald-500/30 bg-emerald-500/[0.06] text-emerald-200"
                        : "border-border/50 bg-card/30 text-muted-foreground"
                  )}
                >
                  {useSpanish ? s.labelEs : s.labelEn}
                </button>
              );
            })}
          </div>
        </header>

        <RewardToast reward={latestReward} />

        {stage === "briefing" && (() => {
          const pretest = buildUnitPretestChallenge(activeUnit);
          const ruleUnlocked = pretestChoice !== null || pretestBypassed;
          const pretestPassed = pretestChoice === pretest.correctIndex;

          return (
          <div className="space-y-7">
            {/* Quick 10s Brain Warm-Up Before Revealing the Rule */}
            <section className="space-y-3 rounded-xl border border-primary/30 bg-primary/[0.04] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-primary">
                  <Sparkles className="h-3.5 w-3.5" />
                  {useSpanish
                    ? "Prueba rápida (10s) antes de ver la regla"
                    : "Quick 10s Check — Guess Before Seeing the Rule"}
                </span>
                {!ruleUnlocked && (
                  <button
                    type="button"
                    onClick={() => setPretestBypassed(true)}
                    className="text-[11px] text-muted-foreground hover:text-foreground"
                  >
                    {useSpanish ? "Ir directo a la regla →" : "Skip to rule →"}
                  </button>
                )}
              </div>

              <p className="text-xs font-medium text-foreground sm:text-sm">
                {useSpanish ? pretest.questionEs : pretest.questionEn}
              </p>

              <div className="grid gap-2 sm:grid-cols-2">
                {pretest.options.map((opt, idx) => {
                  const picked = pretestChoice === idx;
                  const isCorrect = idx === pretest.correctIndex;
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={pretestChoice !== null}
                      onClick={() => setPretestChoice(idx)}
                      className={cn(
                        "rounded-lg border p-3 text-left text-xs transition-all",
                        pretestChoice !== null && isCorrect
                          ? "border-emerald-500/45 bg-emerald-500/10 text-emerald-100"
                          : pretestChoice !== null && picked && !isCorrect
                            ? "border-amber-500/45 bg-amber-500/10 text-amber-100"
                            : "border-border/70 bg-background/60 text-foreground hover:border-primary/50"
                      )}
                    >
                      <span className="mr-2 font-mono text-[11px] text-muted-foreground">
                        {idx === 0 ? "A." : "B."}
                      </span>
                      {opt}
                    </button>
                  );
                })}
              </div>

              {pretestChoice !== null && (
                <p
                  className={cn(
                    "text-xs leading-relaxed",
                    pretestPassed ? "text-emerald-200" : "text-amber-200"
                  )}
                >
                  {pretestPassed
                    ? useSpanish
                      ? pretest.primeMessagePassEs
                      : pretest.primeMessagePassEn
                    : useSpanish
                      ? pretest.primeMessageFailEs
                      : pretest.primeMessageFailEn}
                </p>
              )}
            </section>

            {ruleUnlocked && (
              <>
            <section className="space-y-2">
              <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-primary">
                How This Structure Works
              </h2>
              <p className="text-sm leading-relaxed text-foreground">
                {useSpanish
                  ? activeUnit.teach.coreRuleEs
                  : activeUnit.teach.coreRuleEn}
              </p>
            </section>

            <section className="space-y-3">
              <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                3 Core Building Blocks (Listen &amp; Repeat)
              </h3>
              <div className="divide-y divide-border/45 rounded-xl border border-border/60 bg-card/40">
                {activeUnit.teach.formulaBlocks.map((block, idx) => {
                  const isSaved = savedPhrases.has(block.exampleEn);
                  return (
                    <div key={idx} className="space-y-2 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <code className="rounded bg-primary/10 px-2 py-0.5 font-mono text-xs text-primary">
                          {block.pattern}
                        </code>
                        <div className="flex items-center gap-1">
                          <TtsPlayButton
                            text={block.exampleEn}
                            speed={ttsSpeed}
                            label="Listen"
                          />
                          <CopyPhraseButton text={block.exampleEn} />
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={
                              isSaved || savingPhrase === block.exampleEn
                            }
                            onClick={() =>
                              void handleSaveFormulaChunk(
                                block.exampleEn,
                                block.translationEs,
                                activeUnit.cefrBand
                              )
                            }
                            className="h-7 px-2 text-[11px]"
                          >
                            {isSaved ? (
                              <>
                                <BookmarkCheck className="h-3.5 w-3.5 text-emerald-400" />
                                Saved
                              </>
                            ) : (
                              <>
                                <BookmarkPlus className="h-3.5 w-3.5" />
                                Save
                              </>
                            )}
                          </Button>
                        </div>
                      </div>

                      <p className="text-sm font-medium text-foreground">
                        &ldquo;{block.exampleEn}&rdquo;
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {block.translationEs} •{" "}
                        <span className="text-foreground/80">
                          {block.pronunciationTip}
                        </span>
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="space-y-2.5 rounded-xl border border-amber-500/30 bg-amber-500/[0.05] p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-200">
                <AlertTriangle className="h-4 w-4 text-amber-400" />
                <span>Common Spanish-Speaker Trap to Avoid</span>
              </div>
              <div className="grid gap-2 text-xs sm:grid-cols-2">
                <div className="rounded-lg border border-red-500/25 bg-red-500/[0.06] p-2.5">
                  <span className="font-mono text-[10px] uppercase text-red-300">
                    Avoid
                  </span>
                  <p className="mt-0.5 font-medium text-red-100 line-through">
                    {activeUnit.teach.hispanicTrap.wrongEn}
                  </p>
                </div>
                <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/[0.06] p-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] uppercase text-emerald-300">
                      Natural Global English
                    </span>
                    <TtsPlayButton
                      text={activeUnit.teach.hispanicTrap.naturalEn}
                      speed={ttsSpeed}
                      label="Hear"
                    />
                  </div>
                  <p className="mt-0.5 font-medium text-emerald-100">
                    {activeUnit.teach.hispanicTrap.naturalEn}
                  </p>
                </div>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {useSpanish
                  ? activeUnit.teach.hispanicTrap.whyWrongEs
                  : activeUnit.teach.hispanicTrap.whyWrongEn}
              </p>
            </section>

            <div className="flex justify-end pt-2">
              <Button type="button" onClick={() => setStage("dialogue")}>
                Continue to Context Dialogue
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
              </>
            )}
          </div>
          );
        })()}

        {stage === "dialogue" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold">
                  {activeUnit.inputDialogue.contextLabel}
                </h2>
                <p className="text-xs text-muted-foreground">
                  Listen to how these exact blocks sound in a real 3-line team
                  exchange before building them yourself.
                </p>
              </div>
              <TtsPlayButton
                text={fullDialogueAudioText}
                speed={ttsSpeed}
                label="Play Full Dialogue"
              />
            </div>

            <div className="divide-y divide-border/40 rounded-xl border border-border/60 bg-card/40">
              {activeUnit.inputDialogue.lines.map((line, idx) => (
                <div key={idx} className="space-y-1.5 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-semibold text-primary">
                      {line.speaker}
                    </span>
                    <TtsPlayButton
                      text={line.textEn}
                      speed={ttsSpeed}
                      label="Line"
                    />
                  </div>
                  <p className="text-sm font-medium leading-relaxed text-foreground">
                    {line.textEn}
                  </p>
                  {useSpanish && (
                    <p className="text-xs text-muted-foreground">
                      {line.translationEs}
                    </p>
                  )}
                  <p className="font-mono text-[11px] text-emerald-300/90">
                    Key chunk: &ldquo;{line.highlightedChunk}&rdquo;
                  </p>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setStage("briefing")}
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Review Rule
              </Button>
              <Button
                type="button"
                onClick={() => {
                  setStage("drills");
                  setDrillIdx(0);
                  resetSingleDrillInputs();
                }}
              >
                Start 3 Guided Drills
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}

        {stage === "drills" &&
          renderInteractiveDrillCard(
            activeDrill,
            activeUnit.drills.length,
            () => setStage("dialogue"),
            "Back to Dialogue",
            () => void handleAdvanceAfterUnitDrill(activeUnit),
            "Complete Unit"
          )}

        {stage === "bridge" && (
          <div className="space-y-6 rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-500/[0.08] via-card/90 to-card/60 p-6">
            <div className="flex items-center gap-2.5 text-emerald-300">
              <CheckCircle2 className="h-5 w-5" />
              <span className="font-mono text-xs font-semibold uppercase tracking-wider">
                Unit {activeUnit.unitNumber} Mastered •{" "}
                {Math.round(
                  (firstTryCorrectCount / activeUnit.drills.length) * 100
                )}
                % First-Try Accuracy
              </span>
              {savingCompletion && (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
              )}
            </div>

            <div className="space-y-2">
              <h2 className="text-lg font-semibold tracking-tight text-foreground">
                Now deploy what you just learned in real communication
              </h2>
              <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                {useSpanish
                  ? activeUnit.outputBridge.readyPromptEs
                  : activeUnit.outputBridge.readyPromptEn}
              </p>
            </div>

            {completedDrillSolutions.length > 0 && (
              <div className="space-y-2.5 rounded-xl border border-border/60 bg-background/50 p-4">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {useSpanish
                    ? "Soluciones y explicaciones de la unidad"
                    : "Verified Unit Solutions & Explanations"}
                </p>
                <div className="space-y-2">
                  {completedDrillSolutions.map((sol, idx) => (
                    <div
                      key={sol.drillId}
                      className="rounded-lg border border-border/45 bg-card/40 p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] text-muted-foreground">
                          Exercise {idx + 1}
                        </span>
                        <span
                          className={cn(
                            "font-mono text-[10px] font-semibold uppercase",
                            sol.passed ? "text-emerald-300" : "text-amber-300"
                          )}
                        >
                          {sol.passed ? "First-try pass" : "Review pattern"}
                        </span>
                      </div>
                      <p className="mt-1 font-mono font-medium text-foreground">
                        {sol.expectedDisplay}
                      </p>
                      <p className="mt-1 leading-relaxed text-muted-foreground">
                        {useSpanish ? sol.explanationEs : sol.explanationEn}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button asChild size="lg">
                <Link href={activeUnit.outputBridge.targetHref}>
                  {activeUnit.outputBridge.targetLabel}
                </Link>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setActiveUnitSlug(null)}
              >
                Back to Curriculum Map
              </Button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==========================================================================
  // VIEW C: CURRICULUM ROADMAP + PERSONALIZED VAULT REMEDIATION + ROLE LEXICON
  // ==========================================================================
  const completedCount = Object.keys(completionsMap).length;
  const overallProgressPct =
    units.length > 0 ? Math.round((completedCount / units.length) * 100) : 0;

  return (
    <div className="space-y-9">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border/45 pb-5">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-primary">
            <BookOpen className="h-3.5 w-3.5" />
            Structured SLA Curriculum • {getRoleTrackLabel(devRole, cefrLevel)}
          </span>
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
            Guided Learning Path
          </h1>
          <p className="max-w-2xl text-xs text-muted-foreground sm:text-sm">
            {useSpanish
              ? "Cada unidad de 5 minutos te enseña primero la regla y los bloques reales, te muestra cómo suenan en contexto, los practicás sin presión y recién ahí pasás al Simulador."
              : "Each 5-minute unit teaches the explicit pattern and Hispanic trap first, plays real developer dialogue audio, drills sentence assembly at zero AI cost, and bridges directly into live roleplay."}
          </p>
        </div>

        <div className="w-full sm:w-52">
          <div className="mb-1.5 flex items-center justify-between font-mono text-xs tabular-nums">
            <span className="text-muted-foreground">Units Completed</span>
            <span className="font-semibold text-foreground">
              {completedCount}/{units.length}
            </span>
          </div>
          <Progress value={overallProgressPct} className="h-1.5" />
        </div>
      </header>

      {/* Recommended Next Unit Highlight */}
      {recommendedUnit && (
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-primary/30 bg-gradient-to-br from-primary/[0.09] via-card/85 to-card/55 p-5 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium uppercase tracking-wider text-primary">
              <Sparkles className="h-3.5 w-3.5" />
              Up Next for Your Profile (Unit {recommendedUnit.unitNumber} •{" "}
              {recommendedUnit.cefrBand})
            </span>
            <h2 className="text-base font-semibold text-foreground sm:text-lg">
              {recommendedUnit.title}
            </h2>
            <p className="text-xs text-muted-foreground">
              {useSpanish ? recommendedUnit.goalEs : recommendedUnit.goalEn}
            </p>
          </div>

          <Button
            type="button"
            onClick={() => openUnit(recommendedUnit)}
            className="shrink-0"
          >
            Start Unit {recommendedUnit.unitNumber}
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      )}

      {/* Dynamic Error-Vault Remediation Micro-Lessons */}
      {vaultMicroLessons.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BrainCircuit className="h-4 w-4 text-amber-400" />
              <h2 className="text-sm font-semibold tracking-tight">
                Generated From Your Recurring Mistakes
              </h2>
            </div>
            <span className="font-mono text-[11px] text-muted-foreground">
              Auto-built from Error Vault
            </span>
          </div>

          <div className="divide-y divide-border/45 rounded-xl border border-amber-500/25 bg-amber-500/[0.03]">
            {vaultMicroLessons.map((lesson) => {
              const doneNow = drilledVaultIds.has(lesson.vaultItemId);
              return (
                <div
                  key={lesson.vaultItemId}
                  className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <code className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[11px] text-amber-200">
                        {lesson.patternKey}
                      </code>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {lesson.categoryLabel} • repeated{" "}
                        {lesson.recurrenceCount}x
                      </span>
                      {doneNow && (
                        <span className="font-mono text-[11px] text-emerald-300">
                          • Drilled today
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      <span className="text-red-300/80 line-through">
                        {lesson.originalPhrase}
                      </span>{" "}
                      →{" "}
                      <span className="text-emerald-200">
                        {lesson.correctedPhrase}
                      </span>
                    </p>
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    variant={doneNow ? "outline" : "secondary"}
                    onClick={() => openVaultMicroLesson(lesson)}
                    className="shrink-0 self-end sm:self-center"
                  >
                    {doneNow ? "Drill Again" : "Fix This Habit (2m)"}
                  </Button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Clean Ordered 16-Unit Curriculum List with CEFR Band Filter */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold tracking-tight">
            Core Engineering Curriculum (A1 → C1 • {units.length}{" "}
            Units)
          </h2>

          <div className="flex flex-wrap items-center gap-1">
            {(["ALL", "A1", "A2", "B1", "B2", "C1"] as const).map((band) => {
              const count =
                band === "ALL"
                  ? units.length
                  : units.filter((u) => u.cefrBand === band).length;
              const active = bandFilter === band;
              return (
                <button
                  key={band}
                  type="button"
                  onClick={() => setBandFilter(band)}
                  className={cn(
                    "rounded-md border px-2 py-0.5 font-mono text-[11px] transition-colors",
                    active
                      ? "border-primary bg-primary/15 text-primary"
                      : "border-border/60 text-muted-foreground hover:text-foreground"
                  )}
                >
                  {band === "ALL" ? `All (${count})` : `${band} (${count})`}
                </button>
              );
            })}
          </div>
        </div>

        <div className="divide-y divide-border/45 rounded-xl border border-border/60 bg-card/35">
          {units.filter(
            (u) => bandFilter === "ALL" || u.cefrBand === bandFilter
          ).map((unit) => {
            const record = completionsMap[unit.slug];
            const isRecommended = recommendedUnit?.slug === unit.slug;

            return (
              <div
                key={unit.slug}
                className="flex flex-col justify-between gap-3 p-4 transition-colors hover:bg-white/[0.02] sm:flex-row sm:items-center sm:px-5"
              >
                <div className="flex items-start gap-3.5">
                  <div
                    className={cn(
                      "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border font-mono text-xs font-semibold",
                      record
                        ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                        : isRecommended
                          ? "border-primary/50 bg-primary/15 text-primary"
                          : "border-border/70 bg-background text-muted-foreground"
                    )}
                  >
                    {record ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : (
                      unit.unitNumber
                    )}
                  </div>

                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded border border-border/70 bg-white/[0.03] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-foreground">
                        {unit.cefrBand}
                      </span>
                      <h3 className="text-sm font-semibold text-foreground">
                        {unit.title}
                      </h3>
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        {unit.estimatedMinutes}m
                      </span>
                      {record && (
                        <span className="font-mono text-[11px] text-emerald-300">
                          • Best {record.drillScore}%
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {useSpanish ? unit.goalEs : unit.goalEn}
                    </p>
                  </div>
                </div>

                <Button
                  type="button"
                  variant={
                    record ? "outline" : isRecommended ? "default" : "secondary"
                  }
                  size="sm"
                  onClick={() => openUnit(unit)}
                  className="shrink-0 self-end sm:self-center"
                >
                  {record ? "Review Unit" : "Teach Me"}
                </Button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Track-Specific Engineering Phrases Strip */}
      <section className="space-y-3 border-t border-border/40 pt-6">
        <div className="flex items-center gap-2">
          <Wrench className="h-3.5 w-3.5 text-primary" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            High-Frequency Phrases for Your Track ({devRole.replace("_", " ")})
          </h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {roleLexicon.map((entry, idx) => (
            <div
              key={idx}
              className="space-y-1.5 rounded-xl border border-border/50 bg-card/30 p-3.5 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <code className="font-mono font-semibold text-primary">
                  {entry.term}
                </code>
                <TtsPlayButton
                  text={entry.sampleSentence}
                  speed={ttsSpeed}
                  label="Hear"
                />
              </div>
              <p className="leading-relaxed text-foreground">
                &ldquo;{entry.sampleSentence}&rdquo;
              </p>
              {useSpanish && (
                <p className="text-[11px] text-muted-foreground">
                  {entry.noteEs}
                </p>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
