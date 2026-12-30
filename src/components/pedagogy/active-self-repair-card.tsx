"use client";

import * as React from "react";
import { CheckCircle2, EyeOff, RotateCcw, Sparkles } from "lucide-react";
import {
  evaluateActiveSelfRepair,
  type SelfRepairEvaluation,
} from "@/lib/srs/fsrs";
import { VoiceInputButton } from "@/components/speech/voice-input-button";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

interface ActiveSelfRepairCardProps {
  targetRewrite: string;
  originalDraft?: string;
  spanishSupport?: boolean;
  allowVoice?: boolean;
  onMaskChange?: (masked: boolean) => void;
}

export function ActiveSelfRepairCard({
  targetRewrite,
  originalDraft,
  spanishSupport = false,
  allowVoice = false,
  onMaskChange,
}: ActiveSelfRepairCardProps) {
  const [active, setActive] = React.useState(false);
  const [attempt, setAttempt] = React.useState("");
  const [result, setResult] = React.useState<SelfRepairEvaluation | null>(null);

  function startChallenge() {
    setActive(true);
    setResult(null);
    onMaskChange?.(true);
  }

  function cancelChallenge() {
    setActive(false);
    setResult(null);
    onMaskChange?.(false);
  }

  function handleVerify() {
    const evalRes = evaluateActiveSelfRepair({
      targetRewrite,
      repairAttempt: attempt,
      originalFaultyDraft: originalDraft,
    });
    setResult(evalRes);
    if (evalRes.passed) {
      onMaskChange?.(false);
    }
  }

  if (!active && !result?.passed) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary/[0.05] px-4 py-3 text-xs">
        <div className="space-y-0.5">
          <p className="font-semibold text-foreground">
            {spanishSupport
              ? "Fijar en Memoria (20s Auto-Reparación — Swain Modified Output)"
              : "20s Immediate Self-Repair (Modified Output Consolidation)"}
          </p>
          <p className="text-muted-foreground">
            {spanishSupport
              ? "Solo leer la corrección se olvida rápido. Ocultala un instante y reescribila desde tu memoria."
              : "Reading a rewrite passively fades quickly. Hide the model above and reproduce the upgraded phrasing from memory."}
          </p>
        </div>

        <Button type="button" size="sm" onClick={startChallenge}>
          <EyeOff className="h-3.5 w-3.5" />
          Hide &amp; Repair
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-xl border border-primary/35 bg-card/60 p-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-primary">
          <Sparkles className="h-3.5 w-3.5" />
          Active Modified Output (Model Hidden)
        </span>
        {!result?.passed && (
          <button
            type="button"
            onClick={cancelChallenge}
            className="text-[11px] text-muted-foreground hover:text-foreground"
          >
            Peek again
          </button>
        )}
      </div>

      <Textarea
        rows={3}
        maxLength={2500}
        value={attempt}
        disabled={Boolean(result?.passed)}
        onChange={(e) => {
          setAttempt(e.target.value);
          if (result && !result.passed) setResult(null);
        }}
        placeholder={
          spanishSupport
            ? "Reescribí o dictá la versión mejorada en inglés sin mirar arriba..."
            : "Reproduce the upgraded English phrasing from memory without peeking..."
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {allowVoice && !result?.passed && (
            <VoiceInputButton
              onFinalTranscriptChunk={(chunk) =>
                setAttempt((prev) => (prev ? `${prev} ${chunk}` : chunk))
              }
            />
          )}
          <span className="font-mono text-[10px] text-muted-foreground">
            Zero AI quota • Syntactic encoding check
          </span>
        </div>

        {!result?.passed ? (
          <Button
            type="button"
            size="sm"
            disabled={attempt.trim().length < 10}
            onClick={handleVerify}
          >
            Verify Self-Repair
          </Button>
        ) : (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setAttempt("");
              setResult(null);
              startChallenge();
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Practice Again
          </Button>
        )}
      </div>

      {result && (
        <div
          className={cn(
            "rounded-lg border p-3",
            result.passed
              ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-100"
              : "border-amber-500/35 bg-amber-500/10 text-amber-100"
          )}
        >
          <p className="flex items-center gap-1.5 font-semibold">
            {result.passed && (
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            )}
            <span>
              {result.passed
                ? `Self-Repair Verified (${result.recallPercent}% key structure recalled)`
                : `Keep Refining (${result.recallPercent}% key structure recalled)`}
            </span>
          </p>
          <p className="mt-1 opacity-90">{result.coachingNote}</p>
        </div>
      )}
    </div>
  );
}
