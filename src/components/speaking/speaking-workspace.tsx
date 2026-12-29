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
import { ERROR_CATEGORY_LABELS } from "@/lib/validations/domain";
import { TtsPlayButton } from "@/components/speech/tts-play-button";
import { VoiceInputButton } from "@/components/speech/voice-input-button";
import { RewardToast } from "@/components/pedagogy/reward-toast";
import { Button } from "@/components/ui/button";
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

  const sttControllerRef = React.useRef<SttSessionController | null>(null);

  React.useEffect(() => {
    return () => {
      sttControllerRef.current?.stop();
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
      setSpokenMetrics(payload.spokenMetrics);
      setSavedErrors(payload.savedErrors ?? []);
      setLatestReward(payload.reward ?? null);
      setFallbackNotice(payload.fallbackNotice ?? null);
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
          setActiveMode(next);
        }}
      >
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="warmup" className="text-xs">
            Warm-up Shadowing (15s)
          </TabsTrigger>
          <TabsTrigger value="free_drill" className="text-xs">
            60s Free Drill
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
                <blockquote className="border-l-2 border-emerald-400/50 pl-4 text-sm leading-relaxed text-emerald-100">
                  &ldquo;{evaluation.naturalSpokenReformulation}&rdquo;
                </blockquote>
              </div>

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
      </Tabs>
    </div>
  );
}
