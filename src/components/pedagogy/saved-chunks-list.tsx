"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import type { Database } from "@/types/database";
import { Badge } from "@/components/ui/badge";
import { CopyPhraseButton } from "@/components/ui/copy-phrase-button";
import { TtsPlayButton } from "@/components/speech/tts-play-button";

type SavedChunkRow = Database["public"]["Tables"]["saved_chunks"]["Row"];

interface SavedChunksListProps {
  initialChunks: SavedChunkRow[];
  ttsSpeed: number;
}

export function SavedChunksList({
  initialChunks,
  ttsSpeed,
}: SavedChunksListProps) {
  const router = useRouter();
  const [chunks, setChunks] = React.useState<SavedChunkRow[]>(initialChunks);

  async function handleDelete(id: string) {
    const response = await fetch(`/api/chunks?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (response.ok) {
      setChunks((prev) => prev.filter((c) => c.id !== id));
      router.refresh();
    }
  }

  if (chunks.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
        No saved Work Chunks yet. Save reusable <code>i+1</code> engineering
        expressions in 1 click during Simulator roleplays or Async Writing
        evaluations.
      </div>
    );
  }

  return (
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
          </div>
        </div>
      ))}
    </div>
  );
}
