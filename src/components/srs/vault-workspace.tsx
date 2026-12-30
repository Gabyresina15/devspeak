"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Bookmark,
  BookOpenCheck,
  BrainCircuit,
  CheckCircle2,
  Eye,
  Flame,
  Loader2,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
} from "lucide-react";
import type {
  CefrLevel,
  ConfidenceLevel,
  Database,
  ErrorCategory,
} from "@/types/database";
import {
  ERROR_CATEGORIES,
  ERROR_CATEGORY_LABELS,
} from "@/lib/validations/domain";
import { buildActiveExerciseForItem } from "@/lib/srs/exercises";
import { interleaveDueVaultItems } from "@/lib/srs/interleaving";
import type { EngagementRewardSummary } from "@/lib/engagement/service";
import { RewardToast } from "@/components/pedagogy/reward-toast";
import { SavedChunksList } from "@/components/pedagogy/saved-chunks-list";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { CopyPhraseButton } from "@/components/ui/copy-phrase-button";

type ErrorVaultRow = Database["public"]["Tables"]["error_vault_items"]["Row"];
type SavedChunkRow = Database["public"]["Tables"]["saved_chunks"]["Row"];

interface ReviewOutcome {
  itemId: string;
  grade: number;
  passed: boolean;
  confidence?: ConfidenceLevel;
  triggeredHypercorrection?: boolean;
  requeueInSession?: boolean;
  fsrsStabilityDays?: number;
  fsrsDifficulty?: number;
  retrievabilityPercent?: number;
  feedback: string;
  correctedPhrase: string;
  explanation: string;
  previousIntervalDays: number;
  newIntervalDays: number;
  newEaseFactor: number;
  isMastered: boolean;
  currentStreak: number;
  reward?: EngagementRewardSummary;
}

interface VaultWorkspaceProps {
  initialItems: ErrorVaultRow[];
  dueItemIds: string[];
  initialSavedChunks: SavedChunkRow[];
  cefrLevel: CefrLevel;
  spanishSupport: boolean;
  ttsSpeed: number;
}

export function VaultWorkspace({
  initialItems,
  dueItemIds,
  initialSavedChunks,
  cefrLevel,
  spanishSupport,
  ttsSpeed,
}: VaultWorkspaceProps) {
  const router = useRouter();

  const es = spanishSupport || cefrLevel === "A1" || cefrLevel === "A2";
  const ROUND_BATCH_SIZE = 5;

  const [items, setItems] = React.useState<ErrorVaultRow[]>(initialItems);
  const [queueIds, setQueueIds] = React.useState<string[]>(() =>
    dueItemIds.slice(0, ROUND_BATCH_SIZE)
  );
  const [overflowDueIds, setOverflowDueIds] = React.useState<string[]>(() =>
    dueItemIds.slice(ROUND_BATCH_SIZE)
  );
  const [completedCount, setCompletedCount] = React.useState(0);
  const [activeTab, setActiveTab] = React.useState<string>(
    dueItemIds.length > 0 ? "daily_queue" : "vault_browser"
  );

  // Active review state
  const [answerText, setAnswerText] = React.useState("");
  const [confidence, setConfidence] =
    React.useState<ConfidenceLevel>("confident");
  const [hintRevealed, setHintRevealed] = React.useState(false);
  const [submittingReview, setSubmittingReview] = React.useState(false);
  const [reviewError, setReviewError] = React.useState<string | null>(null);
  const [lastOutcome, setLastOutcome] = React.useState<ReviewOutcome | null>(
    null
  );
  const [latestReward, setLatestReward] =
    React.useState<EngagementRewardSummary | null>(null);

  // Vault browser filter & quick-add state
  const [categoryFilter, setCategoryFilter] = React.useState<
    ErrorCategory | "all"
  >("all");
  const [showAddForm, setShowAddForm] = React.useState(false);
  const [newCategory, setNewCategory] =
    React.useState<ErrorCategory>("phrasing");
  const [newPatternKey, setNewPatternKey] = React.useState("");
  const [newOriginal, setNewOriginal] = React.useState("");
  const [newCorrected, setNewCorrected] = React.useState("");
  const [newExplanation, setNewExplanation] = React.useState("");
  const [newContext, setNewContext] = React.useState("");
  const [addingItem, setAddingItem] = React.useState(false);
  const [addError, setAddError] = React.useState<string | null>(null);

  const currentDueItemId = queueIds[0];
  const currentDueItem = React.useMemo(
    () => items.find((i) => i.id === currentDueItemId),
    [items, currentDueItemId]
  );

  const currentExercise = React.useMemo(() => {
    if (!currentDueItem) return null;
    return buildActiveExerciseForItem(
      currentDueItem,
      cefrLevel,
      spanishSupport
    );
  }, [currentDueItem, cefrLevel, spanishSupport]);

  const totalSessionQueue = completedCount + queueIds.length;
  const sessionProgress =
    totalSessionQueue > 0
      ? Math.round((completedCount / totalSessionQueue) * 100)
      : 100;

  async function handleSubmitReview(event: React.FormEvent) {
    event.preventDefault();
    if (!currentDueItem || !currentExercise) return;

    setReviewError(null);
    setSubmittingReview(true);

    try {
      const response = await fetch("/api/srs/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemId: currentDueItem.id,
          exerciseType: currentExercise.exerciseType,
          promptShown: currentExercise.promptDisplay,
          userAnswer: answerText.trim(),
          usedHint: hintRevealed,
          confidence: hintRevealed ? "unsure" : confidence,
        }),
      });

      const payload = (await response.json()) as
        | ReviewOutcome
        | { error?: string };

      if (!response.ok || !("grade" in payload)) {
        setReviewError(
          "error" in payload && payload.error
            ? payload.error
            : "Could not evaluate SRS review."
        );
        return;
      }

      setLastOutcome(payload);
      if (payload.reward) {
        setLatestReward(payload.reward);
      }

      // Update local vault item snapshot
      setItems((prev) =>
        prev.map((row) =>
          row.id === payload.itemId
            ? {
                ...row,
                interval_days: payload.newIntervalDays,
                ease_factor: payload.newEaseFactor,
                is_mastered: payload.isMastered,
                repetitions: payload.passed ? row.repetitions + 1 : 0,
              }
            : row
        )
      );
    } catch (err) {
      setReviewError(
        err instanceof Error
          ? err.message
          : "Network error during review. Your typed answer is preserved."
      );
    } finally {
      setSubmittingReview(false);
    }
  }

  function handleAdvanceQueue() {
    const shouldRequeue =
      lastOutcome !== null &&
      (!lastOutcome.passed || Boolean(lastOutcome.requeueInSession));

    setLastOutcome(null);
    setAnswerText("");
    setConfidence("confident");
    setHintRevealed(false);

    if (shouldRequeue) {
      // Intra-session re-learning loop: push lapsed pattern to the end of today's queue
      setQueueIds((prev) =>
        prev.length <= 1 ? prev : [...prev.slice(1), prev[0] as string]
      );
    } else {
      setQueueIds((prev) => prev.slice(1));
      setCompletedCount((prev) => prev + 1);
    }
    router.refresh();
  }

  async function handleCreateCustomItem(event: React.FormEvent) {
    event.preventDefault();
    setAddError(null);
    setAddingItem(true);

    try {
      const response = await fetch("/api/srs/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patternKey: newPatternKey.trim(),
          category: newCategory,
          originalPhrase: newOriginal.trim(),
          correctedPhrase: newCorrected.trim(),
          explanation: newExplanation.trim(),
          technicalContext: newContext.trim() || null,
        }),
      });

      const payload = (await response.json()) as {
        item?: ErrorVaultRow;
        error?: string;
      };

      if (!response.ok || !payload.item) {
        setAddError(payload.error ?? "Failed to save item.");
        return;
      }

      const savedItem = payload.item;
      setItems((prev) => {
        const existingIdx = prev.findIndex((x) => x.id === savedItem.id);
        if (existingIdx >= 0) {
          const copy = [...prev];
          copy[existingIdx] = savedItem;
          return copy;
        }
        return [savedItem, ...prev];
      });
      setQueueIds((prev) =>
        prev.includes(savedItem.id) ? prev : [...prev, savedItem.id]
      );

      setNewPatternKey("");
      setNewOriginal("");
      setNewCorrected("");
      setNewExplanation("");
      setNewContext("");
      setShowAddForm(false);
      router.refresh();
    } catch (err) {
      setAddError(
        err instanceof Error ? err.message : "Network error saving Vault item."
      );
    } finally {
      setAddingItem(false);
    }
  }

  async function handleDeleteItem(id: string) {
    const response = await fetch(`/api/srs/items?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (response.ok) {
      setItems((prev) => prev.filter((item) => item.id !== id));
      setQueueIds((prev) => prev.filter((qId) => qId !== id));
      router.refresh();
    }
  }

  const filteredItems = React.useMemo(() => {
    if (categoryFilter === "all") return items;
    return items.filter((i) => i.category === categoryFilter);
  }, [items, categoryFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {es ? "Repaso de Errores y Frases" : "Error Vault & Active Review"}
          </h1>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            {es
              ? "Rondas cortas de 5 tarjetas (~2 min) para corregir tus errores reales y recordarlos a largo plazo."
              : "Bite-sized 5-card active recall rounds (~2 min) that turn your real mistakes into automatic habits."}
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setShowAddForm((prev) => !prev);
            setActiveTab("vault_browser");
          }}
        >
          <Plus className="h-3.5 w-3.5" />
          Add Tech Phrase / Pattern
        </Button>
      </div>

      <RewardToast reward={latestReward} />

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="daily_queue" className="gap-2">
            <BrainCircuit className="h-4 w-4" />
            {es ? "Ronda rápida" : "Quick Round"}
            <Badge variant={queueIds.length > 0 ? "indigo" : "secondary"}>
              {queueIds.length > 0
                ? es
                  ? `${queueIds.length} en ronda`
                  : `${queueIds.length} in round`
                : es
                  ? "Al día"
                  : "Done"}
            </Badge>
          </TabsTrigger>
          <TabsTrigger value="vault_browser" className="gap-2">
            <BookOpenCheck className="h-4 w-4" />
            {es ? `Todos (${items.length})` : `All Patterns (${items.length})`}
          </TabsTrigger>
          <TabsTrigger value="saved_chunks" className="gap-2">
            <Bookmark className="h-4 w-4" />
            {es
              ? `Frases guardadas (${initialSavedChunks.length})`
              : `Saved Phrases (${initialSavedChunks.length})`}
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: Active Daily SRS Queue */}
        <TabsContent value="daily_queue">
          {!currentDueItem || !currentExercise ? (
            <Card className="border-border/80 bg-card/85">
              <CardContent className="flex flex-col items-center justify-center py-14 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <h2 className="mt-4 text-lg font-semibold">
                  {overflowDueIds.length > 0
                    ? es
                      ? "¡Ronda de 5 terminada!"
                      : "5-Card Quick Round Complete!"
                    : es
                      ? "¡Repaso del día al día!"
                      : "Daily Review Complete!"}
                </h2>
                <p className="mt-1.5 max-w-md text-xs leading-relaxed text-muted-foreground">
                  {items.length === 0
                    ? es
                      ? "Todavía no tenés errores guardados. Hacé una práctica en Aprender, Simulador o Escribir y tus errores se guardan solos acá."
                      : "Your Error Vault is empty right now. Run a Simulation or Writing exercise to capture real patterns."
                    : overflowDueIds.length > 0
                      ? es
                        ? `Ya completaste ${completedCount} tarjetas hoy. Todavía quedan ${overflowDueIds.length} pendientes si querés hacer otra ronda corta de ${Math.min(ROUND_BATCH_SIZE, overflowDueIds.length)}.`
                        : `You finished ${completedCount} cards today. ${overflowDueIds.length} more are ready whenever you want another quick ${Math.min(ROUND_BATCH_SIZE, overflowDueIds.length)}-card round.`
                      : es
                        ? `Completaste tus repasos de hoy (${completedCount} tarjetas). Tus próximas tarjetas volverán justo antes de que las olvides.`
                        : `You finished all due patterns for today (${completedCount} completed). Next cards will return right before you forget them.`}
                </p>
                {overflowDueIds.length > 0 ? (
                  <Button
                    size="sm"
                    className="mt-5"
                    onClick={() => {
                      const nextBatch = overflowDueIds.slice(
                        0,
                        ROUND_BATCH_SIZE
                      );
                      setOverflowDueIds((prev) =>
                        prev.slice(ROUND_BATCH_SIZE)
                      );
                      setCompletedCount(0);
                      setQueueIds(nextBatch);
                    }}
                  >
                    <ArrowRight className="h-3.5 w-3.5" />
                    {es
                      ? `Hacer otra ronda (${Math.min(ROUND_BATCH_SIZE, overflowDueIds.length)} tarjetas)`
                      : `Start Next ${Math.min(ROUND_BATCH_SIZE, overflowDueIds.length)} Cards`}
                  </Button>
                ) : (
                  items.length > 0 && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-5"
                      onClick={() => {
                        const interleavedIds = interleaveDueVaultItems(
                          items.filter((i) => !i.is_mastered)
                        )
                          .slice(0, ROUND_BATCH_SIZE)
                          .map((i) => i.id);
                        setCompletedCount(0);
                        setQueueIds(interleavedIds);
                      }}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      {es
                        ? `Practicar ${Math.min(ROUND_BATCH_SIZE, items.length)} patrones más`
                        : `Practice ${Math.min(ROUND_BATCH_SIZE, items.length)} More Patterns`}
                    </Button>
                  )
                )}
              </CardContent>
            </Card>
          ) : (
            <Card className="border-primary/30 bg-card/90">
              <CardHeader className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="indigo">{currentExercise.badgeLabel}</Badge>
                    <Badge variant="amber">
                      {ERROR_CATEGORY_LABELS[currentDueItem.category]}
                    </Badge>
                    <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px]">
                      {currentDueItem.pattern_key}
                    </code>
                    {currentDueItem.recurrence_count > 1 && (
                      <Badge variant="destructive" className="font-mono">
                        {currentDueItem.recurrence_count}x recurring
                      </Badge>
                    )}
                  </div>
                  <span className="font-mono">
                    {completedCount + 1} / {totalSessionQueue}
                  </span>
                </div>
                <Progress value={sessionProgress} />
              </CardHeader>

              <CardContent className="space-y-4">
                {reviewError && (
                  <div className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                    <span>{reviewError}</span>
                  </div>
                )}

                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-primary">
                    {currentExercise.instruction}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {currentExercise.contextHint}
                  </p>
                </div>

                <div className="rounded-xl border border-border bg-background/70 p-4 font-mono text-sm leading-relaxed text-foreground">
                  {currentExercise.promptDisplay}
                </div>

                {hintRevealed && !lastOutcome && (
                  <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                    <p className="font-medium">
                      Assisted Recall Hint (caps grade at 3):
                    </p>
                    <p className="mt-1">
                      Target clue:{" "}
                      <code className="font-mono">
                        {currentExercise.targetTokenHint}
                      </code>{" "}
                      — Rule: {currentDueItem.explanation}
                    </p>
                  </div>
                )}

                {!lastOutcome ? (
                  <form onSubmit={handleSubmitReview} className="space-y-3">
                    <Textarea
                      rows={3}
                      maxLength={600}
                      placeholder="Type the accurate professional English phrasing..."
                      value={answerText}
                      onChange={(e) => setAnswerText(e.target.value)}
                      disabled={submittingReview}
                      onKeyDown={(e) => {
                        if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                          e.preventDefault();
                          if (answerText.trim().length > 0 && !submittingReview) {
                            void handleSubmitReview(e);
                          }
                        }
                      }}
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={hintRevealed || submittingReview}
                          onClick={() => {
                            setHintRevealed(true);
                            setConfidence("unsure");
                          }}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          {hintRevealed ? "Hint Active" : "Show Rule Hint"}
                        </Button>

                        <div className="flex items-center gap-1 rounded-lg border border-border/60 bg-background/50 px-2 py-1">
                          <span className="mr-1 text-[10px] text-muted-foreground">
                            {es ? "¿Seguro?" : "How sure?"}
                          </span>
                          {(
                            [
                              { id: "guess", label: es ? "Adiviné" : "Guessed" },
                              { id: "unsure", label: es ? "Dudé" : "Unsure" },
                              { id: "confident", label: es ? "Seguro" : "Sure" },
                            ] as const
                          ).map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              disabled={submittingReview}
                              onClick={() => setConfidence(opt.id)}
                              className={`rounded px-2 py-0.5 font-mono text-[10px] transition-colors ${
                                confidence === opt.id
                                  ? "bg-primary/20 font-semibold text-primary"
                                  : "text-muted-foreground hover:text-foreground"
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="hidden font-mono text-[11px] text-muted-foreground sm:inline">
                          Ctrl+Enter
                        </span>
                        <Button
                          type="submit"
                          size="sm"
                          disabled={!answerText.trim() || submittingReview}
                        >
                          {submittingReview ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              Checking Recall...
                            </>
                          ) : (
                            <>
                              Check Active Recall
                              <Sparkles className="h-3.5 w-3.5" />
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                  </form>
                ) : (
                  <div className="space-y-4 rounded-xl border border-border/80 bg-background/60 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant={lastOutcome.passed ? "emerald" : "destructive"}
                        >
                          {lastOutcome.passed
                            ? es
                              ? `¡Bien! (${lastOutcome.grade}/5)`
                              : `Passed (${lastOutcome.grade}/5)`
                            : es
                              ? "La repetimos al final de esta ronda"
                              : "We'll retry once more this round"}
                        </Badge>
                        {lastOutcome.triggeredHypercorrection && (
                          <Badge variant="amber">
                            {es ? "Trampa detectada" : "Hidden Trap Caught"}
                          </Badge>
                        )}
                        {lastOutcome.isMastered && (
                          <Badge variant="indigo">
                            {es ? "¡Dominado!" : "Mastered!"}
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-3 font-mono text-xs text-muted-foreground">
                        <span>
                          {es
                            ? `Vuelve en ${lastOutcome.newIntervalDays}d`
                            : `Next in ${lastOutcome.newIntervalDays}d`}
                        </span>
                        <span className="flex items-center gap-1 text-amber-300">
                          <Flame className="h-3.5 w-3.5" />
                          {lastOutcome.currentStreak}d
                        </span>
                      </div>
                    </div>

                    {lastOutcome.triggeredHypercorrection && (
                      <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-100">
                        <strong>
                          {es ? "¡Buen hallazgo!" : "Great catch!"}
                        </strong>{" "}
                        {es
                          ? "Estabas seguro pero tenía una trampa. La ponemos al final de esta ronda para que se te fije hoy mismo."
                          : "You felt sure on a sneaky trap. We'll bring it back once more at the end of this round so the fix sticks."}
                      </div>
                    )}

                    <div className="grid gap-3 text-xs sm:grid-cols-2">
                      <div className="rounded-lg border border-border/60 bg-card/60 p-3">
                        <span className="text-[11px] text-muted-foreground">
                          Your Active Response
                        </span>
                        <p className="mt-1 font-medium text-foreground">
                          {answerText}
                        </p>
                      </div>
                      <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] text-emerald-300">
                            Canonical Target Phrasing
                          </span>
                          <CopyPhraseButton text={lastOutcome.correctedPhrase} />
                        </div>
                        <p className="mt-1 font-medium text-emerald-200">
                          {lastOutcome.correctedPhrase}
                        </p>
                      </div>
                    </div>

                    <p className="text-xs leading-relaxed text-muted-foreground">
                      <strong className="text-foreground">Coach Note:</strong>{" "}
                      {lastOutcome.feedback}
                    </p>
                  </div>
                )}
              </CardContent>

              {lastOutcome && (
                <CardFooter className="justify-end border-t border-border/60 pt-4">
                  <Button size="sm" onClick={handleAdvanceQueue}>
                    Next Due Pattern
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </CardFooter>
              )}
            </Card>
          )}
        </TabsContent>

        {/* TAB 2: Full Error & Vocabulary Vault Browser */}
        <TabsContent value="vault_browser" className="space-y-4">
          {showAddForm && (
            <Card className="border-primary/40 bg-card/90">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">
                  Save Custom Pattern or Technical Vocabulary
                </CardTitle>
                <CardDescription className="text-xs">
                  Add an expression from a real code review, Slack thread, or
                  meeting so it enters your active SM-2 queue.
                </CardDescription>
              </CardHeader>
              <form onSubmit={handleCreateCustomItem}>
                <CardContent className="space-y-3.5">
                  {addError && (
                    <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-2.5 text-xs text-red-200">
                      {addError}
                    </div>
                  )}

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-1">
                      <Label>Category</Label>
                      <select
                        value={newCategory}
                        onChange={(e) =>
                          setNewCategory(e.target.value as ErrorCategory)
                        }
                        className="flex h-9 w-full rounded-md border border-input bg-background/70 px-3 text-xs text-foreground"
                      >
                        {ERROR_CATEGORIES.map((cat) => (
                          <option
                            key={cat}
                            value={cat}
                            className="bg-zinc-900 text-zinc-100"
                          >
                            {ERROR_CATEGORY_LABELS[cat]}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <Label>Canonical Pattern Key</Label>
                      <Input
                        required
                        placeholder="e.g. phrasal_roll_back_deploy"
                        value={newPatternKey}
                        onChange={(e) => setNewPatternKey(e.target.value)}
                      />
                    </div>

                    <div className="space-y-1">
                      <Label>Technical Context</Label>
                      <Input
                        placeholder="e.g. Incident Response / PR Review"
                        value={newContext}
                        onChange={(e) => setNewContext(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label>Original Mistake or Cue to Avoid</Label>
                      <Input
                        required
                        placeholder="e.g. We returned back the version in prod"
                        value={newOriginal}
                        onChange={(e) => setNewOriginal(e.target.value)}
                      />
                    </div>

                    <div className="space-y-1">
                      <Label>Target Natural English Phrasing</Label>
                      <Input
                        required
                        placeholder="e.g. We rolled back the production release"
                        value={newCorrected}
                        onChange={(e) => setNewCorrected(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label>Pedagogical Rule / Explanation</Label>
                    <Input
                      required
                      placeholder="e.g. Use 'roll back' for reverting deployments or migrations."
                      value={newExplanation}
                      onChange={(e) => setNewExplanation(e.target.value)}
                    />
                  </div>
                </CardContent>
                <CardFooter className="justify-end gap-2 border-t border-border/60 pt-4">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowAddForm(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" size="sm" disabled={addingItem}>
                    {addingItem && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    Save to Error Vault
                  </Button>
                </CardFooter>
              </form>
            </Card>
          )}

          {/* Category filter pills */}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant={categoryFilter === "all" ? "default" : "outline"}
              size="sm"
              onClick={() => setCategoryFilter("all")}
            >
              All ({items.length})
            </Button>
            {ERROR_CATEGORIES.map((cat) => {
              const count = items.filter((i) => i.category === cat).length;
              return (
                <Button
                  key={cat}
                  variant={categoryFilter === cat ? "default" : "outline"}
                  size="sm"
                  onClick={() => setCategoryFilter(cat)}
                >
                  {ERROR_CATEGORY_LABELS[cat]} ({count})
                </Button>
              );
            })}
          </div>

          {filteredItems.length === 0 ? (
            <Card className="bg-card/60">
              <CardContent className="py-10 text-center text-xs text-muted-foreground">
                No patterns match this filter yet.
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {filteredItems.map((item) => (
                <Card key={item.id} className="border-border/70 bg-card/80">
                  <CardContent className="space-y-2.5 p-4 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="amber">
                          {ERROR_CATEGORY_LABELS[item.category]}
                        </Badge>
                        <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                          {item.pattern_key}
                        </code>
                        {item.is_mastered && (
                          <Badge variant="emerald">Mastered</Badge>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <Badge variant="outline" className="font-mono">
                          {item.recurrence_count}x
                        </Badge>
                        <button
                          type="button"
                          title="Delete item"
                          onClick={() => void handleDeleteItem(item.id)}
                          className="rounded p-1 text-muted-foreground transition-colors hover:bg-red-500/10 hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div>
                      <p className="text-red-300/85 line-through">
                        {item.original_phrase}
                      </p>
                      <div className="mt-0.5 flex items-center justify-between gap-2">
                        <p className="font-medium text-emerald-300">
                          {item.corrected_phrase}
                        </p>
                        <CopyPhraseButton text={item.corrected_phrase} />
                      </div>
                    </div>

                    <p className="leading-relaxed text-muted-foreground">
                      {item.explanation}
                    </p>

                    <div className="flex items-center justify-between border-t border-border/50 pt-2 font-mono text-[11px] text-muted-foreground">
                      <span>
                        Interval: {item.interval_days}d • EF{" "}
                        {Number(item.ease_factor).toFixed(2)} • Reps:{" "}
                        {item.repetitions}
                      </span>
                      <span>
                        Next:{" "}
                        {new Date(item.next_review_at).toLocaleDateString(
                          "en-US",
                          { month: "short", day: "numeric" }
                        )}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* TAB 3: Saved i+1 Work Chunks */}
        <TabsContent value="saved_chunks">
          <SavedChunksList
            initialChunks={initialSavedChunks}
            ttsSpeed={ttsSpeed}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
