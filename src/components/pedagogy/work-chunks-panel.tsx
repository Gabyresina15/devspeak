"use client";

import * as React from "react";
import { BookmarkCheck, BookmarkPlus, Loader2, Sparkles } from "lucide-react";
import type { CefrLevel, ModuleType } from "@/types/database";
import type { EngagementRewardSummary } from "@/lib/engagement/service";
import { CopyPhraseButton } from "@/components/ui/copy-phrase-button";
import { TtsPlayButton } from "@/components/speech/tts-play-button";

export interface WorkChunkItem {
  phrase: string;
  targetCefr: CefrLevel;
  usageNote: string;
}

interface WorkChunksPanelProps {
  chunks: WorkChunkItem[];
  sourceModule: ModuleType | null;
  usageContext: string;
  ttsSpeed: number;
  onReward?: (reward: EngagementRewardSummary) => void;
}

export function WorkChunksPanel({
  chunks,
  sourceModule,
  usageContext,
  ttsSpeed,
  onReward,
}: WorkChunksPanelProps) {
  const [savedKeys, setSavedKeys] = React.useState<Record<string, boolean>>({});
  const [savingKey, setSavingKey] = React.useState<string | null>(null);

  if (chunks.length === 0) return null;

  async function handleSaveChunk(chunk: WorkChunkItem) {
    const key = chunk.phrase.toLowerCase().trim();
    if (savedKeys[key] || savingKey === key) return;

    setSavingKey(key);
    try {
      const response = await fetch("/api/chunks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chunkPhrase: chunk.phrase,
          usageContext,
          translationOrNote: chunk.usageNote,
          cefrTarget: chunk.targetCefr,
          sourceModule,
        }),
      });

      if (response.ok) {
        const payload = (await response.json()) as {
          reward?: EngagementRewardSummary;
        };
        setSavedKeys((prev) => ({ ...prev, [key]: true }));
        if (payload.reward && onReward) {
          onReward(payload.reward);
        }
      }
    } finally {
      setSavingKey(null);
    }
  }

  return (
    <div className="space-y-2 border-t border-border/40 pt-3 text-xs">
      <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
        <Sparkles className="h-3.5 w-3.5 text-primary" />
        <span>Reusable i+1 Work Chunks</span>
      </div>

      <div className="divide-y divide-border/35">
        {chunks.map((chunk, idx) => {
          const key = chunk.phrase.toLowerCase().trim();
          const isSaved = Boolean(savedKeys[key]);
          const isSaving = savingKey === key;

          return (
            <div
              key={idx}
              className="flex flex-wrap items-center justify-between gap-2 py-2 first:pt-0 last:pb-0"
            >
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-foreground">
                    &ldquo;{chunk.phrase}&rdquo;
                  </span>
                  <span className="font-mono text-[10px] text-primary">
                    {chunk.targetCefr}
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  {chunk.usageNote}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <TtsPlayButton
                  text={chunk.phrase}
                  speed={ttsSpeed}
                  label="Hear"
                />
                <CopyPhraseButton text={chunk.phrase} />
                <button
                  type="button"
                  disabled={isSaved || isSaving}
                  onClick={() => void handleSaveChunk(chunk)}
                  className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-white/[0.06] hover:text-foreground disabled:opacity-60"
                >
                  {isSaving ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : isSaved ? (
                    <>
                      <BookmarkCheck className="h-3.5 w-3.5 text-emerald-400" />
                      <span className="text-emerald-300">Saved</span>
                    </>
                  ) : (
                    <>
                      <BookmarkPlus className="h-3.5 w-3.5 text-primary" />
                      <span>Save</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
