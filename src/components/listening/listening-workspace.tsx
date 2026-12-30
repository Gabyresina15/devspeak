"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BookmarkCheck,
  BookmarkPlus,
  CheckCircle2,
  Eye,
  Headphones,
  Loader2,
  Play,
  Square,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { CefrLevel } from "@/types/database";
import {
  CONNECTED_SPEECH_DRILLS,
  scoreConnectedSpeechDecode,
  scoreListeningDictation,
} from "@/lib/listening/connected-speech";
import type {
  ClientListeningClip,
  DictationScoreResult,
  ListeningComprehensionGradeResult,
} from "@/lib/listening/types";
import type { EngagementRewardSummary } from "@/lib/engagement/service";
import {
  browserSpeechProvider,
  useBrowserSpeechCapabilities,
} from "@/lib/speech/browser-speech";
import { TtsPlayButton } from "@/components/speech/tts-play-button";
import { RewardToast } from "@/components/pedagogy/reward-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

export interface CompletedClipRecord {
  clipId: string;
  bestScore: number;
}

interface ListeningWorkspaceProps {
  cefrLevel: CefrLevel;
  spanishSupport: boolean;
  ttsSpeed: number;
  clips: readonly ClientListeningClip[];
  initialCompletions: CompletedClipRecord[];
}

const SPEED_OPTIONS = [0.75, 0.85, 1.0, 1.15] as const;

export function ListeningWorkspace({
  cefrLevel,
  spanishSupport,
  ttsSpeed,
  clips,
  initialCompletions,
}: ListeningWorkspaceProps) {
  const router = useRouter();
  const useSpanish =
    spanishSupport || cefrLevel === "A1" || cefrLevel === "A2";
  const speechCaps = useBrowserSpeechCapabilities();

  const [completedMap, setCompletedMap] = React.useState<
    Record<string, CompletedClipRecord>
  >(() => {
    const acc: Record<string, CompletedClipRecord> = {};
    for (const item of initialCompletions) {
      acc[item.clipId] = item;
    }
    return acc;
  });

  const [activeClipId, setActiveClipId] = React.useState<string | null>(null);
  const [labTab, setLabTab] = React.useState<string>("calls");
  const [csIdx, setCsIdx] = React.useState<number>(0);
  const [csInput, setCsInput] = React.useState<string>("");
  const [csResult, setCsResult] = React.useState<DictationScoreResult | null>(
    null
  );
  const [csCompletedIds, setCsCompletedIds] = React.useState<Set<string>>(
    new Set()
  );
  const [playbackSpeed, setPlaybackSpeed] = React.useState<number>(ttsSpeed);
  const [playingLineIdx, setPlayingLineIdx] = React.useState<number | null>(
    null
  );
  const [hasListenedOnce, setHasListenedOnce] = React.useState<boolean>(false);
  const [selectedAnswers, setSelectedAnswers] = React.useState<
    Record<string, number>
  >({});
  const [comprehensionSubmitted, setComprehensionSubmitted] =
    React.useState<boolean>(false);
  const [comprehensionGrades, setComprehensionGrades] = React.useState<
    Record<string, ListeningComprehensionGradeResult>
  >({});
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const [dictationInput, setDictationInput] = React.useState<string>("");
  const [dictationResult, setDictationResult] =
    React.useState<DictationScoreResult | null>(null);
  const [transcriptUnlocked, setTranscriptUnlocked] =
    React.useState<boolean>(false);
  const [savingProgress, setSavingProgress] = React.useState<boolean>(false);
  const [latestReward, setLatestReward] =
    React.useState<EngagementRewardSummary | null>(null);
  const [savedChunks, setSavedChunks] = React.useState<Set<string>>(new Set());

  const cancelPlaybackRef = React.useRef<boolean>(false);

  React.useEffect(() => {
    return () => {
      cancelPlaybackRef.current = true;
      browserSpeechProvider.stopTts();
    };
  }, []);

  const activeClip: ClientListeningClip | null = React.useMemo(
    () => clips.find((c) => c.id === activeClipId) ?? null,
    [activeClipId, clips]
  );

  function stopAudio() {
    cancelPlaybackRef.current = true;
    browserSpeechProvider.stopTts();
    setPlayingLineIdx(null);
  }

  function openClip(clip: ClientListeningClip) {
    stopAudio();
    setActiveClipId(clip.id);
    setPlaybackSpeed(
      cefrLevel === "A1" || cefrLevel === "A2"
        ? Math.min(clip.defaultSpeed, 0.9)
        : clip.defaultSpeed
    );
    setHasListenedOnce(false);
    setSelectedAnswers({});
    setComprehensionSubmitted(false);
    setComprehensionGrades({});
    setSaveError(null);
    setDictationInput("");
    setDictationResult(null);
    setTranscriptUnlocked(false);
    setLatestReward(null);
  }

  async function playFullCall(clip: ClientListeningClip) {
    if (playingLineIdx !== null) {
      stopAudio();
      return;
    }

    cancelPlaybackRef.current = false;
    setHasListenedOnce(true);

    for (let i = 0; i < clip.transcript.length; i++) {
      if (cancelPlaybackRef.current) break;
      const line = clip.transcript[i];
      if (!line) continue;
      setPlayingLineIdx(i);
      await browserSpeechProvider.speakTts({
        text: line.textEn,
        rate: playbackSpeed,
      });
    }

    if (!cancelPlaybackRef.current) {
      setPlayingLineIdx(null);
    }
  }

  async function handleUnlockAndSave(clip: ClientListeningClip) {
    setSaveError(null);
    setSavingProgress(true);
    try {
      const response = await fetch("/api/listening/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clipId: clip.id,
          answers: selectedAnswers,
          dictationText: dictationInput,
        }),
      });
      const payload = (await response.json()) as {
        error?: string;
        combinedScore?: number;
        comprehensionResults?: ListeningComprehensionGradeResult[];
        dictationResult?: DictationScoreResult;
        reward?: EngagementRewardSummary;
      };
      if (!response.ok || typeof payload.combinedScore !== "number") {
        setSaveError(
          payload.error ?? "Could not grade listening submission. Please retry."
        );
        return;
      }

      const gradesMap: Record<string, ListeningComprehensionGradeResult> = {};
      for (const item of payload.comprehensionResults ?? []) {
        gradesMap[item.questionId] = item;
      }
      setComprehensionGrades(gradesMap);
      if (payload.dictationResult) {
        setDictationResult(payload.dictationResult);
      }
      setComprehensionSubmitted(true);
      setTranscriptUnlocked(true);

      const gradedScore = payload.combinedScore;
      setCompletedMap((prev) => ({
        ...prev,
        [clip.id]: {
          clipId: clip.id,
          bestScore: Math.max(prev[clip.id]?.bestScore ?? 0, gradedScore),
        },
      }));
      if (payload.reward) {
        setLatestReward(payload.reward);
      }
      router.refresh();
    } catch {
      setSaveError("Network error while grading listening submission. Please retry.");
    } finally {
      setSavingProgress(false);
    }
  }

  async function handleSaveSpokenChunk(
    phrase: string,
    meaningEs: string,
    band: CefrLevel
  ) {
    if (savedChunks.has(phrase)) return;
    const res = await fetch("/api/chunks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chunkPhrase: phrase,
        usageContext: "Listening & Call Comprehension Lab",
        translationOrNote: meaningEs,
        cefrTarget: band,
        sourceModule: null,
      }),
    });
    if (res.ok) {
      setSavedChunks((prev) => new Set(prev).add(phrase));
    }
  }

  // ==========================================================================
  // VIEW A: ACTIVE CALL COMPREHENSION SESSION (Centered Focus Mode)
  // ==========================================================================
  if (activeClip) {
    const allQuestionsAnswered = activeClip.comprehension.every(
      (q) => selectedAnswers[q.id] !== undefined
    );

    return (
      <div className="mx-auto max-w-3xl space-y-7">
        <header className="space-y-2 border-b border-border/45 pb-4">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                stopAudio();
                setActiveClipId(null);
              }}
              className="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              All Engineering Calls
            </button>

            <span className="rounded border border-primary/30 bg-primary/10 px-2 py-0.5 font-mono text-[11px] font-medium text-primary">
              CEFR {activeClip.cefrBand} • {activeClip.scenarioTag}
            </span>
          </div>

          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
            {activeClip.title}
          </h1>
          <p className="text-xs text-muted-foreground sm:text-sm">
            {useSpanish ? activeClip.briefingEs : activeClip.briefingEn}
          </p>
        </header>

        <RewardToast reward={latestReward} />

        {/* STAGE 1: BLIND AUDIO PLAYER */}
        <section className="space-y-4 rounded-2xl border border-primary/30 bg-card/55 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Button
                type="button"
                size="sm"
                variant={playingLineIdx !== null ? "destructive" : "default"}
                disabled={speechCaps.hydrated && !speechCaps.tts}
                onClick={() => void playFullCall(activeClip)}
              >
                {playingLineIdx !== null ? (
                  <>
                    <Square className="h-3.5 w-3.5 fill-current" />
                    Stop Audio
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5 fill-current" />
                    {hasListenedOnce ? "Replay Call" : "Play Call Blind"}
                  </>
                )}
              </Button>

              <span className="font-mono text-xs text-muted-foreground">
                {playingLineIdx !== null
                  ? `Speaking (${playingLineIdx + 1}/${activeClip.transcript.length}): ${activeClip.transcript[playingLineIdx]?.speaker}`
                  : `${activeClip.transcript.length} lines • ${activeClip.durationLabel}`}
              </span>
            </div>

            <div className="flex items-center gap-1">
              {SPEED_OPTIONS.map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => setPlaybackSpeed(spd)}
                  className={cn(
                    "rounded border px-2 py-1 font-mono text-[11px] transition-colors",
                    Math.abs(playbackSpeed - spd) < 0.03
                      ? "border-primary bg-primary/15 text-primary"
                      : "border-border/70 text-muted-foreground hover:text-foreground"
                  )}
                >
                  {spd.toFixed(2)}x
                </button>
              ))}
            </div>
          </div>

          {/* Speaker Progress Dots (No text leaked during Blind Listen!) */}
          <div className="grid grid-cols-4 gap-1.5">
            {activeClip.transcript.map((line, idx) => (
              <div
                key={idx}
                className={cn(
                  "rounded-md border px-2.5 py-1.5 font-mono text-[10px] transition-colors",
                  playingLineIdx === idx
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-border/45 bg-background/40 text-muted-foreground"
                )}
              >
                {idx + 1}. {line.speaker}
              </div>
            ))}
          </div>

          {speechCaps.hydrated && !speechCaps.tts && (
            <p className="flex items-center gap-1.5 text-xs text-amber-200/90">
              <VolumeX className="h-3.5 w-3.5 shrink-0" />
              <span>
                Browser TTS is unavailable on this device — you can reveal the
                transcript below to practice reading comprehension directly.
              </span>
            </p>
          )}
        </section>

        {/* STAGE 2: COMPREHENSION CHECKS + KEY LINE DICTATION */}
        <section className="space-y-5">
          <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-primary">
            Step 2 — Check Your Comprehension Before Reading
          </h2>

          <div className="space-y-4">
            {activeClip.comprehension.map((q, qIdx) => {
              const picked = selectedAnswers[q.id];
              return (
                <div
                  key={q.id}
                  className="space-y-2.5 rounded-xl border border-border/60 bg-card/35 p-4"
                >
                  <p className="text-sm font-medium text-foreground">
                    {qIdx + 1}. {useSpanish ? q.questionEs : q.questionEn}
                  </p>
                  <div className="space-y-1.5">
                    {q.options.map((opt, idx) => {
                      const isPicked = picked === idx;
                      const serverGrade = comprehensionGrades[q.id];
                      const isCorrect =
                        serverGrade !== undefined &&
                        idx === serverGrade.correctIndex;
                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={comprehensionSubmitted}
                          onClick={() =>
                            setSelectedAnswers((prev) => ({
                              ...prev,
                              [q.id]: idx,
                            }))
                          }
                          className={cn(
                            "flex w-full items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-xs transition-colors sm:text-sm",
                            comprehensionSubmitted && isCorrect
                              ? "border-emerald-500/45 bg-emerald-500/10 text-emerald-100"
                              : comprehensionSubmitted && isPicked && !isCorrect
                                ? "border-red-500/45 bg-red-500/10 text-red-100"
                                : isPicked
                                  ? "border-primary bg-primary/10 text-foreground"
                                  : "border-border/60 bg-background/40 text-muted-foreground hover:text-foreground"
                          )}
                        >
                          <span className="font-mono text-[11px]">
                            {String.fromCharCode(65 + idx)}.
                          </span>
                          <span>{opt}</span>
                        </button>
                      );
                    })}
                  </div>
                  {comprehensionSubmitted && comprehensionGrades[q.id] && (
                    <p className="text-xs text-muted-foreground">
                      {useSpanish
                        ? comprehensionGrades[q.id]!.explanationEs
                        : comprehensionGrades[q.id]!.explanationEn}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {/* Key-Line Dictation */}
          <div className="space-y-3 rounded-xl border border-border/60 bg-card/35 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium text-foreground">
                3.{" "}
                {useSpanish
                  ? activeClip.dictation.contextPromptEs
                  : activeClip.dictation.contextPromptEn}
              </p>
              <TtsPlayButton
                text={activeClip.dictation.targetSentence}
                speed={playbackSpeed}
                label="Play Key Line"
              />
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                value={dictationInput}
                onChange={(e) => setDictationInput(e.target.value)}
                placeholder="Type the English sentence you hear..."
                className="flex-1 text-xs sm:text-sm"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!dictationInput.trim()}
                onClick={() =>
                  setDictationResult(
                    scoreListeningDictation(
                      activeClip.dictation.targetSentence,
                      dictationInput
                    )
                  )
                }
              >
                Check Dictation
              </Button>
            </div>

            {dictationResult && (
              <div
                className={cn(
                  "rounded-lg border p-3 text-xs",
                  dictationResult.passed
                    ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-100"
                    : "border-amber-500/35 bg-amber-500/10 text-amber-100"
                )}
              >
                <p className="font-mono font-semibold">
                  Dictation accuracy: {dictationResult.accuracyPercent}% (
                  {dictationResult.matchedWords}/
                  {dictationResult.totalExpectedWords} words)
                </p>
                {dictationResult.missingKeywords.length > 0 && (
                  <p className="mt-1 opacity-90">
                    Missed words:{" "}
                    {dictationResult.missingKeywords.join(", ")}
                  </p>
                )}
              </div>
            )}
          </div>

          {!transcriptUnlocked && (
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button
                type="button"
                disabled={!allQuestionsAnswered || savingProgress}
                onClick={() => void handleUnlockAndSave(activeClip)}
              >
                {savingProgress ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
                Check Answers &amp; Reveal Transcript
              </Button>
            </div>
          )}
        </section>

        {/* STAGE 3: REVEALED TRANSCRIPT + CONNECTED SPEECH CALLOUTS */}
        {transcriptUnlocked && (
          <section className="space-y-5 border-t border-border/45 pt-6">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                Full Transcript &amp; Spoken Features Unlocked
              </h2>
            </div>

            <div className="divide-y divide-border/40 rounded-xl border border-border/60 bg-card/40">
              {activeClip.transcript.map((line, idx) => (
                <div key={idx} className="space-y-1 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-semibold text-primary">
                      {line.speaker}
                    </span>
                    <TtsPlayButton
                      text={line.textEn}
                      speed={playbackSpeed}
                      label="Replay"
                    />
                  </div>
                  <p className="text-sm font-medium text-foreground">
                    {line.textEn}
                  </p>
                  {useSpanish && (
                    <p className="text-xs text-muted-foreground">
                      {line.translationEs}
                    </p>
                  )}
                </div>
              ))}
            </div>

            <div className="space-y-2.5">
              <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Real Spoken Patterns to Save
              </h3>
              <div className="grid gap-3 sm:grid-cols-2">
                {activeClip.spokenFeatures.map((feat, idx) => {
                  const isSaved = savedChunks.has(feat.spokenForm);
                  return (
                    <div
                      key={idx}
                      className="space-y-1.5 rounded-xl border border-border/60 bg-card/35 p-3.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <code className="font-mono font-semibold text-primary">
                          {feat.spokenForm}
                        </code>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={isSaved}
                          onClick={() =>
                            void handleSaveSpokenChunk(
                              feat.spokenForm,
                              feat.meaningEs,
                              activeClip.cefrBand
                            )
                          }
                          className="h-6 px-2 text-[11px]"
                        >
                          {isSaved ? (
                            <>
                              <BookmarkCheck className="h-3 w-3 text-emerald-400" />
                              Saved
                            </>
                          ) : (
                            <>
                              <BookmarkPlus className="h-3 w-3" />
                              Save
                            </>
                          )}
                        </Button>
                      </div>
                      <p className="text-foreground">{feat.meaningEs}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {feat.usageNoteEn}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}
      </div>
    );
  }

  // ==========================================================================
  // VIEW B: LISTENING LAB CATALOG (A1 -> C1)
  // ==========================================================================
  const doneCount = Object.keys(completedMap).length;
  const pct =
    clips.length > 0 ? Math.round((doneCount / clips.length) * 100) : 0;

  return (
    <div className="space-y-8">
      {saveError && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs text-red-200">
          {saveError}
        </div>
      )}
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border/45 pb-5">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-primary">
            <Headphones className="h-3.5 w-3.5" />
            CEFR Skill 4 • Real-Call Ear Training (Zero AI Quota)
          </span>
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
            Listening &amp; Call Comprehension Lab
          </h1>
          <p className="max-w-2xl text-xs text-muted-foreground sm:text-sm">
            {useSpanish
              ? "Entrená el oído para reuniones reales en inglés: escuchá primero sin texto, respondé comprensión + dictado clave y recién al final destapá la transcripción bilingüe."
              : "Train your ear for real remote calls: listen blind at adjustable speeds, verify comprehension and key-line dictation, then unlock the transcript and connected-speech notes."}
          </p>
        </div>

        <div className="w-full sm:w-52">
          <div className="mb-1.5 flex items-center justify-between font-mono text-xs tabular-nums">
            <span className="text-muted-foreground">Calls Completed</span>
            <span className="font-semibold text-foreground">
              {doneCount}/{clips.length}
            </span>
          </div>
          <Progress value={pct} className="h-1.5" />
        </div>
      </header>

      <Tabs value={labTab} onValueChange={setLabTab}>
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="calls" className="text-xs">
            {useSpanish
              ? `Llamadas reales (${clips.length})`
              : `Engineering Calls (${clips.length})`}
          </TabsTrigger>
          <TabsTrigger value="connected_speech" className="text-xs">
            {useSpanish
              ? `Inglés rápido (${CONNECTED_SPEECH_DRILLS.length})`
              : `Fast Spoken English (${CONNECTED_SPEECH_DRILLS.length})`}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="calls" className="mt-5">
      <div className="divide-y divide-border/45 rounded-xl border border-border/60 bg-card/35">
        {clips.map((clip) => {
          const rec = completedMap[clip.id];
          return (
            <div
              key={clip.id}
              className="flex flex-col justify-between gap-3 p-4 transition-colors hover:bg-white/[0.02] sm:flex-row sm:items-center sm:px-5"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded border border-border/70 bg-white/[0.03] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-foreground">
                    {clip.cefrBand}
                  </span>
                  <span className="font-mono text-[11px] text-primary">
                    {clip.scenarioTag}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground">
                    <Volume2 className="h-3 w-3" />
                    {clip.durationLabel} • {clip.defaultSpeed.toFixed(2)}x
                  </span>
                  {rec && (
                    <span className="font-mono text-[11px] text-emerald-300">
                      • Best {rec.bestScore}%
                    </span>
                  )}
                </div>
                <h2 className="text-sm font-semibold text-foreground">
                  {clip.title}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {useSpanish ? clip.briefingEs : clip.briefingEn}
                </p>
              </div>

              <Button
                type="button"
                variant={rec ? "outline" : "default"}
                size="sm"
                onClick={() => openClip(clip)}
                className="shrink-0 self-end sm:self-center"
              >
                {rec ? "Replay Call" : "Listen Blind"}
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          );
        })}
      </div>
        </TabsContent>

        {/* TAB 2: Connected Speech & Reduced Forms Decoder */}
        <TabsContent value="connected_speech" className="mt-5">
          {(() => {
            const drill =
              CONNECTED_SPEECH_DRILLS[csIdx % CONNECTED_SPEECH_DRILLS.length]!;
            return (
              <div className="mx-auto max-w-3xl space-y-5 rounded-2xl border border-primary/30 bg-card/45 p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded border border-primary/35 bg-primary/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-primary">
                      {drill.cefrBand} • {drill.phenomenonLabel}
                    </span>
                  </div>
                  <span className="font-mono text-xs text-muted-foreground">
                    Drill {(csIdx % CONNECTED_SPEECH_DRILLS.length) + 1} /{" "}
                    {CONNECTED_SPEECH_DRILLS.length} • Decoded{" "}
                    {csCompletedIds.size}
                  </span>
                </div>

                <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                  {useSpanish
                    ? "Cuando hablan rápido en una call juntan palabras (ej. «Did you» suena «Didja»). Escuchá la frase rápida y escribí las palabras completas."
                    : "In real meetings, native speakers blend words together (e.g. 'Did you' → 'Didja'). Listen at fast speed and type the full standard words."}
                </p>

                <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border/60 bg-background/60 p-4">
                  <TtsPlayButton
                    text={drill.spokenAudioText}
                    speed={drill.playbackRate}
                    label={`Play Fast (${drill.playbackRate.toFixed(2)}x)`}
                  />
                  <TtsPlayButton
                    text={drill.spokenAudioText}
                    speed={0.82}
                    label="Compare Slow (0.82x)"
                  />
                </div>

                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    value={csInput}
                    onChange={(e) => setCsInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && csInput.trim()) {
                        e.preventDefault();
                        const r = scoreConnectedSpeechDecode(drill, csInput);
                        setCsResult(r);
                        if (r.passed) {
                          setCsCompletedIds((prev) =>
                            new Set(prev).add(drill.id)
                          );
                        }
                      }
                    }}
                    placeholder="Type the full unreduced English words you hear..."
                    className="flex-1 text-xs sm:text-sm"
                  />
                  <Button
                    type="button"
                    size="sm"
                    disabled={!csInput.trim()}
                    onClick={() => {
                      const r = scoreConnectedSpeechDecode(drill, csInput);
                      setCsResult(r);
                      if (r.passed) {
                        setCsCompletedIds((prev) =>
                          new Set(prev).add(drill.id)
                        );
                      }
                    }}
                  >
                    Decode Audio
                  </Button>
                </div>

                {csResult && (
                  <div className="space-y-3 rounded-xl border border-border/70 bg-background/70 p-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={cn(
                          "font-mono font-semibold",
                          csResult.passed
                            ? "text-emerald-300"
                            : "text-amber-200"
                        )}
                      >
                        Decoded {csResult.accuracyPercent}% (
                        {csResult.matchedWords}/{csResult.totalExpectedWords}{" "}
                        words)
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setCsIdx((prev) => prev + 1);
                          setCsInput("");
                          setCsResult(null);
                        }}
                      >
                        Next Rapid Clip
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </div>

                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <div className="rounded-lg border border-amber-500/25 bg-amber-500/[0.06] p-3">
                        <span className="font-mono text-[10px] uppercase text-amber-200">
                          How It Sounds in Rapid Speech
                        </span>
                        <p className="mt-1 font-mono text-amber-100">
                          {drill.acousticApproximation}
                        </p>
                      </div>
                      <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/[0.06] p-3">
                        <span className="font-mono text-[10px] uppercase text-emerald-300">
                          Actual Written Words
                        </span>
                        <p className="mt-1 font-medium text-emerald-100">
                          {drill.canonicalUnreducedText}
                        </p>
                      </div>
                    </div>

                    <p className="leading-relaxed text-muted-foreground">
                      {useSpanish ? drill.explanationEs : drill.explanationEn}
                    </p>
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
