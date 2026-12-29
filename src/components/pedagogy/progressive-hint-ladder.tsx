"use client";

import * as React from "react";
import { ChevronRight, Lightbulb } from "lucide-react";

export interface ProgressiveHintsData {
  level1Keywords: string[];
  level2SentenceStarter: string;
  level3ModelExample: string;
  hintNoteEs: string | null;
}

interface ProgressiveHintLadderProps {
  hints: ProgressiveHintsData | null;
  cefrLevel: string;
  unlockedTier: 0 | 1 | 2 | 3;
  onUnlockTier: (nextTier: 1 | 2 | 3) => void;
  onInsertText?: (snippet: string) => void;
}

export function ProgressiveHintLadder({
  hints,
  cefrLevel,
  unlockedTier,
  onUnlockTier,
  onInsertText,
}: ProgressiveHintLadderProps) {
  if (!hints) return null;

  return (
    <div className="space-y-2.5 border-t border-border/40 pt-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
            <Lightbulb className="h-3.5 w-3.5 text-primary" />
            <span>Hints ({cefrLevel}):</span>
          </span>

          {([1, 2, 3] as const).map((tier) => {
            const labels = {
              1: "1. Keywords",
              2: "2. Starter",
              3: "3. Model",
            };
            const active = unlockedTier >= tier;
            return (
              <button
                key={tier}
                type="button"
                onClick={() => onUnlockTier(tier)}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                  active
                    ? "bg-white/[0.08] text-foreground"
                    : "text-muted-foreground hover:bg-white/[0.04] hover:text-foreground"
                }`}
              >
                {labels[tier]}
                {!active && <ChevronRight className="h-3 w-3 opacity-60" />}
              </button>
            );
          })}
        </div>

        <span className="font-mono text-[11px] text-muted-foreground">
          {unlockedTier < 3 ? "+5 XP retrieval bonus active" : "Model viewed"}
        </span>
      </div>

      {hints.hintNoteEs && unlockedTier >= 1 && (
        <p className="text-[11px] text-muted-foreground">{hints.hintNoteEs}</p>
      )}

      {unlockedTier >= 1 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {hints.level1Keywords.map((kw, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => onInsertText?.(kw)}
              className="rounded border border-border/60 bg-white/[0.03] px-2 py-0.5 font-mono text-[11px] text-foreground transition-colors hover:border-primary/40 hover:bg-primary/10"
            >
              + {kw}
            </button>
          ))}
        </div>
      )}

      {unlockedTier >= 2 && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-l-2 border-primary/40 pl-3">
          <p className="font-mono text-xs text-foreground">
            {hints.level2SentenceStarter}
          </p>
          {onInsertText && (
            <button
              type="button"
              onClick={() => onInsertText(hints.level2SentenceStarter)}
              className="text-[11px] font-medium text-primary hover:underline"
            >
              Insert frame
            </button>
          )}
        </div>
      )}

      {unlockedTier >= 3 && (
        <p className="border-l-2 border-amber-400/40 pl-3 text-xs leading-relaxed text-muted-foreground">
          <span className="font-medium text-foreground">Model: </span>
          &ldquo;{hints.level3ModelExample}&rdquo;
        </p>
      )}
    </div>
  );
}
