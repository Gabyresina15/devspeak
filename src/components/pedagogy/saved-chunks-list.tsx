"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BrainCircuit,
  CheckCircle2,
  RotateCcw,
  Trash2,
} from "lucide-react";
import type { ConfidenceLevel, Database } from "@/types/database";
import { evaluateActiveSelfRepair } from "@/lib/srs/fsrs";
import { isVaultItemDueNow } from "@/lib/srs/scheduler";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CopyPhraseButton } from "@/components/ui/copy-phrase-button";
import { TtsPlayButton } from "@/components/speech/tts-play-button";
import { cn } from "@/lib/utils";

type SavedChunkRow = Database["public"]["Tables"]["saved_chunks"]["Row"];

interface SavedChunksListProps {
  initialChunks: SavedChunkRow[];
  ttsSpeed: number;
}

function buildMaskedChunkPrompt(phrase: string): string {
  const words = phrase.trim().split(/\s+/);
  if (words.length <= 2) {
    return `${words[0]?.[0] ?? ""}_____ ${words[1] ? "_____" : ""}`.trim();
  }
  return words
    .map((w, idx) => (idx === 0 || idx === words.length - 1 ? w : "_____"))
    .join(" ");
}

export function SavedChunksList({
  initialChunks,
  ttsSpeed,
}: SavedChunksListProps) {
  const router = useRouter();
  const [chunks, setChunks] = React.useState<SavedChunkRow[]>(initialChunks);
  const [drillMode, setDrillMode] = React.useState<boolean>(false);
  const [drillIndex, setDrillIndex] = React.useState<number>(0);
  const [attempt, setAttempt] = React.useState<string>("");
  const [confidence, setConfidence] =
    React.useState<ConfidenceLevel>("confident");
  const [savingReview, setSavingReview] = React.useState<boolean>(false);
  const [outcome, setOutcome] = React.useState<{
    passed: boolean;
    recallPercent: number;
    intervalDays: number;
  } | null>(null);

  const dueChunks = React.useMemo(
    () =>
      chunks.filter((c) =>
        !c.next_review_at ? true : isVaultItemDueNow(c.next_review_at, false)
      ),
    [chunks]
  );

  const drillPool = dueChunks.length > 0 ? dueChunks : chunks;
  const currentDrillChunk = drillPool[drillIndex % Math.max(1, drillPool.length)];

  async function handleDelete(id: string) {
    const response = await fetch(`/api/chunks?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (response.ok) {
      setChunks((prev) => prev.filter((c) => c.id !== id));
      router.refresh();
    }
  }

  async function handleCheckChunkRecall(e: React.FormEvent) {
    e.preventDefault();
    if (!currentDrillChunk || !attempt.trim()) return;

    const evalRes = evaluateActiveSelfRepair({
      targetRewrite: currentDrillChunk.chunk_phrase,
      repairAttempt: attempt,
    });

    setSavingReview(true);
    try {
      const res = await fetch("/api/chunks", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: currentDrillChunk.id,
          passed: evalRes.passed,
          confidence,
        }),
      });
      const payload = (await res.json()) as {
        chunk?: SavedChunkRow;
        intervalDays?: number;
      };
      const nextDays = payload.intervalDays ?? (evalRes.passed ? 3 : 1);
      if (payload.chunk) {
        setChunks((prev) =>
          prev.map((c) => (c.id === payload.chunk?.id ? payload.chunk : c))
        );
      }
      setOutcome({
        passed: evalRes.passed,
        recallPercent: evalRes.recallPercent,
        intervalDays: nextDays,
      });
      router.refresh();
    } finally {
      setSavingReview(false);
    }
  }

  if (chunks.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
        No saved Work Chunks yet. Save reusable <code>i+1</code> engineering
        expressions in 1 click during Simulator roleplays, Listening calls, or
        Async Writing evaluations.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Active Recall Bar for i+1 Chunks */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/25 bg-primary/[0.05] px-4 py-3 text-xs">
        <div className="flex items-center gap-2">
          <BrainCircuit className="h-4 w-4 text-primary" />
          <span>
            <strong className="text-foreground">
              {dueChunks.length} of {chunks.length}
            </strong>{" "}
            saved <code>i+1</code> Work Chunks ready for active FSRS recall
          </span>
        </div>

        <Button
          type="button"
          size="sm"
          variant={drillMode ? "outline" : "default"}
          onClick={() => {
            setDrillMode((prev) => !prev);
            setDrillIndex(0);
            setAttempt("");
            setOutcome(null);
          }}
        >
          {drillMode ? "Back to Chunk Bank" : "Practice Chunks Actively"}
        </Button>
      </div>

      {drillMode && currentDrillChunk ? (
        <div className="space-y-4 rounded-xl border border-primary/35 bg-card/65 p-5 text-xs">
          <div className="flex items-center justify-between">
            <Badge variant="indigo" className="font-mono text-[10px]">
              Active Chunk Recall • i+1 ({currentDrillChunk.cefr_target})
            </Badge>
            <span className="font-mono text-muted-foreground">
              Context: {currentDrillChunk.usage_context}
            </span>
          </div>

          {currentDrillChunk.translation_or_note && (
            <p className="text-sm font-medium text-foreground">
              Cue: {currentDrillChunk.translation_or_note}
            </p>
          )}

          <div className="rounded-lg border border-border/70 bg-background/70 p-3 font-mono text-sm text-muted-foreground">
            Frame: {buildMaskedChunkPrompt(currentDrillChunk.chunk_phrase)}
          </div>

          {!outcome ? (
            <form onSubmit={handleCheckChunkRecall} className="space-y-3">
              <Input
                value={attempt}
                onChange={(e) => setAttempt(e.target.value)}
                placeholder="Type the complete English Work Chunk from memory..."
                disabled={savingReview}
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  <span className="mr-1 text-[11px] text-muted-foreground">
                    Confidence:
                  </span>
                  {(["guess", "unsure", "confident"] as const).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setConfidence(lvl)}
                      className={cn(
                        "rounded border px-2 py-1 font-mono text-[10px] capitalize transition-colors",
                        confidence === lvl
                          ? "border-primary bg-primary/15 text-primary"
                          : "border-border/60 text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>

                <Button
                  type="submit"
                  size="sm"
                  disabled={!attempt.trim() || savingReview}
                >
                  Verify Chunk Recall
                </Button>
              </div>
            </form>
          ) : (
            <div className="space-y-3 rounded-lg border border-border/70 bg-background/60 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 font-semibold",
                    outcome.passed ? "text-emerald-300" : "text-amber-200"
                  )}
                >
                  {outcome.passed ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <RotateCcw className="h-4 w-4 text-amber-400" />
                  )}
                  {outcome.passed
                    ? `Recalled (${outcome.recallPercent}%) • Next in +${outcome.intervalDays}d`
                    : `Needs reinforcement • Scheduled +1d`}
                </span>
                <TtsPlayButton
                  text={currentDrillChunk.chunk_phrase}
                  speed={ttsSpeed}
                  label="Hear"
                />
              </div>

              <p className="font-mono text-sm text-emerald-200">
                &ldquo;{currentDrillChunk.chunk_phrase}&rdquo;
              </p>

              <div className="flex justify-end">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    setOutcome(null);
                    setAttempt("");
                    setConfidence("confident");
                    setDrillIndex((prev) => prev + 1);
                  }}
                >
                  Next Chunk
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {chunks.map((chunk) => (
            <div
              key={chunk.id}
              className="flex flex-col justify-between rounded-xl border border-border/75 bg-background/55 p-3.5 text-xs"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Badge variant="indigo" className="font-mono text-[10px]">
                      i+1 • {chunk.cefr_target}
                    </Badge>
                    <span className="truncate text-[11px] text-muted-foreground">
                      {chunk.usage_context}
                    </span>
                  </div>
                  <div className="flex items-center gap-0.5">
                    <TtsPlayButton
                      text={chunk.chunk_phrase}
                      speed={ttsSpeed}
                      label="Hear"
                    />
                    <CopyPhraseButton text={chunk.chunk_phrase} />
                    <button
                      type="button"
                      title="Remove chunk"
                      onClick={() => void handleDelete(chunk.id)}
                      className="rounded p-1 text-muted-foreground transition-colors hover:bg-red-500/10 hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <p className="text-sm font-medium text-foreground">
                  &ldquo;{chunk.chunk_phrase}&rdquo;
                </p>

                {chunk.translation_or_note && (
                  <p className="leading-relaxed text-muted-foreground">
                    {chunk.translation_or_note}
                  </p>
                )}

                <p className="pt-1 font-mono text-[10px] text-muted-foreground">
                  Reviewed {chunk.times_reviewed ?? 0}x
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
