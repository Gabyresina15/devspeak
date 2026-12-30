"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  ExternalLink,
  Headphones,
  Loader2,
  Lock,
  Mic,
  Play,
  ShieldAlert,
  Square,
  XCircle,
} from "lucide-react";
import type { CefrLevel } from "@/types/database";
import {
  CEFR_PROMOTION_EXAMS,
  EF_SET_BAND_RANGES,
  EXAM_POLICY,
  type ExamEligibilitySummary,
  type NonCompensatoryExamVerdict,
} from "@/lib/exam/cefr-exam";
import type { ExamAttemptHistoryRow } from "@/lib/exam/eligibility-server";
import type { PersistedVaultErrorSummary } from "@/lib/srs/vault-service";
import type { SttSessionController } from "@/lib/speech/types";
import {
  browserSpeechProvider,
  useBrowserSpeechCapabilities,
} from "@/lib/speech/browser-speech";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

interface ExamWorkspaceProps {
  currentLevel: CefrLevel;
  eligibility: ExamEligibilitySummary;
  pastAttempts: ExamAttemptHistoryRow[];
}

type ExamStep = "reading" | "listening" | "writing" | "speaking";

interface ExamSubmissionResult {
  attemptId: string | null;
  fromLevel: CefrLevel;
  targetLevel: CefrLevel;
  passed: boolean;
  overallScore: number;
  efSetEquivalent: number;
  blockingSkills: string[];
  cooldownUntil: string | null;
  skillProfile: NonCompensatoryExamVerdict["skillProfile"];
  diagnosticReport: {
    overallDiagnosticSummary: string;
    writingRubric: { feedback: string };
    speakingRubric: { feedback: string; fillersDetected: number };
  };
  savedErrors: PersistedVaultErrorSummary[];
  fallbackNotice: string | null;
}

function countWords(text: string): number {
  return text
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0).length;
}

export function ExamWorkspace({
  currentLevel,
  eligibility,
  pastAttempts,
}: ExamWorkspaceProps) {
  const router = useRouter();
  const speechCaps = useBrowserSpeechCapabilities();

  const blueprint = eligibility.targetLevel
    ? CEFR_PROMOTION_EXAMS[eligibility.targetLevel]
    : null;

  const [inExam, setInExam] = React.useState(false);
  const [step, setStep] = React.useState<ExamStep>("reading");

  // Exam answers state
  const [readingAnswers, setReadingAnswers] = React.useState<(number | null)[]>(
    () => [null, null, null, null, null, null]
  );
  const [listeningAnswers, setListeningAnswers] = React.useState<
    (number | null)[]
  >(() => [null, null, null]);
  const [listeningDictation, setListeningDictation] = React.useState("");
  const [listeningPlaysUsed, setListeningPlaysUsed] = React.useState(0);
  const [playingAudio, setPlayingAudio] = React.useState(false);

  const [writingResponse, setWritingResponse] = React.useState("");
  const [speakingTranscript, setSpeakingTranscript] = React.useState("");
  const [speakingRecording, setSpeakingRecording] = React.useState(false);
  const [speakingElapsed, setSpeakingElapsed] = React.useState(0);
  const [speakingUsedVoice, setSpeakingUsedVoice] = React.useState(false);

  const [submitting, setSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<ExamSubmissionResult | null>(null);
  const [sharingBusyId, setSharingBusyId] = React.useState<string | null>(null);
  const [sharedUrlsByAttempt, setSharedUrlsByAttempt] = React.useState<
    Record<string, string | null>
  >(() => {
    const map: Record<string, string | null> = {};
    for (const att of pastAttempts) {
      if (att.isPublicShared && att.publicShareToken) {
        map[att.id] = `/verify/${att.publicShareToken}`;
      }
    }
    return map;
  });

  async function handleToggleCertificateShare(
    attemptId: string,
    nextShared: boolean
  ) {
    setSharingBusyId(attemptId);
    try {
      const res = await fetch("/api/exam/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ attemptId, shared: nextShared }),
      });
      const payload = (await res.json()) as {
        isPublicShared?: boolean;
        verifyPath?: string;
        error?: string;
      };
      if (res.ok && payload.verifyPath) {
        setSharedUrlsByAttempt((prev) => ({
          ...prev,
          [attemptId]: payload.isPublicShared ? payload.verifyPath! : null,
        }));
        router.refresh();
      } else if (payload.error) {
        setErrorMsg(payload.error);
      }
    } finally {
      setSharingBusyId(null);
    }
  }

  const cancelAudioRef = React.useRef(false);
  const sttRef = React.useRef<SttSessionController | null>(null);

  React.useEffect(() => {
    return () => {
      cancelAudioRef.current = true;
      browserSpeechProvider.stopTts();
      sttRef.current?.stop();
    };
  }, []);

  React.useEffect(() => {
    if (!speakingRecording) return;
    const id = window.setInterval(() => {
      setSpeakingElapsed((prev) => {
        if (prev + 1 >= 60) {
          sttRef.current?.stop();
          sttRef.current = null;
          setSpeakingRecording(false);
          return 60;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [speakingRecording]);

  async function handlePlayExamAudio() {
    if (!blueprint) return;
    if (playingAudio) {
      cancelAudioRef.current = true;
      browserSpeechProvider.stopTts();
      setPlayingAudio(false);
      return;
    }

    if (listeningPlaysUsed >= EXAM_POLICY.maxListeningReplays) return;

    setListeningPlaysUsed((prev) => prev + 1);
    cancelAudioRef.current = false;
    setPlayingAudio(true);

    for (const line of blueprint.listening.scriptLines) {
      if (cancelAudioRef.current) break;
      await browserSpeechProvider.speakTts({
        text: line.textEn,
        rate: blueprint.listening.playbackRate,
      });
    }

    setPlayingAudio(false);
  }

  function handleToggleSpeakingMic() {
    if (speakingRecording) {
      sttRef.current?.stop();
      sttRef.current = null;
      setSpeakingRecording(false);
      return;
    }

    setSpeakingElapsed(0);
    const session = browserSpeechProvider.startStt({
      language: "en-US",
      continuous: true,
      onTranscript: (chunk, isFinal) => {
        if (isFinal) {
          setSpeakingTranscript((prev) => (prev ? `${prev} ${chunk}` : chunk));
          setSpeakingUsedVoice(true);
        }
      },
      onError: () => {
        setSpeakingRecording(false);
        sttRef.current = null;
      },
      onEnd: () => {
        setSpeakingRecording(false);
        sttRef.current = null;
      },
    });
    if (session) {
      sttRef.current = session;
      setSpeakingRecording(true);
    }
  }

  async function handleSubmitExam() {
    if (!blueprint) return;
    if (speakingRecording) {
      sttRef.current?.stop();
      setSpeakingRecording(false);
    }
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const response = await fetch("/api/exam/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetLevel: blueprint.targetLevel,
          readingAnswers,
          listeningAnswers,
          listeningDictation: listeningDictation.trim(),
          writingResponse: writingResponse.trim(),
          speakingTranscript: speakingTranscript.trim(),
          speakingModality: speakingUsedVoice ? "voice" : "text",
          speakingDurationSeconds: speakingElapsed > 0 ? speakingElapsed : null,
        }),
      });

      const payload = (await response.json()) as Partial<ExamSubmissionResult> & {
        error?: string;
      };

      if (!response.ok || !payload.skillProfile) {
        setErrorMsg(payload.error ?? "Could not evaluate exam submission.");
        return;
      }

      setResult(payload as ExamSubmissionResult);
      setInExam(false);
      router.refresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Network error submitting exam."
      );
    } finally {
      setSubmitting(false);
    }
  }

  // ==========================================================================
  // VIEW A: OFFICIAL NON-COMPENSATORY RESULT PROFILE
  // ==========================================================================
  if (result) {
    const skillsList = [
      { key: "reading" as const, label: "Reading & Grammar" },
      { key: "listening" as const, label: "Blind Listening" },
      { key: "writing" as const, label: "Timed Async Writing" },
      { key: "speaking" as const, label: "Timed Oral Speaking" },
    ];

    return (
      <div className="mx-auto max-w-3xl space-y-7">
        <div
          className={cn(
            "space-y-3 rounded-2xl border p-6",
            result.passed
              ? "border-emerald-500/40 bg-emerald-500/[0.08]"
              : "border-amber-500/40 bg-amber-500/[0.06]"
          )}
        >
          <div className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider">
            {result.passed ? (
              <>
                <Award className="h-4 w-4 text-emerald-400" />
                <span className="text-emerald-300">
                  Promoted: CEFR {result.fromLevel} → {result.targetLevel}
                </span>
              </>
            ) : (
              <>
                <ShieldAlert className="h-4 w-4 text-amber-400" />
                <span className="text-amber-200">
                  Promotion Blocked (Non-Compensatory Floor Check)
                </span>
              </>
            )}
          </div>

          <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            {result.passed
              ? `Congratulations — You Certified at CEFR ${result.targetLevel}`
              : `Remaining at CEFR ${result.fromLevel} • 48h Reinforcement Window`}
          </h1>

          <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
            {result.diagnosticReport.overallDiagnosticSummary}
          </p>

          <div className="flex flex-wrap gap-6 pt-2 font-mono text-xs">
            <span>
              Exam Overall:{" "}
              <strong className="text-foreground">
                {result.overallScore}/100
              </strong>{" "}
              (min {EXAM_POLICY.cutScores.overall})
            </span>
            <span>
              EF SET Est.:{" "}
              <strong className="text-primary">
                {result.efSetEquivalent}/100
              </strong>
            </span>
          </div>
        </div>

        {/* 4-Skill Profile Reporting */}
        <section className="space-y-3">
          <h2 className="text-sm font-semibold">
            4-Skill Non-Compensatory Profile Report
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {skillsList.map((s) => {
              const data = result.skillProfile[s.key];
              return (
                <div
                  key={s.key}
                  className={cn(
                    "space-y-2 rounded-xl border p-4",
                    data.metFloor
                      ? "border-emerald-500/30 bg-card/50"
                      : "border-red-500/35 bg-red-500/[0.04]"
                  )}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-foreground">
                      {s.label}
                    </span>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 font-mono font-semibold",
                        data.metFloor ? "text-emerald-300" : "text-red-300"
                      )}
                    >
                      {data.metFloor ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5" />
                      )}
                      {data.score}/100 (floor {data.floor})
                    </span>
                  </div>
                  <Progress value={data.score} className="h-1.5" />
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>Band: CEFR {data.achievedLevelLabel}</span>
                    {!data.metFloor && (
                      <Link
                        href={data.remediationHref}
                        className="font-medium text-primary hover:underline"
                      >
                        Train this skill →
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="grid gap-4 text-xs sm:grid-cols-2">
          <div className="rounded-xl border border-border/60 bg-card/40 p-4">
            <h3 className="font-semibold text-foreground">Writing Feedback</h3>
            <p className="mt-1.5 leading-relaxed text-muted-foreground">
              {result.diagnosticReport.writingRubric.feedback}
            </p>
          </div>
          <div className="rounded-xl border border-border/60 bg-card/40 p-4">
            <h3 className="font-semibold text-foreground">Speaking Feedback</h3>
            <p className="mt-1.5 leading-relaxed text-muted-foreground">
              {result.diagnosticReport.speakingRubric.feedback}
            </p>
          </div>
        </section>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Button asChild>
            <Link href="/dashboard">Return to Dashboard</Link>
          </Button>
          {result.passed && result.attemptId && (
            <>
              {sharedUrlsByAttempt[result.attemptId] ? (
                <Button asChild variant="outline">
                  <Link
                    href={sharedUrlsByAttempt[result.attemptId]!}
                    target="_blank"
                  >
                    Open Public LinkedIn Certificate
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  disabled={sharingBusyId === result.attemptId}
                  onClick={() =>
                    void handleToggleCertificateShare(result.attemptId!, true)
                  }
                >
                  {sharingBusyId === result.attemptId && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  Generate Public LinkedIn Certificate
                </Button>
              )}
            </>
          )}
          {result.passed && (
            <Button asChild variant="outline">
              <a
                href="https://www.efset.org/4-skill/"
                target="_blank"
                rel="noopener noreferrer"
              >
                Validate Externally on Free EF SET
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </Button>
          )}
          {result.savedErrors.length > 0 && (
            <Button asChild variant="outline">
              <Link href="/vault">
                Review {result.savedErrors.length} Exam Error(s) in Vault
              </Link>
            </Button>
          )}
        </div>
      </div>
    );
  }

  // ==========================================================================
  // VIEW B: ACTIVE EXAM MODE (ZERO HINTS, ZERO SPANISH SCAFFOLDING)
  // ==========================================================================
  if (inExam && blueprint) {
    const readingDone = readingAnswers.every((a) => a !== null);
    const listeningDone =
      listeningAnswers.every((a) => a !== null) &&
      listeningDictation.trim().length >= 5;
    const writingWords = countWords(writingResponse);
    const speakingWords = countWords(speakingTranscript);

    const stepsMeta: { id: ExamStep; label: string }[] = [
      { id: "reading", label: "1. Reading (6)" },
      { id: "listening", label: "2. Blind Audio" },
      { id: "writing", label: "3. Timed Writing" },
      { id: "speaking", label: "4. Timed Speaking" },
    ];

    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="space-y-3 border-b border-border/45 pb-4">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs font-semibold uppercase tracking-wider text-primary">
              Official Promotion Exam • CEFR {blueprint.fromLevel} →{" "}
              {blueprint.targetLevel}
            </span>
            <span className="rounded border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] text-amber-200">
              No Hints • Non-Compensatory
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {stepsMeta.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStep(s.id)}
                className={cn(
                  "rounded-lg border px-2.5 py-1.5 text-left text-[11px] font-medium transition-colors",
                  step === s.id
                    ? "border-primary bg-primary/15 text-foreground"
                    : "border-border/50 bg-card/30 text-muted-foreground"
                )}
              >
                {s.label}
              </button>
            ))}
          </div>
        </header>

        {errorMsg && (
          <p className="flex items-center gap-1.5 text-xs text-red-300">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
            <span>{errorMsg}</span>
          </p>
        )}

        {/* SECTION 1: READING & APPLIED GRAMMAR */}
        {step === "reading" && (
          <div className="space-y-5">
            {blueprint.reading.items.map((item, idx) => (
              <div
                key={item.id}
                className="space-y-2.5 rounded-xl border border-border/60 bg-card/40 p-4"
              >
                {item.contextSnippet && (
                  <p className="rounded-lg border border-border/50 bg-background/60 p-3 font-mono text-xs leading-relaxed text-muted-foreground">
                    {item.contextSnippet}
                  </p>
                )}
                <p className="text-sm font-medium text-foreground">
                  {idx + 1}. {item.prompt}
                </p>
                <div className="space-y-1.5">
                  {item.options.map((opt, optIdx) => {
                    const selected = readingAnswers[idx] === optIdx;
                    return (
                      <button
                        key={optIdx}
                        type="button"
                        onClick={() =>
                          setReadingAnswers((prev) =>
                            prev.map((v, i) => (i === idx ? optIdx : v))
                          )
                        }
                        className={cn(
                          "flex w-full items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-xs transition-colors sm:text-sm",
                          selected
                            ? "border-primary bg-primary/10 text-foreground"
                            : "border-border/60 bg-background/40 text-muted-foreground hover:text-foreground"
                        )}
                      >
                        <span className="font-mono text-[11px]">
                          {String.fromCharCode(65 + optIdx)}.
                        </span>
                        <span>{opt}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            <div className="flex justify-end">
              <Button
                type="button"
                disabled={!readingDone}
                onClick={() => setStep("listening")}
              >
                Continue to Blind Listening
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}

        {/* SECTION 2: BLIND LISTENING (MAX 2 PLAYS) */}
        {step === "listening" && (
          <div className="space-y-5">
            <div className="space-y-3 rounded-xl border border-primary/30 bg-card/55 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <Headphones className="h-4 w-4 text-primary" />
                  {blueprint.listening.contextLabel}
                </span>
                <span className="font-mono text-xs text-amber-200">
                  {EXAM_POLICY.maxListeningReplays - listeningPlaysUsed}/
                  {EXAM_POLICY.maxListeningReplays} plays left
                </span>
              </div>

              <Button
                type="button"
                size="sm"
                variant={playingAudio ? "destructive" : "default"}
                disabled={
                  !playingAudio &&
                  listeningPlaysUsed >= EXAM_POLICY.maxListeningReplays
                }
                onClick={() => void handlePlayExamAudio()}
              >
                {playingAudio ? (
                  <>
                    <Square className="h-3.5 w-3.5 fill-current" />
                    Stop Audio
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5 fill-current" />
                    Play Certification Audio ({blueprint.listening.playbackRate}x)
                  </>
                )}
              </Button>
            </div>

            {blueprint.listening.questions.map((q, idx) => (
              <div
                key={q.id}
                className="space-y-2 rounded-xl border border-border/60 bg-card/40 p-4"
              >
                <p className="text-sm font-medium text-foreground">
                  {idx + 1}. {q.prompt}
                </p>
                <div className="space-y-1.5">
                  {q.options.map((opt, optIdx) => (
                    <button
                      key={optIdx}
                      type="button"
                      onClick={() =>
                        setListeningAnswers((prev) =>
                          prev.map((v, i) => (i === idx ? optIdx : v))
                        )
                      }
                      className={cn(
                        "flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors sm:text-sm",
                        listeningAnswers[idx] === optIdx
                          ? "border-primary bg-primary/10 text-foreground"
                          : "border-border/60 bg-background/40 text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <span className="font-mono text-[11px]">
                        {String.fromCharCode(65 + optIdx)}.
                      </span>
                      <span>{opt}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}

            <div className="space-y-2 rounded-xl border border-border/60 bg-card/40 p-4">
              <p className="text-xs font-medium text-foreground">
                4. Type the key closing/action sentence you heard from the audio:
              </p>
              <Input
                value={listeningDictation}
                onChange={(e) => setListeningDictation(e.target.value)}
                placeholder="Type what you heard in English..."
              />
            </div>

            <div className="flex justify-between">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setStep("reading")}
              >
                Back
              </Button>
              <Button
                type="button"
                disabled={!listeningDone}
                onClick={() => setStep("writing")}
              >
                Continue to Timed Writing
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}

        {/* SECTION 3: TIMED WRITING */}
        {step === "writing" && (
          <div className="space-y-5">
            <div className="space-y-2 rounded-xl border border-border/60 bg-card/45 p-5">
              <h2 className="text-sm font-semibold text-foreground">
                {blueprint.writing.scenarioTitle}
              </h2>
              <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                {blueprint.writing.prompt}
              </p>
              <Textarea
                rows={7}
                maxLength={2500}
                value={writingResponse}
                onChange={(e) => setWritingResponse(e.target.value)}
                placeholder="Write your response in English (no hints or scaffolding during exam)..."
                className="mt-3"
              />
              <div className="flex items-center justify-between font-mono text-[11px] text-muted-foreground">
                <span>
                  {writingWords} words (target ≥ {blueprint.writing.minWords}{" "}
                  words)
                </span>
                <span>~{blueprint.writing.recommendedMinutes} min</span>
              </div>
            </div>

            <div className="flex justify-between">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setStep("listening")}
              >
                Back
              </Button>
              <Button
                type="button"
                disabled={writingResponse.trim().length < 20}
                onClick={() => setStep("speaking")}
              >
                Continue to Timed Speaking
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}

        {/* SECTION 4: TIMED SPEAKING & SUBMIT */}
        {step === "speaking" && (
          <div className="space-y-5">
            <div className="space-y-3 rounded-xl border border-border/60 bg-card/45 p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-foreground">
                  {blueprint.speaking.scenarioTitle}
                </h2>
                <span className="inline-flex items-center gap-1 font-mono text-xs text-muted-foreground">
                  <Clock className="h-3.5 w-3.5 text-primary" />
                  00:{String(speakingElapsed).padStart(2, "0")} / 01:00
                </span>
              </div>

              <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                {blueprint.speaking.prompt}
              </p>

              {(!speechCaps.hydrated || speechCaps.stt) && (
                <Button
                  type="button"
                  size="sm"
                  variant={speakingRecording ? "destructive" : "default"}
                  onClick={handleToggleSpeakingMic}
                >
                  {speakingRecording ? (
                    <>
                      <Square className="h-3.5 w-3.5 fill-current" />
                      Stop Microphone
                    </>
                  ) : (
                    <>
                      <Mic className="h-3.5 w-3.5" />
                      Start 60s Oral Recording
                    </>
                  )}
                </Button>
              )}

              <Textarea
                rows={6}
                maxLength={2500}
                value={speakingTranscript}
                onChange={(e) => setSpeakingTranscript(e.target.value)}
                placeholder="Speak via microphone above (or type your spoken response if no mic is available)..."
              />

              <p className="font-mono text-[11px] text-muted-foreground">
                {speakingWords} words (target ≥ {blueprint.speaking.minWords}{" "}
                words) • Modality: {speakingUsedVoice ? "voice" : "text"}
              </p>
            </div>

            <div className="flex justify-between">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setStep("writing")}
              >
                Back
              </Button>
              <Button
                type="button"
                disabled={
                  submitting ||
                  !readingDone ||
                  !listeningDone ||
                  writingResponse.trim().length < 20 ||
                  speakingTranscript.trim().length < 20
                }
                onClick={() => void handleSubmitExam()}
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Grading 4 Skills...
                  </>
                ) : (
                  <>
                    <Award className="h-4 w-4" />
                    Submit Official Exam
                  </>
                )}
              </Button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==========================================================================
  // VIEW C: PROMOTION EXAM HUB & 5 MASTERY GATES CHECKLIST
  // ==========================================================================
  const targetRange = eligibility.targetLevel
    ? EF_SET_BAND_RANGES[eligibility.targetLevel]
    : null;
  const gatesPct = Math.round(
    (eligibility.gatesPassedCount / Math.max(1, eligibility.totalGatesCount)) *
      100
  );

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <header className="space-y-1.5 border-b border-border/45 pb-5">
        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-primary">
          <Award className="h-3.5 w-3.5" />
          Non-Compensatory CEFR Certification • EF SET Aligned
        </span>
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
          {eligibility.targetLevel
            ? `Level-Up Mastery Exam: CEFR ${currentLevel} → ${eligibility.targetLevel}`
            : "Certified at CEFR C2 Mastery"}
        </h1>
        <p className="max-w-2xl text-xs text-muted-foreground sm:text-sm">
          {blueprint
            ? `${blueprint.cefrStageName} — requires clearing all 5 longitudinal Mastery Gates (minimum ${EXAM_POLICY.minDistinctPracticeDays} distinct practice days) and passing all 4 skills independently without hints.`
            : "You have reached the highest CEFR band in DevSpeak. Keep sharpening executive nuance across simulations and validate externally on EF SET."}
        </p>
      </header>

      {blueprint && targetRange && (
        <>
          {/* Unlock / Launch Hero */}
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-primary/30 bg-card/55 p-6 sm:flex-row sm:items-center">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                <span className="rounded bg-primary/15 px-2 py-0.5 text-primary">
                  Target: CEFR {blueprint.targetLevel}
                </span>
                <span className="text-muted-foreground">
                  EF SET Scale: {targetRange.label}
                </span>
                <span className="text-muted-foreground">
                  • ~{blueprint.durationMinutes} min
                </span>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Passing bar: Overall ≥{" "}
                <strong className="text-foreground">75/100</strong> AND Reading
                ≥ 70, Listening ≥ 65, Writing ≥ 65, Speaking ≥ 65. Failed
                attempts trigger a{" "}
                <strong className="text-foreground">48-hour cooldown</strong>.
              </p>
            </div>

            <Button
              type="button"
              size="lg"
              disabled={!eligibility.canStartExam}
              onClick={() => {
                setResult(null);
                setErrorMsg(null);
                setStep("reading");
                setInExam(true);
              }}
              className="shrink-0"
            >
              {eligibility.canStartExam ? (
                <>
                  Start {blueprint.targetLevel} Exam
                  <ArrowRight className="h-4 w-4" />
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4" />
                  {eligibility.cooldownActive
                    ? "48h Cooldown Active"
                    : `Locked (${eligibility.gatesPassedCount}/${eligibility.totalGatesCount} Gates)`}
                </>
              )}
            </Button>
          </div>

          {eligibility.cooldownActive && eligibility.cooldownUntilIso && (
            <div className="flex items-center gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs text-amber-200">
              <Clock className="h-4 w-4 shrink-0" />
              <span>
                Reinforcement cooldown active until{" "}
                <strong className="font-mono">
                  {new Date(eligibility.cooldownUntilIso).toLocaleString()}
                </strong>
                . Use this window to strengthen your blocking skill(s).
              </span>
            </div>
          )}

          {/* 5 Mastery Gates Checklist */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">
                5 Longitudinal Mastery Gates (Anti-Cramming Protection)
              </h2>
              <span className="font-mono text-xs text-muted-foreground">
                {eligibility.gatesPassedCount}/{eligibility.totalGatesCount}{" "}
                unlocked
              </span>
            </div>
            <Progress value={gatesPct} className="h-1.5" />

            <div className="divide-y divide-border/45 rounded-xl border border-border/60 bg-card/35">
              {eligibility.gates.map((gate) => (
                <div
                  key={gate.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-4"
                >
                  <div className="flex items-start gap-3">
                    {gate.passed ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    ) : (
                      <Lock className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                    )}
                    <div>
                      <p className="text-sm font-medium text-foreground">
                        {gate.label}
                      </p>
                      <p className="font-mono text-[11px] text-muted-foreground">
                        Current: {gate.currentValue} • Required:{" "}
                        {gate.targetValue}
                      </p>
                    </div>
                  </div>

                  {!gate.passed && (
                    <Button asChild variant="outline" size="sm">
                      <Link href={gate.actionHref}>{gate.actionLabel}</Link>
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </section>
        </>
      )}

      {/* Past Exam Attempts History */}
      {pastAttempts.length > 0 && (
        <section className="space-y-3 border-t border-border/45 pt-6">
          <h2 className="text-sm font-semibold">Past Promotion Exam Attempts</h2>
          <div className="divide-y divide-border/40 rounded-xl border border-border/60 bg-card/35 text-xs">
            {pastAttempts.map((att) => (
              <div
                key={att.id}
                className="flex flex-wrap items-center justify-between gap-2 p-4"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 font-mono">
                    <span
                      className={
                        att.passed ? "text-emerald-300" : "text-amber-300"
                      }
                    >
                      {att.passed ? "PASSED" : "BLOCKED"}
                    </span>
                    <span className="font-semibold text-foreground">
                      {att.fromLevel} → {att.targetLevel}
                    </span>
                    <span className="text-muted-foreground">
                      Overall {att.overallScore}/100 (EF SET ~
                      {att.efSetEquivalent})
                    </span>
                  </div>
                  <p className="font-mono text-[11px] text-muted-foreground">
                    R:{att.readingScore} • L:{att.listeningScore} • W:
                    {att.writingScore} • S:{att.speakingScore}
                    {att.blockingSkills.length > 0
                      ? ` • Blocked by: ${att.blockingSkills.join(", ")}`
                      : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {att.passed && (
                    <>
                      {sharedUrlsByAttempt[att.id] ? (
                        <>
                          <Link
                            href={sharedUrlsByAttempt[att.id]!}
                            target="_blank"
                            className="inline-flex items-center gap-1 rounded border border-emerald-500/35 bg-emerald-500/10 px-2 py-1 font-mono text-[11px] font-medium text-emerald-200 hover:bg-emerald-500/20"
                          >
                            Verified Link
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                          <button
                            type="button"
                            disabled={sharingBusyId === att.id}
                            onClick={() =>
                              void handleToggleCertificateShare(att.id, false)
                            }
                            className="text-[11px] text-muted-foreground hover:text-foreground"
                          >
                            Unpublish
                          </button>
                        </>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={sharingBusyId === att.id}
                          onClick={() =>
                            void handleToggleCertificateShare(att.id, true)
                          }
                          className="h-7 text-[11px]"
                        >
                          Share on LinkedIn
                        </Button>
                      )}
                    </>
                  )}
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {att.createdAt.slice(0, 10)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
