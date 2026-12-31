"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Compass,
  ExternalLink,
  Languages,
  Loader2,
  Sparkles,
  Terminal,
} from "lucide-react";
import type { CefrLevel, DevRole } from "@/types/database";
import {
  CEFR_LEVELS,
  CEFR_LEVEL_META,
  DEV_ROLE_OPTIONS,
} from "@/lib/validations/domain";
import {
  PLACEMENT_OPEN_PROMPTS,
  type ClientPlacementObjectiveItem,
} from "@/lib/onboarding/placement-types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { AiWaitStatus } from "@/components/ui/ai-wait-status";
import { SecretSafetyNotice } from "@/components/security/secret-safety-notice";

interface PlacementResultPayload {
  assessmentId: string;
  assignedLevel: CefrLevel;
  overallScore: number;
  objectiveScore: number;
  objectiveCorrectCount: number;
  writingScore: number;
  grammarAccuracyScore: number;
  technicalClarityScore: number;
  rationaleEn: string;
  rationaleEs: string;
  strengths: string[];
  priorityFocusAreas: string[];
  seededErrorsCount: number;
  spanishSupportEnabled: boolean;
  evaluationMode: "ai_smart" | "heuristic_fallback";
  fallbackNotice: string | null;
  secretsRedacted: boolean;
}

interface OnboardingHubProps {
  initialDevRole: DevRole;
  existingLevel: CefrLevel | null;
  isRecalibration: boolean;
  displayName: string;
  objectiveItems: readonly ClientPlacementObjectiveItem[];
}

function parseOptionalScore(raw: string): number | null | "invalid" {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  if (!Number.isInteger(num) || num < 0 || num > 100) {
    return "invalid";
  }
  return num;
}

export function OnboardingHub({
  initialDevRole,
  existingLevel,
  isRecalibration,
  displayName,
  objectiveItems,
}: OnboardingHubProps) {
  const router = useRouter();

  // Shared configuration state
  const [devRole, setDevRole] = React.useState<DevRole>(initialDevRole);
  const [showSpanishUi, setShowSpanishUi] = React.useState<boolean>(
    existingLevel === null || existingLevel === "A1" || existingLevel === "A2"
  );
  const [activeTab, setActiveTab] = React.useState<string>(
    "internal_placement"
  );

  // EF SET form state
  const [efLevel, setEfLevel] = React.useState<CefrLevel>(
    existingLevel ?? "B1"
  );
  const [efReading, setEfReading] = React.useState("");
  const [efListening, setEfListening] = React.useState("");
  const [efSpeaking, setEfSpeaking] = React.useState("");
  const [efWriting, setEfWriting] = React.useState("");
  const [efCertificateUrl, setEfCertificateUrl] = React.useState("");
  const [efSubmitting, setEfSubmitting] = React.useState(false);
  const [efError, setEfError] = React.useState<string | null>(null);

  // Internal adaptive placement test state (10 objective + 2 open = 12 steps)
  const totalSteps = objectiveItems.length + PLACEMENT_OPEN_PROMPTS.length;
  const [currentStep, setCurrentStep] = React.useState<number>(0);
  const [objectiveSelections, setObjectiveSelections] = React.useState<
    Record<string, number>
  >({});
  const [openTexts, setOpenTexts] = React.useState<Record<string, string>>({
    [PLACEMENT_OPEN_PROMPTS[0].id]: "",
    [PLACEMENT_OPEN_PROMPTS[1].id]: "",
  });
  const [placementSubmitting, setPlacementSubmitting] = React.useState(false);
  const [placementError, setPlacementError] = React.useState<string | null>(
    null
  );
  const [placementResult, setPlacementResult] =
    React.useState<PlacementResultPayload | null>(null);

  async function handleEfSetSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setEfError(null);

    const reading = parseOptionalScore(efReading);
    const listening = parseOptionalScore(efListening);
    const speaking = parseOptionalScore(efSpeaking);
    const writing = parseOptionalScore(efWriting);

    if (
      reading === "invalid" ||
      listening === "invalid" ||
      speaking === "invalid" ||
      writing === "invalid"
    ) {
      setEfError("Optional EF SET sub-scores must be integers between 0 and 100.");
      return;
    }

    setEfSubmitting(true);
    try {
      const response = await fetch("/api/onboarding/ef-set", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          devRole,
          assignedLevel: efLevel,
          readingScore: reading,
          listeningScore: listening,
          speakingScore: speaking,
          writingScore: writing,
          certificateUrl: efCertificateUrl.trim() || null,
        }),
      });

      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        setEfError(payload.error ?? "Could not save EF SET calibration.");
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setEfError(
        err instanceof Error ? err.message : "Network error saving EF SET result."
      );
    } finally {
      setEfSubmitting(false);
    }
  }

  async function handlePlacementSubmit() {
    setPlacementError(null);

    const missingObjective = objectiveItems.find(
      (item) => objectiveSelections[item.id] === undefined
    );
    if (missingObjective) {
      setPlacementError("Please answer all 10 progressive items first.");
      return;
    }

    for (const prompt of PLACEMENT_OPEN_PROMPTS) {
      const text = (openTexts[prompt.id] ?? "").trim();
      if (text.length < 10) {
        setPlacementError(
          showSpanishUi
            ? "Escribí al menos una oración corta (10+ caracteres) en ambas respuestas abiertas."
            : "Please write at least 10 characters for both short open responses."
        );
        return;
      }
      if (text.length > 900) {
        setPlacementError("Open responses must be 900 characters or fewer.");
        return;
      }
    }

    setPlacementSubmitting(true);
    try {
      const response = await fetch("/api/onboarding/placement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          devRole,
          objectiveAnswers: objectiveItems.map((item) => ({
            itemId: item.id,
            selectedOptionIndex: objectiveSelections[item.id] ?? 0,
          })),
          openResponses: PLACEMENT_OPEN_PROMPTS.map((prompt) => ({
            promptId: prompt.id,
            responseText: (openTexts[prompt.id] ?? "").trim(),
          })),
        }),
      });

      const payload = (await response.json()) as
        | PlacementResultPayload
        | { error?: string };

      if (!response.ok || !("assignedLevel" in payload)) {
        const message =
          "error" in payload && payload.error
            ? payload.error
            : "Could not complete placement evaluation.";
        setPlacementError(message);
        return;
      }

      setPlacementResult(payload);
    } catch (err) {
      setPlacementError(
        err instanceof Error
          ? err.message
          : "Network error while evaluating placement test. Your answers are still intact."
      );
    } finally {
      setPlacementSubmitting(false);
    }
  }

  const currentObjectiveItem =
    currentStep < objectiveItems.length
      ? objectiveItems[currentStep]
      : undefined;

  const currentOpenPrompt =
    currentStep >= objectiveItems.length
      ? PLACEMENT_OPEN_PROMPTS[currentStep - objectiveItems.length]
      : undefined;

  const progressPercentage = Math.round(((currentStep + 1) / totalSteps) * 100);

  const canAdvanceCurrentStep = React.useMemo(() => {
    if (currentObjectiveItem) {
      return objectiveSelections[currentObjectiveItem.id] !== undefined;
    }
    if (currentOpenPrompt) {
      const len = (openTexts[currentOpenPrompt.id] ?? "").trim().length;
      return len >= 10 && len <= 900;
    }
    return false;
  }, [
    currentObjectiveItem,
    currentOpenPrompt,
    objectiveSelections,
    openTexts,
  ]);

  return (
    <div className="min-h-screen bg-background bg-grid-subtle pb-20">
      <header className="border-b border-border/60 bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-primary/30 bg-primary/15 text-primary">
              <Terminal className="h-4 w-4" />
            </div>
            <span className="text-sm font-semibold tracking-tight">
              DevSpeak
            </span>
            {existingLevel && (
              <Badge variant="indigo">Current: {existingLevel}</Badge>
            )}
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Languages className="h-3.5 w-3.5 text-muted-foreground" />
              <Label
                htmlFor="es-helper-toggle"
                className="cursor-pointer text-[11px] normal-case tracking-normal text-muted-foreground"
              >
                Español de apoyo
              </Label>
              <Switch
                id="es-helper-toggle"
                checked={showSpanishUi}
                onCheckedChange={setShowSpanishUi}
              />
            </div>

            {isRecalibration && (
              <Button asChild variant="ghost" size="sm">
                <Link href="/dashboard">
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Workspace
                </Link>
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 pt-10 sm:px-6">
        <div className="mb-8">
          <Badge variant="outline" className="mb-2.5">
            {isRecalibration ? "CEFR Progress Re-Calibration" : "Step 1 of 1 • Initial Calibration"}
          </Badge>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            {isRecalibration
              ? `Measure your updated CEFR level, ${displayName}`
              : `Welcome, ${displayName}. Let's calibrate your engineering English.`}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {showSpanishUi
              ? "Elegí tu especialidad técnica para adaptar los ejemplos y seleccioná una de las dos vías de nivelación CEFR (A1 a C2)."
              : "Select your primary engineering track to tailor code scenarios, then complete either official EF SET import or our 12-item technical placement assessment."}
          </p>
        </div>

        {/* Technical Profile Selector */}
        <Card className="mb-6 border-border/80 bg-card/85">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">
              1. Developer Profile Track
            </CardTitle>
            <CardDescription className="text-xs">
              {showSpanishUi
                ? "Calibra snippets de PRs, standups, tickets e incidentes (configurable luego en tu perfil)."
                : "Calibrates PR diffs, standup blockers, tickets, and mock interview scenarios (editable anytime)."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-2.5 sm:grid-cols-3">
              {DEV_ROLE_OPTIONS.map((option) => {
                const selected = devRole === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setDevRole(option.value)}
                    className={`rounded-lg border p-3 text-left transition-all ${
                      selected
                        ? "border-primary bg-primary/10 ring-1 ring-primary/40"
                        : "border-border/70 bg-background/50 hover:border-border hover:bg-accent/40"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-foreground">
                        {option.label}
                      </span>
                      {selected && (
                        <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
                      )}
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-muted-foreground">
                      {option.stackPreview}
                    </p>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Result Card after Internal Placement Test */}
        {placementResult ? (
          <Card className="border-primary/40 bg-card/95">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-primary" />
                  <CardTitle className="text-xl">
                    CEFR Calibration Complete
                  </CardTitle>
                </div>
                <Badge variant="indigo" className="px-3 py-1 text-sm">
                  Assigned Level: {placementResult.assignedLevel}
                </Badge>
              </div>
              <CardDescription>
                {CEFR_LEVEL_META[placementResult.assignedLevel].title} •{" "}
                {CEFR_LEVEL_META[placementResult.assignedLevel].bandTitle}
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-5">
              {placementResult.fallbackNotice && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                  {placementResult.fallbackNotice}
                </div>
              )}

              {placementResult.secretsRedacted && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                  Security filter notice: A credential-like pattern in your text
                  was automatically redacted before external evaluation.
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-lg border border-border bg-background/60 p-3">
                  <span className="text-[11px] text-muted-foreground">
                    Overall Index
                  </span>
                  <p className="mt-1 font-mono text-lg font-semibold">
                    {placementResult.overallScore}/100
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-background/60 p-3">
                  <span className="text-[11px] text-muted-foreground">
                    Objective ({placementResult.objectiveCorrectCount}/10)
                  </span>
                  <p className="mt-1 font-mono text-lg font-semibold">
                    {placementResult.objectiveScore}%
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-background/60 p-3">
                  <span className="text-[11px] text-muted-foreground">
                    Technical Writing
                  </span>
                  <p className="mt-1 font-mono text-lg font-semibold">
                    {placementResult.writingScore}/100
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-background/60 p-3">
                  <span className="text-[11px] text-muted-foreground">
                    Error Vault Seeded
                  </span>
                  <p className="mt-1 font-mono text-lg font-semibold text-primary">
                    {placementResult.seededErrorsCount} items
                  </p>
                </div>
              </div>

              <div className="rounded-lg border border-border/80 bg-background/50 p-4 text-xs leading-relaxed">
                <p className="font-medium text-foreground">
                  Assessment Summary
                </p>
                <p className="mt-1 text-muted-foreground">
                  {showSpanishUi
                    ? placementResult.rationaleEs
                    : placementResult.rationaleEn}
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-border/70 bg-background/40 p-3.5">
                  <p className="text-xs font-semibold text-emerald-300">
                    Observed Strengths
                  </p>
                  <ul className="mt-2 space-y-1.5 text-xs text-muted-foreground">
                    {placementResult.strengths.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="text-emerald-400">•</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-lg border border-border/70 bg-background/40 p-3.5">
                  <p className="text-xs font-semibold text-primary">
                    Priority Training Targets
                  </p>
                  <ul className="mt-2 space-y-1.5 text-xs text-muted-foreground">
                    {placementResult.priorityFocusAreas.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="text-primary">•</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </CardContent>

            <CardFooter className="flex justify-end gap-3 border-t border-border/60 pt-4">
              <Button
                onClick={() => {
                  router.push("/dashboard");
                  router.refresh();
                }}
              >
                Enter Training Workspace
                <ArrowRight className="h-4 w-4" />
              </Button>
            </CardFooter>
          </Card>
        ) : (
          /* Dual Leveling Paths */
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="internal_placement" className="gap-2 text-xs sm:text-sm">
                <Compass className="h-4 w-4" />
                Internal Technical Test (12 items)
              </TabsTrigger>
              <TabsTrigger value="ef_set" className="gap-2 text-xs sm:text-sm">
                <Award className="h-4 w-4" />
                Official EF SET Score
              </TabsTrigger>
            </TabsList>

            {/* PATH 2: Internal Technical Adaptive Placement Test */}
            <TabsContent value="internal_placement">
              <Card className="border-border/80 bg-card/90">
                <CardHeader className="space-y-3">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>
                      Item {currentStep + 1} of {totalSteps}
                    </span>
                    <span className="font-mono">{progressPercentage}%</span>
                  </div>
                  <Progress value={progressPercentage} />
                </CardHeader>

                <CardContent className="space-y-5">
                  {placementError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                      <span>{placementError}</span>
                    </div>
                  )}

                  {currentObjectiveItem && (
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="indigo">
                          {currentObjectiveItem.contextTag}
                        </Badge>
                        <Badge variant="outline">
                          {currentObjectiveItem.categoryLabel}
                        </Badge>
                      </div>

                      <p className="text-sm font-medium leading-relaxed text-foreground sm:text-base">
                        {currentObjectiveItem.prompt}
                      </p>

                      {showSpanishUi && currentObjectiveItem.helperEs && (
                        <p className="rounded-md border border-border/60 bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
                          ES: {currentObjectiveItem.helperEs}
                        </p>
                      )}

                      <div className="space-y-2.5 pt-1">
                        {currentObjectiveItem.options.map((optText, optIdx) => {
                          const isSelected =
                            objectiveSelections[currentObjectiveItem.id] ===
                            optIdx;
                          return (
                            <button
                              key={optIdx}
                              type="button"
                              onClick={() =>
                                setObjectiveSelections((prev) => ({
                                  ...prev,
                                  [currentObjectiveItem.id]: optIdx,
                                }))
                              }
                              className={`flex w-full items-start gap-3 rounded-lg border p-3.5 text-left text-xs transition-all sm:text-sm ${
                                isSelected
                                  ? "border-primary bg-primary/10 text-foreground ring-1 ring-primary/40"
                                  : "border-border/80 bg-background/50 text-muted-foreground hover:border-border hover:bg-accent/50 hover:text-foreground"
                              }`}
                            >
                              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded border border-border font-mono text-[11px]">
                                {String.fromCharCode(65 + optIdx)}
                              </span>
                              <span className="leading-relaxed">{optText}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {currentOpenPrompt && (
                    <div className="space-y-3.5">
                      <div className="flex items-center gap-2">
                        <Badge variant="amber">Written Production</Badge>
                        <span className="text-xs font-medium text-muted-foreground">
                          {currentOpenPrompt.title}
                        </span>
                      </div>

                      <p className="text-sm font-medium leading-relaxed text-foreground">
                        {currentOpenPrompt.scenario}
                      </p>

                      {showSpanishUi && (
                        <p className="rounded-md border border-border/60 bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
                          ES: {currentOpenPrompt.helperEs}
                        </p>
                      )}

                      <Textarea
                        rows={5}
                        maxLength={900}
                        placeholder={currentOpenPrompt.placeholder}
                        value={openTexts[currentOpenPrompt.id] ?? ""}
                        onChange={(e) =>
                          setOpenTexts((prev) => ({
                            ...prev,
                            [currentOpenPrompt.id]: e.target.value,
                          }))
                        }
                      />

                      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                        <SecretSafetyNotice showSpanish={showSpanishUi} />
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {(openTexts[currentOpenPrompt.id] ?? "").trim().length}
                          /900 chars
                        </span>
                      </div>
                    </div>
                  )}
                </CardContent>

                <CardFooter className="flex items-center justify-between border-t border-border/60 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={currentStep === 0 || placementSubmitting}
                    onClick={() =>
                      setCurrentStep((prev) => Math.max(0, prev - 1))
                    }
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Previous
                  </Button>

                  {currentStep < totalSteps - 1 ? (
                    <Button
                      type="button"
                      size="sm"
                      disabled={!canAdvanceCurrentStep}
                      onClick={() =>
                        setCurrentStep((prev) =>
                          Math.min(totalSteps - 1, prev + 1)
                        )
                      }
                    >
                      Next Item
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      disabled={!canAdvanceCurrentStep || placementSubmitting}
                      onClick={handlePlacementSubmit}
                    >
                      {placementSubmitting ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Evaluating CEFR Profile...
                        </>
                      ) : (
                        <>
                          Complete Calibration
                          <Sparkles className="h-3.5 w-3.5" />
                        </>
                      )}
                    </Button>
                  )}
                </CardFooter>
                <div className="px-6 pb-4">
                  <AiWaitStatus
                    active={placementSubmitting}
                    label="Evaluating your CEFR placement."
                  />
                </div>
              </Card>
            </TabsContent>

            {/* PATH 1: Official External EF SET Import */}
            <TabsContent value="ef_set">
              <Card className="border-border/80 bg-card/90">
                <CardHeader>
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div>
                      <CardTitle className="text-base">
                        Official EF SET Assessment Import
                      </CardTitle>
                      <CardDescription className="mt-1 text-xs">
                        {showSpanishUi
                          ? "EF SET es el examen estandarizado gratuito más utilizado para certificar nivel CEFR en LinkedIn. Podés realizarlo afuera e ingresar tu resultado aquí."
                          : "EF SET is the industry-standard free CEFR certification exam. Take the 15-min or 50-min test externally, then enter your level and optional skill sub-scores."}
                      </CardDescription>
                    </div>
                    <Button asChild variant="outline" size="sm" className="shrink-0">
                      <a
                        href="https://www.efset.org/"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Take Free EF SET
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </Button>
                  </div>
                </CardHeader>

                <form onSubmit={handleEfSetSubmit}>
                  <CardContent className="space-y-5">
                    {efError && (
                      <div
                        role="alert"
                        className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200"
                      >
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                        <span>{efError}</span>
                      </div>
                    )}

                    <div className="space-y-2">
                      <Label>Global CEFR Level (Required)</Label>
                      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                        {CEFR_LEVELS.map((lvl) => {
                          const selected = efLevel === lvl;
                          return (
                            <button
                              key={lvl}
                              type="button"
                              onClick={() => setEfLevel(lvl)}
                              className={`rounded-lg border py-2.5 text-center font-mono text-sm font-semibold transition-all ${
                                selected
                                  ? "border-primary bg-primary/15 text-primary ring-1 ring-primary/40"
                                  : "border-border bg-background/60 text-muted-foreground hover:border-border hover:text-foreground"
                              }`}
                            >
                              {lvl}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Pedagogical preview for chosen EF SET level */}
                    <div className="rounded-lg border border-border/80 bg-background/50 p-3.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-foreground">
                          {CEFR_LEVEL_META[efLevel].title}
                        </span>
                        <Badge variant="secondary">
                          {CEFR_LEVEL_META[efLevel].bandTitle}
                        </Badge>
                      </div>
                      <p className="mt-1.5 leading-relaxed text-muted-foreground">
                        {showSpanishUi
                          ? CEFR_LEVEL_META[efLevel].summaryEs
                          : CEFR_LEVEL_META[efLevel].summaryEn}
                      </p>
                    </div>

                    <div className="space-y-2">
                      <Label>Optional Skill Sub-Scores (0 – 100)</Label>
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        <div className="space-y-1">
                          <span className="text-xs text-muted-foreground">
                            Reading
                          </span>
                          <Input
                            type="number"
                            min={0}
                            max={100}
                            placeholder="e.g. 64"
                            value={efReading}
                            onChange={(e) => setEfReading(e.target.value)}
                          />
                        </div>
                        <div className="space-y-1">
                          <span className="text-xs text-muted-foreground">
                            Listening
                          </span>
                          <Input
                            type="number"
                            min={0}
                            max={100}
                            placeholder="e.g. 58"
                            value={efListening}
                            onChange={(e) => setEfListening(e.target.value)}
                          />
                        </div>
                        <div className="space-y-1">
                          <span className="text-xs text-muted-foreground">
                            Speaking
                          </span>
                          <Input
                            type="number"
                            min={0}
                            max={100}
                            placeholder="Optional"
                            value={efSpeaking}
                            onChange={(e) => setEfSpeaking(e.target.value)}
                          />
                        </div>
                        <div className="space-y-1">
                          <span className="text-xs text-muted-foreground">
                            Writing
                          </span>
                          <Input
                            type="number"
                            min={0}
                            max={100}
                            placeholder="Optional"
                            value={efWriting}
                            onChange={(e) => setEfWriting(e.target.value)}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="efCertUrl">
                        EF SET Certificate URL (Optional)
                      </Label>
                      <Input
                        id="efCertUrl"
                        type="url"
                        placeholder="https://cert.efset.org/..."
                        value={efCertificateUrl}
                        onChange={(e) => setEfCertificateUrl(e.target.value)}
                      />
                    </div>
                  </CardContent>

                  <CardFooter className="justify-end border-t border-border/60 pt-4">
                    <Button type="submit" disabled={efSubmitting}>
                      {efSubmitting && (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      )}
                      Save EF SET Profile &amp; Continue
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </CardFooter>
                </form>
              </Card>
            </TabsContent>
          </Tabs>
        )}
      </main>
    </div>
  );
}
