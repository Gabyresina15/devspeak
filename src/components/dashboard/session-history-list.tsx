"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronDown, ChevronUp } from "lucide-react";
import type { ErrorCategory, Json, ModuleType } from "@/types/database";
import { ERROR_CATEGORY_LABELS } from "@/lib/validations/domain";
import { CopyPhraseButton } from "@/components/ui/copy-phrase-button";
import { TtsPlayButton } from "@/components/speech/tts-play-button";

export interface SessionHistoryErrorItem {
  id: string;
  patternKey: string;
  category: ErrorCategory;
  originalPhrase: string;
  correctedPhrase: string;
  recurrenceCount: number;
}

export interface SessionHistoryEntry {
  id: string;
  module: ModuleType;
  moduleLabel: string;
  cefrLevelAtSession: string;
  scenarioTitle: string;
  clarityScore: number | null;
  grammarScore: number | null;
  naturalnessScore: number | null;
  vocabularyScore: number | null;
  durationSeconds: number | null;
  completedAt: string;
  evaluationReport: Json | null;
  linkedErrors: SessionHistoryErrorItem[];
}

interface SessionHistoryListProps {
  sessions: SessionHistoryEntry[];
  ttsSpeed: number;
}

function asRecord(val: Json | null): Record<string, Json | undefined> | null {
  if (!val || typeof val !== "object" || Array.isArray(val)) return null;
  return val;
}

export function SessionHistoryList({
  sessions,
  ttsSpeed,
}: SessionHistoryListProps) {
  const [expandedId, setExpandedId] = React.useState<string | null>(null);

  if (sessions.length === 0) {
    return (
      <p className="py-4 text-xs text-muted-foreground">
        No completed sessions yet. Start a{" "}
        <Link href="/simulator" className="text-primary hover:underline">
          Simulator scenario
        </Link>{" "}
        or{" "}
        <Link href="/async-lab" className="text-primary hover:underline">
          Async draft
        </Link>{" "}
        to record your first report.
      </p>
    );
  }

  return (
    <div className="divide-y divide-border/40">
      {sessions.map((session) => {
        const isOpen = expandedId === session.id;
        const report = asRecord(session.evaluationReport);

        const executiveSummary =
          typeof report?.executiveSummary === "string"
            ? report.executiveSummary
            : typeof report?.toneAndImpactSummary === "string"
              ? report.toneAndImpactSummary
              : typeof report?.ideaStructureFeedback === "string"
                ? report.ideaStructureFeedback
                : null;

        const seniorRewrite =
          typeof report?.seniorGlobalRewrite === "string"
            ? report.seniorGlobalRewrite
            : null;

        const spokenReformulation =
          typeof report?.naturalSpokenReformulation === "string"
            ? report.naturalSpokenReformulation
            : null;

        const actionableImprovements = Array.isArray(
          report?.actionableImprovements
        )
          ? report.actionableImprovements
              .map((entry) => asRecord(entry ?? null))
              .filter(
                (
                  entry
                ): entry is Record<string, Json | undefined> => entry !== null
              )
          : [];

        const avgScore =
          session.clarityScore !== null
            ? Math.round(
                ((session.clarityScore ?? 0) +
                  (session.grammarScore ?? 0) +
                  (session.naturalnessScore ?? 0) +
                  (session.vocabularyScore ?? 0)) /
                  4
              )
            : null;

        return (
          <div key={session.id} className="py-3.5 text-xs first:pt-0">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                  <span className="font-medium text-foreground">
                    {session.moduleLabel}
                  </span>
                  <span>•</span>
                  <span className="font-mono">{session.cefrLevelAtSession}</span>
                  <span>•</span>
                  <span className="font-mono tabular-nums">
                    {new Date(session.completedAt).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                    })}
                  </span>
                  {session.linkedErrors.length > 0 && (
                    <>
                      <span>•</span>
                      <span className="font-mono tabular-nums text-amber-300">
                        {session.linkedErrors.length} pattern
                        {session.linkedErrors.length === 1 ? "" : "s"}
                      </span>
                    </>
                  )}
                </div>
                <p className="mt-0.5 truncate text-sm font-medium text-foreground">
                  {session.scenarioTitle}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-3">
                {avgScore !== null && (
                  <span className="font-mono text-xs tabular-nums text-muted-foreground">
                    Score <strong className="text-foreground">{avgScore}</strong>
                    /100
                  </span>
                )}

                <button
                  type="button"
                  onClick={() =>
                    setExpandedId((prev) =>
                      prev === session.id ? null : session.id
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-white/[0.05] hover:text-foreground"
                >
                  {isOpen ? (
                    <>
                      Hide
                      <ChevronUp className="h-3.5 w-3.5" />
                    </>
                  ) : (
                    <>
                      Inspect
                      <ChevronDown className="h-3.5 w-3.5" />
                    </>
                  )}
                </button>
              </div>
            </div>

            {isOpen && (
              <div className="mt-3 space-y-3 border-l-2 border-border/60 pl-4 pt-1">
                <div className="flex flex-wrap gap-4 font-mono text-[11px] tabular-nums text-muted-foreground">
                  <span>Clarity {session.clarityScore ?? "—"}</span>
                  <span>Grammar {session.grammarScore ?? "—"}</span>
                  <span>Naturalness {session.naturalnessScore ?? "—"}</span>
                  <span>Vocabulary {session.vocabularyScore ?? "—"}</span>
                </div>

                {executiveSummary && (
                  <p className="leading-relaxed text-muted-foreground">
                    {executiveSummary}
                  </p>
                )}

                {seniorRewrite && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-emerald-300">
                        Senior Rewrite
                      </span>
                      <CopyPhraseButton text={seniorRewrite} />
                    </div>
                    <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-zinc-200">
                      {seniorRewrite}
                    </pre>
                  </div>
                )}

                {spokenReformulation && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-emerald-300">
                        Natural Spoken Delivery
                      </span>
                      <div className="flex items-center gap-1">
                        <TtsPlayButton
                          text={spokenReformulation}
                          speed={ttsSpeed}
                          label="Listen"
                        />
                        <CopyPhraseButton text={spokenReformulation} />
                      </div>
                    </div>
                    <p className="leading-relaxed text-zinc-200">
                      &ldquo;{spokenReformulation}&rdquo;
                    </p>
                  </div>
                )}

                {actionableImprovements.length > 0 && (
                  <div className="space-y-2 pt-1">
                    {actionableImprovements.map((imp, idx) => {
                      const area =
                        typeof imp.area === "string" ? imp.area : "Upgrade";
                      const before =
                        typeof imp.beforeExample === "string"
                          ? imp.beforeExample
                          : "";
                      const after =
                        typeof imp.afterExample === "string"
                          ? imp.afterExample
                          : "";
                      return (
                        <div key={idx} className="space-y-0.5">
                          <div className="flex items-center justify-between">
                            <span className="font-medium text-foreground">
                              {area}
                            </span>
                            {after && <CopyPhraseButton text={after} />}
                          </div>
                          {before && (
                            <p className="text-red-300/80 line-through">
                              {before}
                            </p>
                          )}
                          {after && (
                            <p className="text-emerald-300">{after}</p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {session.linkedErrors.length > 0 && (
                  <div className="space-y-1.5 border-t border-border/40 pt-2">
                    <span className="text-[11px] font-medium text-muted-foreground">
                      Captured Vault Patterns:
                    </span>
                    {session.linkedErrors.map((err) => (
                      <div
                        key={err.id}
                        className="flex flex-wrap items-center justify-between gap-2"
                      >
                        <div>
                          <span className="text-muted-foreground">
                            [{ERROR_CATEGORY_LABELS[err.category]}]{" "}
                          </span>
                          <span className="text-red-300/80 line-through">
                            {err.originalPhrase}
                          </span>{" "}
                          <span className="text-emerald-300">
                            → {err.correctedPhrase}
                          </span>
                        </div>
                        <CopyPhraseButton text={err.correctedPhrase} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
