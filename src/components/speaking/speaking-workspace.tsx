"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  BrainCircuit,
  CheckCircle2,
  Clock,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Square,
} from "lucide-react";
import type { CefrLevel, DevRole } from "@/types/database";
import type { LlmSpeakingEvaluation } from "@/lib/validations/ai";
import type { SpeakingDrillPrompt } from "@/lib/speaking/prompts";
import type { SpokenTranscriptMetrics } from "@/lib/speech/filler-detector";
import type { PersistedVaultErrorSummary } from "@/lib/srs/vault-service";
import type { EngagementRewardSummary } from "@/lib/engagement/service";
import type { SttSessionController } from "@/lib/speech/types";
import {
  browserSpeechProvider,
  useBrowserSpeechCapabilities,
} from "@/lib/speech/browser-speech";
import {
  getShadowingWarmupForPrompt,
  scoreShadowingSimilarity,
  type ShadowingScoreResult,
} from "@/lib/speaking/shadowing";
import {
  analyzeFluencySprintProgression,
  FLUENCY_SPRINT_ROUNDS,
} from "@/lib/speaking/fluency-sprint";
import { ERROR_CATEGORY_LABELS } from "@/lib/validations/domain";
import { ActiveSelfRepairCard } from "@/components/pedagogy/active-self-repair-card";
import { TtsPlayButton } from "@/components/speech/tts-play-button";
import { VoiceInputButton } from "@/components/speech/voice-input-button";
import { RewardToast } from "@/components/pedagogy/reward-toast";
import { Button } from "@/components/ui/button";
import { AiWaitStatus } from "@/components/ui/ai-wait-status";
import { publishEngagementNav } from "@/lib/engagement/xp-events";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { CopyPhraseButton } from "@/components/ui/copy-phrase-button";

interface SpeakingWorkspaceProps {
  prompts: SpeakingDrillPrompt[];
  devRole: DevRole;
  cefrLevel: CefrLevel;
  spanishSupport: boolean;
  ttsSpeed: number;
}

export function SpeakingWorkspace({
  prompts,
  devRole,
  cefrLevel,
  spanishSupport,
  ttsSpeed,
}: SpeakingWorkspaceProps) {
  const router = useRouter();
  const isFoundationBand = cefrLevel === "A1" || cefrLevel === "A2";

  const [selectedPromptId, setSelectedPromptId] = React.useState<string>(
    prompts[0]?.id ?? ""
  );
  const [pickerOpen, setPickerOpen] = React.useState(false);

  // Segmented control: show ONLY ONE activity at a time
  const [activeMode, setActiveMode] = React.useState<string>(
    isFoundationBand || spanishSupport ? "warmup" : "free_drill"
  );

  const speechCaps = useBrowserSpeechCapabilities();
  const sttSupported = speechCaps.hydrated ? speechCaps.stt : true;

  // Warm-up Shadowing (15s) state
  const [shadowingAttempt, setShadowingAttempt] = React.useState<string>("");
  const [shadowingUsedVoice, setShadowingUsedVoice] =
    React.useState<boolean>(false);
  const [shadowingScore, setShadowingScore] =
    React.useState<ShadowingScoreResult | null>(null);
  const rewardedWarmupIdsRef = React.useRef<Set<string>>(new Set());

  // 60s Free Drill state
  const [recording, setRecording] = React.useState<boolean>(false);
  const [elapsedSeconds, setElapsedSeconds] = React.useState<number>(0);
  const [transcript, setTranscript] = React.useState<string>("");
  const [interimPreview, setInterimPreview] = React.useState<string>("");
  const [usedVoiceCapture, setUsedVoiceCapture] =
    React.useState<boolean>(false);
  const [micFallbackBanner, setMicFallbackBanner] = React.useState<
    string | null
  >(null);

  const [submitting, setSubmitting] = React.useState<boolean>(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [fallbackNotice, setFallbackNotice] = React.useState<string | null>(
    null
  );
  const [evaluation, setEvaluation] =
    React.useState<LlmSpeakingEvaluation | null>(null);
  const [spokenMetrics, setSpokenMetrics] =
    React.useState<SpokenTranscriptMetrics | null>(null);
  const [savedErrors, setSavedErrors] = React.useState<
    PersistedVaultErrorSummary[]
  >([]);
  const [latestReward, setLatestReward] =
    React.useState<EngagementRewardSummary | null>(null);
  const [repairMasked, setRepairMasked] = React.useState<boolean>(false);

  // 90 -> 60 -> 45s Fluency Compression Sprint (Paul Nation 4/3/2) state
  const [sprintRoundIdx, setSprintRoundIdx] = React.useState<0 | 1 | 2>(0);
  const [sprintTranscripts, setSprintTranscripts] = React.useState<
    [string, string, string]
  >(["", "", ""]);
  const [sprintDurations, setSprintDurations] = React.useState<
    [number, number, number]
  >([0, 0, 0]);
  const [sprintRecording, setSprintRecording] = React.useState<boolean>(false);
  const sprintSttRef = React.useRef<SttSessionController | null>(null);

  const sttControllerRef = React.useRef<SttSessionController | null>(null);

  React.useEffect(() => {
    return () => {
      sttControllerRef.current?.stop();
      sprintSttRef.current?.stop();
    };
  }, []);

  const unsupportedBrowserBanner =
    speechCaps.hydrated && !speechCaps.stt
      ? "Browser Web Speech STT unavailable — text rehearsal mode active."
      : null;
  const activeMicBanner = micFallbackBanner ?? unsupportedBrowserBanner;

  const activePrompt = React.useMemo(
    () => prompts.find((p) => p.id === selectedPromptId) ?? prompts[0],
    [prompts, selectedPromptId]
  );

  const shadowingWarmup = React.useMemo(
    () =>
      getShadowingWarmupForPrompt(
        activePrompt?.id ?? "",
        devRole,
        cefrLevel
      ),
    [activePrompt?.id, devRole, cefrLevel]
  );

  const targetSeconds = activePrompt?.targetSeconds ?? 60;

  React.useEffect(() => {
    if (!recording) return;

    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => {
        if (prev + 1 >= targetSeconds) {
          sttControllerRef.current?.stop();
          sttControllerRef.current = null;
          setRecording(false);
          return targetSeconds;
        }
        return prev + 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [recording, targetSeconds]);

  React.useEffect(() => {
    if (!sprintRecording) return;
    const cap = FLUENCY_SPRINT_ROUNDS[sprintRoundIdx].targetSeconds;
    const id = window.setInterval(() => {
      setSprintDurations((prev) => {
        const nextVal = prev[sprintRoundIdx] + 1;
        const copy: [number, number, number] = [prev[0], prev[1], prev[2]];
        if (nextVal >= cap) {
          sprintSttRef.current?.stop();
          sprintSttRef.current = null;
          setSprintRecording(false);
          copy[sprintRoundIdx] = cap;
          return copy;
        }
        copy[sprintRoundIdx] = nextVal;
        return copy;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [sprintRecording, sprintRoundIdx]);

  function handleToggleSprintMic() {
    if (sprintRecording) {
      sprintSttRef.current?.stop();
      sprintSttRef.current = null;
      setSprintRecording(false);
      return;
    }

    setSprintDurations((prev) => {
      const copy: [number, number, number] = [prev[0], prev[1], prev[2]];
      copy[sprintRoundIdx] = 0;
      return copy;
    });

    const session = browserSpeechProvider.startStt({
      language: "en-US",
      continuous: true,
      onTranscript: (chunk, isFinal) => {
        if (isFinal) {
          setUsedVoiceCapture(true);
          setSprintTranscripts((prev) => {
            const copy: [string, string, string] = [prev[0], prev[1], prev[2]];
            copy[sprintRoundIdx] = copy[sprintRoundIdx]
              ? `${copy[sprintRoundIdx]} ${chunk}`
              : chunk;
            return copy;
          });
        }
      },
      onError: (_r, msg) => {
        setSprintRecording(false);
        sprintSttRef.current = null;
        setMicFallbackBanner(msg);
      },
      onEnd: () => {
        setSprintRecording(false);
        sprintSttRef.current = null;
      },
    });
    if (session) {
      sprintSttRef.current = session;
      setSprintRecording(true);
    }
  }

  async function handleCheckShadowing() {
    const localResult = scoreShadowingSimilarity(
      shadowingWarmup.targetSentence,
      shadowingAttempt
    );
    setShadowingScore(localResult);

    if (!activePrompt || !localResult.passedWarmup) return;
    if (rewardedWarmupIdsRef.current.has(activePrompt.id)) return;

    rewardedWarmupIdsRef.current.add(activePrompt.id);
    try {
      const response = await fetch("/api/speaking/shadowing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          promptId: activePrompt.id,
          attemptText: shadowingAttempt.trim(),
          inputModality: shadowingUsedVoice ? "voice" : "text",
          claimReward: true,
        }),
      });
      if (response.ok) {
        const payload = (await response.json()) as {
          reward?: EngagementRewardSummary | null;
        };
        if (payload.reward) {
          setLatestReward(payload.reward);
          router.refresh();
        }
      }
    } catch {
      // Non-blocking: local shadowing score is already displayed
    }
  }

  function handleStartOrStopMic() {
    if (recording) {
      sttControllerRef.current?.stop();
      sttControllerRef.current = null;
      setRecording(false);
      setInterimPreview("");
      return;
    }

    setErrorMsg(null);
    setEvaluation(null);
    setElapsedSeconds(0);

    const session = browserSpeechProvider.startStt({
      language: "en-US",
      continuous: true,
      onTranscript: (chunk, isFinal) => {
        if (isFinal) {
          setTranscript((prev) => (prev ? `${prev} ${chunk}` : chunk));
          setInterimPreview("");
          setUsedVoiceCapture(true);
        } else {
          setInterimPreview(chunk);
        }
      },
      onError: (_reason, humanMessage) => {
        setRecording(false);
        setInterimPreview("");
        sttControllerRef.current = null;
        setMicFallbackBanner(humanMessage);
      },
      onEnd: () => {
        setRecording(false);
        setInterimPreview("");
        sttControllerRef.current = null;
      },
    });

    if (session) {
      sttControllerRef.current = session;
      setRecording(true);
    }
  }

  async function handleEvaluateOralResponse() {
    if (!activePrompt) return;
    if (recording) {
      sttControllerRef.current?.stop();
      setRecording(false);
    }

    setErrorMsg(null);
    setFallbackNotice(null);
    setSubmitting(true);

    try {
      const response = await fetch("/api/speaking/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          promptId: activePrompt.id,
          transcript: transcript.trim(),
          durationSeconds: elapsedSeconds > 0 ? elapsedSeconds : null,
          inputModality: usedVoiceCapture ? "voice" : "text",
        }),
      });

      const payload = (await response.json()) as {
        evaluation?: LlmSpeakingEvaluation;
        spokenMetrics?: SpokenTranscriptMetrics;
        savedErrors?: PersistedVaultErrorSummary[];
        reward?: EngagementRewardSummary;
        fallbackNotice?: string | null;
        error?: string;
      };

      if (!response.ok || !payload.evaluation || !payload.spokenMetrics) {
        setErrorMsg(
          payload.error ??
            "Could not evaluate spoken response. Your transcript is preserved."
        );
        return;
      }

      setEvaluation(payload.evaluation);
      setRepairMasked(false);
      setSpokenMetrics(payload.spokenMetrics);
      setSavedErrors(payload.savedErrors ?? []);
      setLatestReward(payload.reward ?? null);
      setFallbackNotice(payload.fallbackNotice ?? null);
      if (payload.reward) {
        publishEngagementNav({
          weeklyXp: payload.reward.weeklyXp,
          currentStreak: payload.reward.currentStreak,
        });
      }
      router.refresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Network error evaluating spoken response. Your transcript is intact."
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (!activePrompt) return null;

  const timerPct = Math.min(
    100,
    Math.round((elapsedSeconds / targetSeconds) * 100)
  );

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Slim Focus Header with Collapsible Scenario Switcher */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border/45 pb-4">
        <div className="min-w-0">
          <span className="font-mono text-[11px] uppercase tracking-wider text-primary">
            {activePrompt.tag}
          </span>
          <h1 className="mt-0.5 truncate text-lg font-semibold tracking-tight sm:text-xl">
            {activePrompt.title}
          </h1>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setPickerOpen((prev) => !prev)}
          className="h-8 text-xs"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          {pickerOpen ? "Close Scenarios" : "Change Scenario"}
        </Button>
      </header>

      {/* Collapsible Scenario List */}
      {pickerOpen && (
        <div className="divide-y divide-border/40 rounded-xl border border-border/60 bg-card/50 p-2">
          {prompts.map((p) => {
            const selected = p.id === activePrompt.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setSelectedPromptId(p.id);
                  setPickerOpen(false);
                  setEvaluation(null);
                  setSpokenMetrics(null);
                  setElapsedSeconds(0);
                  setShadowingAttempt("");
                  setShadowingUsedVoice(false);
                  setShadowingScore(null);
                }}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                  selected
                    ? "bg-white/[0.07] font-medium text-foreground"
                    : "text-muted-foreground hover:bg-white/[0.03] hover:text-foreground"
                }`}
              >
                <span>{p.title}</span>
                <span className="font-mono text-[10px] text-muted-foreground">
                  {p.tag}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <RewardToast reward={latestReward} />

      {/* Top Segmented Control: ONLY ONE Activity Rendered at a Time */}
      <Tabs
        value={activeMode}
        onValueChange={(next) => {
          if (recording) {
            sttControllerRef.current?.stop();
            setRecording(false);
          }
          if (sprintRecording) {
            sprintSttRef.current?.stop();
            setSprintRecording(false);
          }
          setActiveMode(next);
        }}
      >
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="warmup" className="text-xs">
            {isFoundationBand || spanishSupport
              ? "1. Calentar voz (15s)"
              : "1. 15s Shadowing"}
          </TabsTrigger>
          <TabsTrigger value="free_drill" className="text-xs">
            {isFoundationBand || spanishSupport
              ? "2. Hablar libre (60s)"
              : "2. 60s Free Drill"}
          </TabsTrigger>
          <TabsTrigger value="fluency_sprint" className="text-xs">
            {isFoundationBand || spanishSupport
              ? "3. Velocidad (90→45s)"
              : "3. Speed Sprint (90→45s)"}
          </TabsTrigger>
        </TabsList>

        {/* SEGMENT 1: Warm-up Shadowing (15s) */}
        <TabsContent value="warmup" className="mt-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              Listen to the model sentence ({ttsSpeed.toFixed(2)}x), then repeat
              it aloud or type it to prime articulation before speaking freely.
            </p>
            <TtsPlayButton
              text={shadowingWarmup.targetSentence}
              speed={ttsSpeed}
              label="Listen Model"
            />
          </div>

          <blockquote className="border-l-2 border-primary/50 py-1 pl-4 text-base font-medium leading-relaxed text-foreground">
            &ldquo;{shadowingWarmup.targetSentence}&rdquo;
          </blockquote>

          {(isFoundationBand || spanishSupport) && (
            <p className="text-xs text-muted-foreground">
              {shadowingWarmup.helperNoteEs}
            </p>
          )}

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <Input
              placeholder="Dictate via microphone or type the sentence..."
              value={shadowingAttempt}
              onChange={(e) => setShadowingAttempt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && shadowingAttempt.trim()) {
                  e.preventDefault();
                  void handleCheckShadowing();
                }
              }}
              className="flex-1"
            />
            <div className="flex items-center gap-2">
              <VoiceInputButton
                onFinalTranscriptChunk={(chunk) => {
                  setShadowingUsedVoice(true);
                  setShadowingAttempt((prev) =>
                    prev ? `${prev} ${chunk}` : chunk
                  );
                }}
                onFallbackNotice={(notice) => setMicFallbackBanner(notice)}
              />
              <Button
                type="button"
                size="sm"
                disabled={!shadowingAttempt.trim()}
                onClick={() => void handleCheckShadowing()}
              >
                Check Match
              </Button>
            </div>
          </div>

          {shadowingScore && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/40 pt-4 text-xs">
              <div className="flex items-center gap-2">
                {shadowingScore.passedWarmup && (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                )}
                <span className="font-mono font-semibold tabular-nums text-foreground">
                  {shadowingScore.similarityScore}% match
                </span>
                <span className="text-muted-foreground">
                  — {shadowingScore.coachingNote}
                </span>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setActiveMode("free_drill")}
              >
                Continue to 60s Drill
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          )}
        </TabsContent>

        {/* SEGMENT 2: 60s Free Drill */}
        <TabsContent value="free_drill" className="mt-6 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm leading-relaxed text-foreground">
              {spanishSupport ? activePrompt.promptEs : activePrompt.promptEn}
            </p>
            <TtsPlayButton
              text={activePrompt.promptEn}
              speed={ttsSpeed}
              label="Hear"
            />
          </div>

          {(isFoundationBand || spanishSupport) && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-muted-foreground">
                Starters:
              </span>
              {activePrompt.scaffoldingA1A2.sentenceStarters.map((s, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() =>
                    setTranscript((prev) => (prev ? `${prev} ${s}` : s))
                  }
                  className="rounded border border-border/60 bg-white/[0.03] px-2 py-0.5 font-mono text-[11px] text-muted-foreground transition-colors hover:text-foreground"
                >
                  + {s}
                </button>
              ))}
            </div>
          )}

          {errorMsg && (
            <p className="flex items-center gap-1.5 text-xs text-red-300">
              <AlertCircle className="h-3.5 w-3.5 shrink-0 text-red-400" />
              <span>{errorMsg}</span>
            </p>
          )}

          {/* Clean Single Recording & Transcript Surface */}
          <div className="space-y-3 rounded-xl border border-border/70 bg-card/40 p-4 focus-within:border-primary/45">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {sttSupported && (
                  <Button
                    type="button"
                    variant={recording ? "destructive" : "default"}
                    size="sm"
                    disabled={submitting}
                    onClick={handleStartOrStopMic}
                  >
                    {recording ? (
                      <>
                        <Square className="h-3.5 w-3.5 fill-current" />
                        Stop Recording
                      </>
                    ) : (
                      <>
                        <Mic className="h-3.5 w-3.5" />
                        Start 60s Mic
                      </>
                    )}
                  </Button>
                )}

                {transcript && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={recording || submitting}
                    onClick={() => {
                      setTranscript("");
                      setElapsedSeconds(0);
                      setUsedVoiceCapture(false);
                    }}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset
                  </Button>
                )}
              </div>

              <div className="flex items-center gap-2 font-mono text-xs tabular-nums text-muted-foreground">
                <Clock
                  className={`h-3.5 w-3.5 ${
                    recording ? "animate-pulse text-red-400" : "text-primary"
                  }`}
                />
                <span>
                  {String(Math.floor(elapsedSeconds / 60)).padStart(2, "0")}:
                  {String(elapsedSeconds % 60).padStart(2, "0")} / 01:00
                </span>
              </div>
            </div>

            <Progress value={timerPct} className="h-1" />

            {interimPreview && (
              <p className="text-xs italic text-primary">
                Listening: &ldquo;{interimPreview}&rdquo;
              </p>
            )}

            <Textarea
              rows={5}
              maxLength={2500}
              placeholder="Speak for 45–60 seconds or type your rehearsal directly here..."
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                  e.preventDefault();
                  if (transcript.trim().length >= 12 && !submitting) {
                    void handleEvaluateOralResponse();
                  }
                }
              }}
              className="border-0 bg-transparent px-0 shadow-none focus-visible:ring-0"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/40 pt-2.5">
              <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                {
                  transcript
                    .trim()
                    .split(/\s+/)
                    .filter((w) => w.length > 0).length
                }{" "}
                words • Ctrl+Enter
              </span>

              <Button
                type="button"
                size="sm"
                disabled={transcript.trim().length < 12 || submitting}
                onClick={() => void handleEvaluateOralResponse()}
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Evaluating...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    Evaluate Delivery
                  </>
                )}
              </Button>
            </div>
            <AiWaitStatus
              active={submitting}
              label={
                usedVoiceCapture
                  ? "Evaluating your spoken delivery."
                  : "Evaluating your written response."
              }
            />
          </div>

          {activeMicBanner && (
            <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <MicOff className="h-3.5 w-3.5 shrink-0 text-amber-400/80" />
              <span>{activeMicBanner}</span>
            </p>
          )}

          {/* Clean De-boxed Evaluation Output */}
          {evaluation && spokenMetrics && (
            <div className="space-y-6 border-t border-border/45 pt-6">
              {fallbackNotice && (
                <p className="text-xs text-amber-200/90">{fallbackNotice}</p>
              )}

              {/* Compact 4-Metric Strip */}
              <div className="grid grid-cols-2 gap-y-4 border-y border-border/40 py-4 sm:grid-cols-4 sm:gap-y-0 sm:divide-x sm:divide-border/40">
                <div className="pr-4 sm:px-4 sm:first:pl-0">
                  <span className="text-[11px] text-muted-foreground">
                    Spoken Clarity
                  </span>
                  <p className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-primary">
                    {evaluation.clarityScore}/100
                  </p>
                </div>
                <div className="pl-4 sm:px-4">
                  <span className="text-[11px] text-muted-foreground">
                    Natural Flow
                  </span>
                  <p className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-emerald-300">
                    {evaluation.naturalnessScore}/100
                  </p>
                </div>
                <div className="pr-4 sm:px-4">
                  <span className="text-[11px] text-muted-foreground">
                    Fillers
                  </span>
                  <p className="mt-0.5 font-mono text-xl font-semibold tabular-nums">
                    {spokenMetrics.totalFillerCount}{" "}
                    <span className="text-xs font-normal text-muted-foreground">
                      ({spokenMetrics.fillerDensityPercent}%)
                    </span>
                  </p>
                </div>
                <div className="pl-4 sm:px-4 sm:last:pr-0">
                  <span className="text-[11px] text-muted-foreground">
                    Pace
                  </span>
                  <p className="mt-0.5 font-mono text-xl font-semibold tabular-nums">
                    {spokenMetrics.estimatedWpm !== null
                      ? `${spokenMetrics.estimatedWpm} wpm`
                      : `${spokenMetrics.wordCount} w`}
                  </p>
                </div>
              </div>

              {/* Natural Spoken Reformulation */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold">
                    Natural Spoken Reformulation
                  </h2>
                  <div className="flex items-center gap-1">
                    <TtsPlayButton
                      text={evaluation.naturalSpokenReformulation}
                      speed={ttsSpeed}
                      label="Hear Model"
                    />
                    <CopyPhraseButton
                      text={evaluation.naturalSpokenReformulation}
                    />
                  </div>
                </div>
                <blockquote
                  className={`border-l-2 border-emerald-400/50 pl-4 text-sm leading-relaxed text-emerald-100 transition-all ${
                    repairMasked ? "select-none blur-md" : ""
                  }`}
                >
                  &ldquo;{evaluation.naturalSpokenReformulation}&rdquo;
                </blockquote>
              </div>

              <ActiveSelfRepairCard
                key={evaluation.naturalSpokenReformulation}
                targetRewrite={evaluation.naturalSpokenReformulation}
                originalDraft={transcript}
                spanishSupport={spanishSupport}
                allowVoice
                onMaskChange={setRepairMasked}
              />

              {spokenMetrics.detectedFillers.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  <strong className="text-foreground">Detected Fillers: </strong>
                  {spokenMetrics.detectedFillers
                    .map((f) => `"${f.filler}" (${f.count}x)`)
                    .join(" • ")}
                </p>
              )}

              <div className="grid gap-6 border-t border-border/40 pt-4 text-xs sm:grid-cols-2">
                <div className="space-y-1">
                  <h3 className="font-semibold text-foreground">
                    Idea Structure &amp; Signposting
                  </h3>
                  <p className="leading-relaxed text-muted-foreground">
                    {evaluation.ideaStructureFeedback}
                  </p>
                </div>

                <div className="space-y-1">
                  <h3 className="font-semibold text-foreground">
                    Spoken Grammar &amp; Pacing
                  </h3>
                  <p className="leading-relaxed text-muted-foreground">
                    {evaluation.spokenGrammarFeedback}
                  </p>
                  <ul className="mt-1.5 space-y-1 text-muted-foreground">
                    {evaluation.pronunciationAndPacingTips.map((tip, idx) => (
                      <li key={idx}>• {tip}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {savedErrors.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/40 pt-4 text-xs">
                  <span className="text-muted-foreground">
                    Logged to Error Vault:{" "}
                    {savedErrors
                      .map(
                        (err) =>
                          `${ERROR_CATEGORY_LABELS[err.category]} (${err.patternKey})`
                      )
                      .join(", ")}
                  </span>
                  <Link
                    href="/vault"
                    className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                  >
                    <BrainCircuit className="h-3.5 w-3.5" />
                    Train in SRS →
                  </Link>
                </div>
              )}
            </div>
          )}
        </TabsContent>
        {/* SEGMENT 3: 90s -> 60s -> 45s Fluency Compression Sprint (Paul Nation 4/3/2) */}
        <TabsContent value="fluency_sprint" className="mt-6 space-y-5">
          {(() => {
            const roundSpec = FLUENCY_SPRINT_ROUNDS[sprintRoundIdx];
            const roundText = sprintTranscripts[sprintRoundIdx];
            const roundSec = sprintDurations[sprintRoundIdx];
            const roundPct = Math.min(
              100,
              Math.round((roundSec / roundSpec.targetSeconds) * 100)
            );
            const allRoundsReady = sprintTranscripts.every(
              (t) => t.trim().split(/\s+/).filter(Boolean).length >= 12
            );
            const sprintReport = allRoundsReady
              ? analyzeFluencySprintProgression([
                  {
                    round: 1,
                    transcript: sprintTranscripts[0],
                    durationSeconds: sprintDurations[0] || 90,
                  },
                  {
                    round: 2,
                    transcript: sprintTranscripts[1],
                    durationSeconds: sprintDurations[1] || 60,
                  },
                  {
                    round: 3,
                    transcript: sprintTranscripts[2],
                    durationSeconds: sprintDurations[2] || 45,
                  },
                ])
              : null;

            return (
              <div className="space-y-5">
                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                    {isFoundationBand || spanishSupport
                      ? "Modo Velocidad • Misma historia en menos tiempo"
                      : "Speed Fluency Sprint • Same Update, Tighter Clock"}
                  </p>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {isFoundationBand || spanishSupport
                      ? "Contá la misma idea 3 veces seguidas bajando el tiempo (90s → 60s → 45s). Al repetirla, te trabás menos y hablás mucho más suelto."
                      : "Deliver the same technical update 3 times under shrinking timers (90s → 60s → 45s) to speak faster with fewer pauses."}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {FLUENCY_SPRINT_ROUNDS.map((r, idx) => {
                    const hasWords =
                      sprintTranscripts[idx]!.trim().length >= 15;
                    const active = sprintRoundIdx === idx;
                    return (
                      <button
                        key={r.round}
                        type="button"
                        disabled={sprintRecording}
                        onClick={() => setSprintRoundIdx(idx as 0 | 1 | 2)}
                        className={`rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                          active
                            ? "border-primary bg-primary/15 font-medium text-foreground"
                            : hasWords
                              ? "border-emerald-500/35 bg-emerald-500/[0.06] text-emerald-200"
                              : "border-border/60 bg-card/30 text-muted-foreground"
                        }`}
                      >
                        {r.shortLabel}
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-3 rounded-xl border border-border/70 bg-card/40 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-foreground">
                      {spanishSupport ? roundSpec.goalEs : roundSpec.goalEn}
                    </span>
                    <span className="font-mono text-xs tabular-nums text-primary">
                      {roundSec}s / {roundSpec.targetSeconds}s
                    </span>
                  </div>

                  <Progress value={roundPct} className="h-1" />

                  <div className="flex flex-wrap items-center gap-2">
                    {sttSupported && (
                      <Button
                        type="button"
                        size="sm"
                        variant={sprintRecording ? "destructive" : "default"}
                        onClick={handleToggleSprintMic}
                      >
                        {sprintRecording ? (
                          <>
                            <Square className="h-3.5 w-3.5 fill-current" />
                            Stop {roundSpec.shortLabel}
                          </>
                        ) : (
                          <>
                            <Mic className="h-3.5 w-3.5" />
                            Start {roundSpec.shortLabel} Mic
                          </>
                        )}
                      </Button>
                    )}

                    {sprintRoundIdx < 2 && roundText.trim().length >= 15 && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={sprintRecording}
                        onClick={() =>
                          setSprintRoundIdx(
                            (prev) => Math.min(2, prev + 1) as 0 | 1 | 2
                          )
                        }
                      >
                        Next Compression Round
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>

                  <Textarea
                    rows={4}
                    maxLength={2500}
                    value={roundText}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSprintTranscripts((prev) => {
                        const copy: [string, string, string] = [
                          prev[0],
                          prev[1],
                          prev[2],
                        ];
                        copy[sprintRoundIdx] = val;
                        return copy;
                      });
                    }}
                    placeholder={`Speak or rehearse ${roundSpec.shortLabel} for: "${activePrompt.title}"...`}
                    className="border-0 bg-transparent px-0 shadow-none focus-visible:ring-0"
                  />
                </div>

                {sprintReport && (
                  <div className="space-y-4 rounded-xl border border-emerald-500/30 bg-emerald-500/[0.05] p-4 text-xs">
                    <p className="font-semibold text-emerald-200">
                      {spanishSupport
                        ? sprintReport.summaryEs
                        : sprintReport.summaryEn}
                    </p>

                    <div className="grid grid-cols-3 gap-2 font-mono">
                      {sprintReport.rounds.map((r) => (
                        <div
                          key={r.round}
                          className="rounded-lg border border-border/60 bg-background/60 p-2.5"
                        >
                          <span className="text-[10px] text-muted-foreground">
                            R{r.round} ({r.targetSeconds}s)
                          </span>
                          <p className="mt-0.5 text-sm font-semibold text-foreground">
                            {r.metrics.estimatedWpm ?? "—"} wpm
                          </p>
                          <p className="text-[10px] text-muted-foreground">
                            {r.metrics.wordCount}w • {r.metrics.totalFillerCount}{" "}
                            fillers
                          </p>
                        </div>
                      ))}
                    </div>

                    <div className="flex justify-end">
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => {
                          setTranscript(sprintTranscripts[2]);
                          setElapsedSeconds(sprintDurations[2] || 45);
                          setActiveMode("free_drill");
                        }}
                      >
                        Load Compressed Round 3 for AI Evaluation
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </TabsContent>
      </Tabs>
    </div>
  );
}
