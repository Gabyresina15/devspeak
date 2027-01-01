"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  BrainCircuit,
  Code2,
  FileBarChart2,
  HelpCircle,
  Loader2,
  Send,
  SlidersHorizontal,
  Volume2,
} from "lucide-react";
import type { CefrLevel, DevRole } from "@/types/database";
import type {
  LlmProgressiveHints,
  LlmScaffolding,
  LlmSessionReport,
  LlmWorkChunk,
} from "@/lib/validations/ai";
import type { PersistedVaultErrorSummary } from "@/lib/srs/vault-service";
import type { SimulatorScenario } from "@/lib/simulator/scenarios";
import type { EngagementRewardSummary } from "@/lib/engagement/service";
import { getCurrentTimestampMs } from "@/lib/srs/scheduler";
import { ERROR_CATEGORY_LABELS } from "@/lib/validations/domain";
import { ProgressiveHintLadder } from "@/components/pedagogy/progressive-hint-ladder";
import { WorkChunksPanel } from "@/components/pedagogy/work-chunks-panel";
import { RewardToast } from "@/components/pedagogy/reward-toast";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { CopyPhraseButton } from "@/components/ui/copy-phrase-button";
import { SecretSafetyNotice } from "@/components/security/secret-safety-notice";
import { WorkContextPasteNotice } from "@/components/security/work-context-paste-notice";
import { TtsPlayButton } from "@/components/speech/tts-play-button";
import { VoiceInputButton } from "@/components/speech/voice-input-button";
import { AiWaitStatus } from "@/components/ui/ai-wait-status";
import { publishEngagementNav } from "@/lib/engagement/xp-events";
import {
  browserSpeechProvider,
  useBrowserSpeechCapabilities,
} from "@/lib/speech/browser-speech";

interface ChatTurnItem {
  id: string;
  actor: "assistant" | "user";
  content: string;
  modality: "text" | "voice";
  microCoachNote?: string;
  reformulatedLearnerTurn?: string;
  autonomyNote?: string | null;
  workChunks?: LlmWorkChunk[];
  savedErrors?: PersistedVaultErrorSummary[];
}

interface SimulatorWorkspaceProps {
  scenarios: SimulatorScenario[];
  cefrLevel: CefrLevel;
  devRole: DevRole;
  spanishSupport: boolean;
  ttsSpeed: number;
  recommendedScenarioId?: string | null;
}

export function SimulatorWorkspace({
  scenarios,
  cefrLevel,
  spanishSupport,
  ttsSpeed,
  recommendedScenarioId,
}: SimulatorWorkspaceProps) {
  const router = useRouter();

  const isFoundationBand = cefrLevel === "A1" || cefrLevel === "A2";
  const isRemoteReadyBand = cefrLevel === "B1" || cefrLevel === "B2";

  const [activeSessionId, setActiveSessionId] = React.useState<string | null>(
    null
  );
  const [selectedScenario, setSelectedScenario] =
    React.useState<SimulatorScenario | null>(null);
  const [turns, setTurns] = React.useState<ChatTurnItem[]>([]);
  const [activeScaffolding, setActiveScaffolding] =
    React.useState<LlmScaffolding | null>(null);
  const [activeProgressiveHints, setActiveProgressiveHints] =
    React.useState<LlmProgressiveHints | null>(null);
  const [unlockedHintTier, setUnlockedHintTier] = React.useState<0 | 1 | 2 | 3>(
    0
  );
  const [latestReward, setLatestReward] =
    React.useState<EngagementRewardSummary | null>(null);
  const [draftMessage, setDraftMessage] = React.useState("");
  const [draftCapturedViaVoice, setDraftCapturedViaVoice] =
    React.useState(false);
  const [requestHintNextTurn, setRequestHintNextTurn] = React.useState(false);
  const [autoPlayTts, setAutoPlayTts] = React.useState<boolean>(
    cefrLevel === "A1" || cefrLevel === "A2"
  );
  const speechCaps = useBrowserSpeechCapabilities();

  const [startingId, setStartingId] = React.useState<string | null>(null);
  const [customModeOpen, setCustomModeOpen] = React.useState<boolean>(false);
  const [customContextDraft, setCustomContextDraft] =
    React.useState<string>("");
  const [activeCodeSnippet, setActiveCodeSnippet] = React.useState<
    string | null
  >(null);
  const [sendingTurn, setSendingTurn] = React.useState(false);
  const [completingSession, setCompletingSession] = React.useState(false);
  const [errorBanner, setErrorBanner] = React.useState<string | null>(null);
  const [fallbackBanner, setFallbackBanner] = React.useState<string | null>(
    null
  );
  const sessionStartMsRef = React.useRef<number>(0);

  const [sessionReport, setSessionReport] =
    React.useState<LlmSessionReport | null>(null);
  const [totalSessionVaultErrors, setTotalSessionVaultErrors] = React.useState<
    PersistedVaultErrorSummary[]
  >([]);

  const learnerTurnCount = React.useMemo(
    () => turns.filter((t) => t.actor === "user").length,
    [turns]
  );

  async function handleStartScenario(scenario: SimulatorScenario) {
    setErrorBanner(null);
    setFallbackBanner(null);
    setSessionReport(null);
    setTotalSessionVaultErrors([]);
    setStartingId(scenario.id);

    try {
      const response = await fetch("/api/simulator/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scenarioId: scenario.id,
          customContext:
            customContextDraft.trim().length >= 12
              ? customContextDraft.trim()
              : null,
        }),
      });

      const payload = (await response.json()) as {
        sessionId?: string;
        scenarioTitle?: string;
        codeSnippet?: string | null;
        secretsRedacted?: boolean;
        openingMessage?: string;
        initialScaffolding?: LlmScaffolding | null;
        initialProgressiveHints?: LlmProgressiveHints | null;
        error?: string;
      };

      if (!response.ok || !payload.sessionId || !payload.openingMessage) {
        setErrorBanner(payload.error ?? "Failed to start simulation.");
        return;
      }

      setSelectedScenario({
        ...scenario,
        title: payload.scenarioTitle ?? scenario.title,
      });
      setActiveCodeSnippet(payload.codeSnippet ?? scenario.codeSnippet ?? null);
      if (payload.secretsRedacted) {
        setFallbackBanner(
          "Detected and redacted credential-like tokens from your real-work briefing before saving."
        );
      }
      setActiveSessionId(payload.sessionId);
      sessionStartMsRef.current = getCurrentTimestampMs();
      setActiveScaffolding(payload.initialScaffolding ?? null);
      setActiveProgressiveHints(payload.initialProgressiveHints ?? null);
      setUnlockedHintTier(0);
      setLatestReward(null);
      setTurns([
        {
          id: "turn-0",
          actor: "assistant",
          content: payload.openingMessage,
          modality: "text",
        },
      ]);
      setDraftMessage("");
      if (autoPlayTts && speechCaps.tts) {
        void browserSpeechProvider.speakTts({
          text: payload.openingMessage,
          rate: ttsSpeed,
        });
      }
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : "Network error starting scenario."
      );
    } finally {
      setStartingId(null);
    }
  }

  async function handleSendTurn(
    event?: React.FormEvent,
    overrideModality: "text" | "voice" = "text"
  ) {
    if (event) event.preventDefault();
    if (!activeSessionId || !draftMessage.trim() || sendingTurn) return;

    setErrorBanner(null);
    setSendingTurn(true);

    try {
      const response = await fetch("/api/simulator/turn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: activeSessionId,
          message: draftMessage.trim(),
          inputModality: overrideModality,
          explicitHintRequested: requestHintNextTurn,
          highestHintTierUsed: unlockedHintTier,
        }),
      });

      const payload = (await response.json()) as {
        userTurnIndex?: number;
        sanitizedUserContent?: string;
        interlocutorReply?: string;
        microCoachNote?: string;
        reformulatedLearnerTurn?: string;
        autonomyNote?: string | null;
        workChunks?: LlmWorkChunk[];
        progressiveHints?: LlmProgressiveHints | null;
        scaffolding?: LlmScaffolding | null;
        savedErrors?: PersistedVaultErrorSummary[];
        reward?: EngagementRewardSummary;
        fallbackNotice?: string | null;
        error?: string;
      };

      if (!response.ok || !payload.interlocutorReply) {
        setErrorBanner(
          payload.error ??
            "Could not process turn. Your text is preserved in the composer."
        );
        return;
      }

      if (payload.fallbackNotice) {
        setFallbackBanner(payload.fallbackNotice);
      }

      const newErrors = payload.savedErrors ?? [];
      if (newErrors.length > 0) {
        setTotalSessionVaultErrors((prev) => [...newErrors, ...prev]);
      }

      const idx = payload.userTurnIndex ?? turns.length;
      setTurns((prev) => [
        ...prev,
        {
          id: `turn-${idx}`,
          actor: "user",
          content: payload.sanitizedUserContent ?? draftMessage.trim(),
          modality: overrideModality,
          microCoachNote: payload.microCoachNote,
          reformulatedLearnerTurn: payload.reformulatedLearnerTurn,
          autonomyNote: payload.autonomyNote ?? null,
          workChunks: payload.workChunks ?? [],
          savedErrors: newErrors,
        },
        {
          id: `turn-${idx + 1}`,
          actor: "assistant",
          content: payload.interlocutorReply ?? "",
          modality: "text",
        },
      ]);

      setActiveScaffolding(payload.scaffolding ?? null);
      setActiveProgressiveHints(payload.progressiveHints ?? null);
      setUnlockedHintTier(0);
      if (payload.reward) {
        setLatestReward(payload.reward);
        publishEngagementNav({
          weeklyXp: payload.reward.weeklyXp,
          currentStreak: payload.reward.currentStreak,
        });
      }
      setDraftMessage("");
      setDraftCapturedViaVoice(false);
      setRequestHintNextTurn(false);
      if (autoPlayTts && speechCaps.tts && payload.interlocutorReply) {
        void browserSpeechProvider.speakTts({
          text: payload.interlocutorReply,
          rate: ttsSpeed,
        });
      }
    } catch (err) {
      setErrorBanner(
        err instanceof Error
          ? err.message
          : "Network error sending message. Your draft was not lost."
      );
    } finally {
      setSendingTurn(false);
    }
  }

  async function handleCompleteSession() {
    if (!activeSessionId || learnerTurnCount === 0) return;

    setErrorBanner(null);
    setCompletingSession(true);

    const elapsedSec = Math.max(
      10,
      Math.round((getCurrentTimestampMs() - sessionStartMsRef.current) / 1000)
    );

    try {
      const response = await fetch("/api/simulator/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: activeSessionId,
          durationSeconds: elapsedSec,
        }),
      });

      const payload = (await response.json()) as {
        report?: LlmSessionReport;
        savedErrors?: PersistedVaultErrorSummary[];
        reward?: EngagementRewardSummary;
        fallbackNotice?: string | null;
        error?: string;
      };

      if (!response.ok || !payload.report) {
        setErrorBanner(payload.error ?? "Could not generate session report.");
        return;
      }

      if (payload.fallbackNotice) {
        setFallbackBanner(payload.fallbackNotice);
      }

      const extraErrors = payload.savedErrors ?? [];
      if (extraErrors.length > 0) {
        setTotalSessionVaultErrors((prev) => [...extraErrors, ...prev]);
      }

      setSessionReport(payload.report);
      if (payload.reward) {
        setLatestReward(payload.reward);
        publishEngagementNav({
          weeklyXp: payload.reward.weeklyXp,
          currentStreak: payload.reward.currentStreak,
        });
      }
      router.refresh();
    } catch (err) {
      setErrorBanner(
        err instanceof Error
          ? err.message
          : "Network error generating session report."
      );
    } finally {
      setCompletingSession(false);
    }
  }

  function resetToCatalog() {
    browserSpeechProvider.stopTts();
    setActiveSessionId(null);
    setSelectedScenario(null);
    setActiveCodeSnippet(null);
    setTurns([]);
    setSessionReport(null);
    setActiveScaffolding(null);
    setActiveProgressiveHints(null);
    setErrorBanner(null);
    setFallbackBanner(null);
  }

  // 1. END-OF-SESSION REPORT (Centered Focus Canvas, Zero Stacked Cards)
  if (sessionReport && selectedScenario) {
    return (
      <div className="mx-auto max-w-3xl space-y-8">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border/45 pb-4">
          <div>
            <span className="font-mono text-[11px] uppercase tracking-wider text-emerald-300">
              Session Report • CEFR {cefrLevel}
            </span>
            <h1 className="mt-0.5 text-xl font-semibold tracking-tight">
              {selectedScenario.title}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={resetToCatalog}>
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Change Scenario
            </Button>
            <Button asChild size="sm">
              <Link href="/vault">
                <BrainCircuit className="h-3.5 w-3.5" />
                Error Vault ({totalSessionVaultErrors.length})
              </Link>
            </Button>
          </div>
        </header>

        <RewardToast reward={latestReward} />

        {fallbackBanner && (
          <p className="text-xs text-amber-200/90">{fallbackBanner}</p>
        )}

        {/* Single Compact 4-Score Strip */}
        <div className="grid grid-cols-2 gap-y-4 border-y border-border/45 py-4 sm:grid-cols-4 sm:gap-y-0 sm:divide-x sm:divide-border/45">
          <div className="pr-4 sm:px-4 sm:first:pl-0">
            <span className="text-[11px] text-muted-foreground">Clarity</span>
            <p className="mt-0.5 font-mono text-2xl font-semibold tabular-nums text-primary">
              {sessionReport.clarityScore}
            </p>
          </div>
          <div className="pl-4 sm:px-4">
            <span className="text-[11px] text-muted-foreground">Grammar</span>
            <p className="mt-0.5 font-mono text-2xl font-semibold tabular-nums">
              {sessionReport.grammarScore}
            </p>
          </div>
          <div className="pr-4 sm:px-4">
            <span className="text-[11px] text-muted-foreground">
              Naturalness
            </span>
            <p className="mt-0.5 font-mono text-2xl font-semibold tabular-nums">
              {sessionReport.naturalnessScore}
            </p>
          </div>
          <div className="pl-4 sm:px-4 sm:last:pr-0">
            <span className="text-[11px] text-muted-foreground">
              Vocabulary
            </span>
            <p className="mt-0.5 font-mono text-2xl font-semibold tabular-nums text-emerald-300">
              {sessionReport.vocabularyScore}
            </p>
          </div>
        </div>

        <section className="space-y-3 text-sm leading-relaxed">
          <p className="text-muted-foreground">
            {sessionReport.executiveSummary}
          </p>
          <p className="border-l-2 border-primary/50 pl-3.5 text-xs text-foreground">
            <strong>Next CEFR Step:</strong> {sessionReport.cefrProgressNote}
          </p>
          {sessionReport.vocabularyUsedHighlights.length > 0 && (
            <p className="text-xs text-muted-foreground">
              <strong className="text-foreground">Effective terms used: </strong>
              {sessionReport.vocabularyUsedHighlights.join(" • ")}
            </p>
          )}
        </section>

        <section className="space-y-4 border-t border-border/45 pt-6">
          <h2 className="text-sm font-semibold">
            Actionable Communication Upgrades
          </h2>
          <div className="divide-y divide-border/40">
            {sessionReport.actionableImprovements.map((imp, idx) => (
              <div key={idx} className="space-y-2 py-4 text-xs first:pt-0">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-foreground">
                    {imp.area}
                  </span>
                  <CopyPhraseButton text={imp.afterExample} />
                </div>
                <p className="text-red-300/80 line-through">
                  {imp.beforeExample}
                </p>
                <p className="font-medium text-emerald-300">
                  {imp.afterExample}
                </p>
                <p className="text-muted-foreground">{imp.whyItMatters}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  // 2. SCENARIO SELECTION CATALOG (Clean Minimal List/Grid)
  if (!activeSessionId || !selectedScenario) {
    return (
      <div className="space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
              Remote Work Simulator
            </h1>
            <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
              {spanishSupport
                ? "Elegí un escenario estándar o pegá tus commits / PR / oferta laboral real para ensayar tu reunión de mañana."
                : "Select a scenario or attach your real Git commits, PR summary, or target Job Description for 1:1 transfer."}
            </p>
          </div>

          <Button
            type="button"
            variant={
              customModeOpen || customContextDraft.trim().length >= 12
                ? "default"
                : "outline"
            }
            size="sm"
            onClick={() => setCustomModeOpen((prev) => !prev)}
          >
            <Code2 className="h-3.5 w-3.5" />
            {customContextDraft.trim().length >= 12
              ? "Real-Work Context Armed"
              : "Prep My Real Work / Interview"}
          </Button>
        </header>

        {customModeOpen && (
          <div className="space-y-3 rounded-xl border border-primary/35 bg-card/55 p-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-primary">
                {spanishSupport
                  ? "Usá tu trabajo real de hoy (commits, PR o entrevista)"
                  : "Practice With Your Real Work (Commits, PR, or Job Offer)"}
              </span>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setCustomContextDraft(
                      "Yesterday's commits:\n- fix(auth): handle expired refresh token on Safari\n- test(checkout): add idempotency check\nToday's goal: deploy v1.8 to staging.\nBlocker: waiting on webhook signing secret from DevOps."
                    )
                  }
                  className="rounded border border-border/70 bg-background/60 px-2 py-0.5 font-mono text-[10px] text-muted-foreground hover:text-foreground"
                >
                  + Standup Commits Sample
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setCustomContextDraft(
                      "Role: Senior Full-Stack Engineer (Remote US).\nStack: Next.js, TypeScript, PostgreSQL, AWS.\nRequirements: own end-to-end features, optimize slow SQL queries, collaborate asynchronously across time zones."
                    )
                  }
                  className="rounded border border-border/70 bg-background/60 px-2 py-0.5 font-mono text-[10px] text-muted-foreground hover:text-foreground"
                >
                  + Job Description Sample
                </button>
                {customContextDraft && (
                  <button
                    type="button"
                    onClick={() => setCustomContextDraft("")}
                    className="rounded border border-border/70 px-2 py-0.5 font-mono text-[10px] text-red-300 hover:bg-red-500/10"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            <Textarea
              rows={4}
              maxLength={2400}
              value={customContextDraft}
              onChange={(e) => setCustomContextDraft(e.target.value)}
              placeholder={
                spanishSupport
                  ? "Pegá acá tus commits reales (`git log --oneline -5`), resumen de tu PR o los requisitos de la oferta laboral en inglés/español y luego tocá cualquier tarjeta abajo..."
                  : "Paste your real `git log --oneline -5`, PR summary, or target Job Description here, then click any scenario card below..."
              }
              className="font-mono text-xs"
            />

            <WorkContextPasteNotice spanishSupport={spanishSupport} />
            <SecretSafetyNotice showSpanish={spanishSupport} />
          </div>
        )}

        {errorBanner && (
          <p className="flex items-center gap-1.5 text-xs text-red-300">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
            <span>{errorBanner}</span>
          </p>
        )}

        <div className="grid gap-3 md:grid-cols-2">
          {scenarios.map((scenario) => {
            const loadingThis = startingId === scenario.id;
            const isRecommended = recommendedScenarioId === scenario.id;
            return (
              <button
                key={scenario.id}
                type="button"
                disabled={startingId !== null}
                onClick={() => void handleStartScenario(scenario)}
                className={`group flex flex-col justify-between rounded-xl border p-4 text-left transition-all hover:border-primary/45 hover:bg-card/80 disabled:opacity-60 ${
                  isRecommended
                    ? "border-primary/60 bg-primary/[0.07] ring-1 ring-primary/30"
                    : "border-border/60 bg-card/45"
                }`}
              >
                {isRecommended && (
                  <span className="mb-2 w-fit rounded bg-primary/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-primary">
                    Recommended after your unit
                  </span>
                )}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span className="font-mono text-primary">
                      {scenario.badgeLabel}
                    </span>
                    <span>vs. {scenario.interlocutorRole}</span>
                  </div>
                  <h2 className="text-sm font-semibold text-foreground">
                    {scenario.title}
                  </h2>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {spanishSupport
                      ? scenario.descriptionEs
                      : scenario.descriptionEn}
                  </p>
                </div>

                <div className="mt-4 flex items-center gap-1 text-xs font-medium text-primary">
                  {loadingThis ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Starting...</span>
                    </>
                  ) : (
                    <>
                      <span>Enter Focus Session</span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // 3. ACTIVE SESSION — CENTERED FOCUS MODE (max-w-3xl mx-auto)
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Slim Focus Toolbar */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border/45 pb-3.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
            <span>{selectedScenario.interlocutorRole}</span>
            <span>•</span>
            <span className="font-mono tabular-nums">
              {learnerTurnCount} turn{learnerTurnCount === 1 ? "" : "s"}
            </span>
            {totalSessionVaultErrors.length > 0 && (
              <>
                <span>•</span>
                <span className="font-mono tabular-nums text-amber-300">
                  {totalSessionVaultErrors.length} in Vault
                </span>
              </>
            )}
          </div>
          <h1 className="truncate text-base font-semibold tracking-tight sm:text-lg">
            {selectedScenario.title}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {speechCaps.hydrated && speechCaps.tts && (
            <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-muted-foreground">
              <Volume2 className="h-3.5 w-3.5 text-primary" />
              <span>Auto-TTS</span>
              <Switch
                aria-label="Toggle automatic TTS playback"
                checked={autoPlayTts}
                onCheckedChange={(checked) => {
                  setAutoPlayTts(checked);
                  if (!checked) {
                    browserSpeechProvider.stopTts();
                  }
                }}
              />
            </label>
          )}

          <Button
            variant="ghost"
            size="sm"
            onClick={resetToCatalog}
            className="h-8 text-xs text-muted-foreground"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Change Scenario
          </Button>

          <Button
            size="sm"
            variant={learnerTurnCount >= 2 ? "default" : "outline"}
            disabled={learnerTurnCount === 0 || completingSession || sendingTurn}
            onClick={() => void handleCompleteSession()}
            className="h-8 text-xs"
          >
            {completingSession ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Scoring...
              </>
            ) : (
              <>
                <FileBarChart2 className="h-3.5 w-3.5" />
                End &amp; Report
              </>
            )}
          </Button>
        </div>
      </header>

      <RewardToast reward={latestReward} />

      {/* Clean Code Diff / Real-Work Context Artifact without Card Chrome */}
      {activeCodeSnippet && (
        <details
          open
          className="group rounded-xl border border-border/55 bg-zinc-950/90 text-xs"
        >
          <summary className="flex cursor-pointer items-center gap-2 px-3.5 py-2 font-medium text-muted-foreground select-none hover:text-foreground">
            <Code2 className="h-3.5 w-3.5 text-primary" />
            <span>Reference Code / Real-Work Briefing</span>
          </summary>
          <pre className="overflow-x-auto border-t border-border/45 p-3.5 font-mono text-xs leading-relaxed text-zinc-200">
            <code>{activeCodeSnippet}</code>
          </pre>
        </details>
      )}

      {fallbackBanner && (
        <p className="text-xs text-amber-200/90">{fallbackBanner}</p>
      )}

      {errorBanner && (
        <p className="flex items-center gap-1.5 text-xs text-red-300">
          <AlertCircle className="h-3.5 w-3.5 shrink-0 text-red-400" />
          <span>{errorBanner}</span>
        </p>
      )}

      {/* Open Conversation Canvas (Zero outer box, clean message flow) */}
      <div className="space-y-5">
        {turns.map((turn) => (
          <div key={turn.id} className="space-y-2.5">
            {turn.actor === "assistant" ? (
              <div className="space-y-1 pr-6">
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span className="font-semibold text-foreground">
                    {selectedScenario.interlocutorRole}
                  </span>
                  <TtsPlayButton text={turn.content} speed={ttsSpeed} />
                </div>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-100">
                  {turn.content}
                </p>
              </div>
            ) : (
              <div className="ml-6 space-y-2.5">
                <div className="rounded-xl border border-primary/30 bg-primary/[0.08] px-4 py-3 text-sm leading-relaxed text-foreground">
                  <span className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-primary">
                    You ({turn.modality === "voice" ? "Voice" : "Text"})
                  </span>
                  <p className="whitespace-pre-wrap">{turn.content}</p>
                </div>

                {/* Lightweight Left-Rule Micro-Coach Note (No Box-Inside-Box) */}
                {turn.microCoachNote && (
                  <div className="space-y-2 border-l-2 border-border/60 pl-3.5 text-xs">
                    {turn.autonomyNote && (
                      <span className="inline-block font-mono text-[10px] font-medium text-emerald-300">
                        ✓ {turn.autonomyNote}
                      </span>
                    )}
                    <p className="text-muted-foreground">
                      <strong className="text-foreground">Coach:</strong>{" "}
                      {turn.microCoachNote}
                    </p>

                    {turn.reformulatedLearnerTurn &&
                      turn.reformulatedLearnerTurn.toLowerCase() !==
                        turn.content.toLowerCase() && (
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-emerald-300">
                            &ldquo;{turn.reformulatedLearnerTurn}&rdquo;
                          </p>
                          <CopyPhraseButton
                            text={turn.reformulatedLearnerTurn}
                          />
                        </div>
                      )}

                    {turn.savedErrors && turn.savedErrors.length > 0 && (
                      <p className="font-mono text-[11px] text-amber-300/90">
                        Vault:{" "}
                        {turn.savedErrors
                          .map(
                            (err) =>
                              `${ERROR_CATEGORY_LABELS[err.category]} (${err.patternKey} • ${err.recurrenceCount}x)`
                          )
                          .join(", ")}
                      </p>
                    )}

                    {turn.workChunks && turn.workChunks.length > 0 && (
                      <WorkChunksPanel
                        chunks={turn.workChunks}
                        sourceModule={selectedScenario.module}
                        usageContext={selectedScenario.title}
                        ttsSpeed={ttsSpeed}
                        onReward={(r) => setLatestReward(r)}
                      />
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Progressive Hints & A1-A2 Keywords (Flat Hairline Dividers) */}
      {activeProgressiveHints && (
        <ProgressiveHintLadder
          hints={activeProgressiveHints}
          cefrLevel={cefrLevel}
          unlockedTier={unlockedHintTier}
          onUnlockTier={(tier) =>
            setUnlockedHintTier((prev) => (tier > prev ? tier : prev))
          }
          onInsertText={(snippet) =>
            setDraftMessage((prev) => (prev ? `${prev} ${snippet}` : snippet))
          }
        />
      )}

      {activeScaffolding &&
        (isFoundationBand || spanishSupport) &&
        activeScaffolding.keywordBank.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
            <span className="font-medium text-foreground">Keywords:</span>
            {activeScaffolding.keywordBank.map((kw, idx) => (
              <span key={idx}>
                <strong className="text-zinc-200">{kw.term}</strong> ={" "}
                {kw.translationEs}
                {idx < activeScaffolding.keywordBank.length - 1 ? " •" : ""}
              </span>
            ))}
          </div>
        )}

      {/* Clean Single-Surface Focus Composer */}
      <div className="space-y-2">
        <form
          onSubmit={(e) =>
            void handleSendTurn(e, draftCapturedViaVoice ? "voice" : "text")
          }
          className="space-y-2.5 rounded-xl border border-border/75 bg-card/45 p-3.5 focus-within:border-primary/50"
        >
          <Textarea
            rows={3}
            maxLength={1800}
            disabled={sendingTurn || completingSession}
            placeholder={
              isFoundationBand || spanishSupport
                ? "Escribí tu respuesta en inglés (podés apoyarte en español si te trabás)..."
                : "Write your engineering response..."
            }
            value={draftMessage}
            onChange={(e) => setDraftMessage(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                e.preventDefault();
                void handleSendTurn(
                  undefined,
                  draftCapturedViaVoice ? "voice" : "text"
                );
              }
            }}
            className="min-h-[76px] border-0 bg-transparent px-0 py-0 shadow-none focus-visible:ring-0"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/40 pt-2.5">
            <div>
              {isRemoteReadyBand && !spanishSupport && (
                <button
                  type="button"
                  onClick={() => setRequestHintNextTurn((prev) => !prev)}
                  className={`inline-flex items-center gap-1 text-[11px] transition-colors ${
                    requestHintNextTurn
                      ? "font-medium text-primary"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <HelpCircle className="h-3 w-3" />
                  {requestHintNextTurn
                    ? "Spanish hint active for next turn"
                    : "Request Spanish hint"}
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <VoiceInputButton
                disabled={sendingTurn || completingSession}
                onFinalTranscriptChunk={(chunk) => {
                  setDraftCapturedViaVoice(true);
                  setDraftMessage((prev) =>
                    prev ? `${prev} ${chunk}` : chunk
                  );
                }}
                onFallbackNotice={(notice) => setFallbackBanner(notice)}
              />
              <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                {draftMessage.trim().length}/1800 • Ctrl+Enter
              </span>
              <Button
                type="submit"
                size="sm"
                disabled={
                  draftMessage.trim().length < 2 ||
                  sendingTurn ||
                  completingSession
                }
              >
                {sendingTurn ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Sending...
                  </>
                ) : (
                  <>
                    Send
                    <Send className="h-3.5 w-3.5" />
                  </>
                )}
              </Button>
            </div>
            <AiWaitStatus
              active={sendingTurn}
              label="Waiting for the interlocutor."
            />
            <AiWaitStatus
              active={completingSession}
              label="Scoring this session."
            />
          </div>
        </form>

        {/* Discreet 1-line privacy reminder underneath the textarea */}
        {(selectedScenario.module === "pr_review" ||
          selectedScenario.module === "pair_bug_triage") && (
          <SecretSafetyNotice showSpanish={spanishSupport} />
        )}
      </div>
    </div>
  );
}
