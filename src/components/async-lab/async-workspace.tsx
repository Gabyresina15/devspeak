"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  BrainCircuit,
  Check,
  Copy,
  FileCode2,
  HelpCircle,
  Loader2,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import type { CefrLevel } from "@/types/database";
import type { LlmAsyncWritingFeedback } from "@/lib/validations/ai";
import type { PersistedVaultErrorSummary } from "@/lib/srs/vault-service";
import type { AsyncWritingTemplate } from "@/lib/async-lab/templates";
import type { EngagementRewardSummary } from "@/lib/engagement/service";
import { ERROR_CATEGORY_LABELS } from "@/lib/validations/domain";
import { ProgressiveHintLadder } from "@/components/pedagogy/progressive-hint-ladder";
import { ActiveSelfRepairCard } from "@/components/pedagogy/active-self-repair-card";
import { WorkChunksPanel } from "@/components/pedagogy/work-chunks-panel";
import { RewardToast } from "@/components/pedagogy/reward-toast";
import { Button } from "@/components/ui/button";
import { AiWaitStatus } from "@/components/ui/ai-wait-status";
import { publishEngagementNav } from "@/lib/engagement/xp-events";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { SecretSafetyNotice } from "@/components/security/secret-safety-notice";

interface AsyncWorkspaceProps {
  templates: AsyncWritingTemplate[];
  cefrLevel: CefrLevel;
  spanishSupport: boolean;
  ttsSpeed: number;
}

export function AsyncWorkspace({
  templates,
  cefrLevel,
  spanishSupport,
  ttsSpeed,
}: AsyncWorkspaceProps) {
  const router = useRouter();
  const isFoundationBand = cefrLevel === "A1" || cefrLevel === "A2";
  const isRemoteReadyBand = cefrLevel === "B1" || cefrLevel === "B2";
  const showProgressiveHintsByDefault =
    isFoundationBand || cefrLevel === "B1" || spanishSupport;

  const [selectedId, setSelectedId] = React.useState<string>(
    templates[0]?.id ?? ""
  );
  const [pickerOpen, setPickerOpen] = React.useState(false);
  const [draftsByTemplate, setDraftsByTemplate] = React.useState<
    Record<string, string>
  >({});
  const [unlockedHintTier, setUnlockedHintTier] = React.useState<0 | 1 | 2 | 3>(
    0
  );
  const [requestHint, setRequestHint] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [fallbackNotice, setFallbackNotice] = React.useState<string | null>(
    null
  );
  const [feedback, setFeedback] =
    React.useState<LlmAsyncWritingFeedback | null>(null);
  const [savedErrors, setSavedErrors] = React.useState<
    PersistedVaultErrorSummary[]
  >([]);
  const [latestReward, setLatestReward] =
    React.useState<EngagementRewardSummary | null>(null);
  const [copiedTier, setCopiedTier] = React.useState<"a" | "b" | null>(null);
  const [repairMasked, setRepairMasked] = React.useState(false);

  const activeTemplate = React.useMemo(
    () => templates.find((t) => t.id === selectedId) ?? templates[0],
    [templates, selectedId]
  );

  const currentDraft = activeTemplate
    ? draftsByTemplate[activeTemplate.id] ?? ""
    : "";

  function updateDraft(nextValue: string) {
    if (!activeTemplate) return;
    setDraftsByTemplate((prev) => ({
      ...prev,
      [activeTemplate.id]: nextValue,
    }));
  }

  async function handleCopyText(text: string, tier: "a" | "b") {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTier(tier);
      setTimeout(() => setCopiedTier(null), 1800);
    } catch {
      // Ignore clipboard failures in restricted environments
    }
  }

  async function handleEvaluate(event: React.FormEvent) {
    event.preventDefault();
    if (!activeTemplate) return;

    setErrorMsg(null);
    setFallbackNotice(null);
    setSubmitting(true);

    try {
      const response = await fetch("/api/async-lab/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          templateId: activeTemplate.id,
          module: activeTemplate.module,
          draftText: currentDraft.trim(),
          explicitHintRequested: requestHint,
          highestHintTierUsed: unlockedHintTier,
        }),
      });

      const payload = (await response.json()) as {
        feedback?: LlmAsyncWritingFeedback;
        savedErrors?: PersistedVaultErrorSummary[];
        reward?: EngagementRewardSummary;
        fallbackNotice?: string | null;
        error?: string;
      };

      if (!response.ok || !payload.feedback) {
        setErrorMsg(
          payload.error ??
            "Evaluation failed. Your draft remains intact in the editor."
        );
        return;
      }

      setFeedback(payload.feedback);
      setRepairMasked(false);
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
          : "Network error evaluating draft. Your text was not lost."
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (!activeTemplate) {
    return null;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Slim Focus Header with Collapsible Format Switcher */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border/45 pb-4">
        <div className="min-w-0">
          <span className="font-mono text-[11px] uppercase tracking-wider text-primary">
            {activeTemplate.channelBadge}
          </span>
          <h1 className="mt-0.5 truncate text-lg font-semibold tracking-tight sm:text-xl">
            {activeTemplate.title}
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
          {templates.map((tpl) => {
            const selected = tpl.id === activeTemplate.id;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => {
                  setSelectedId(tpl.id);
                  setPickerOpen(false);
                  setFeedback(null);
                  setErrorMsg(null);
                  setUnlockedHintTier(0);
                }}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                  selected
                    ? "bg-white/[0.07] font-medium text-foreground"
                    : "text-muted-foreground hover:bg-white/[0.03] hover:text-foreground"
                }`}
              >
                <span>{tpl.title}</span>
                <span className="font-mono text-[10px] text-muted-foreground">
                  {tpl.channelBadge}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <RewardToast reward={latestReward} />

      {/* Open Scenario Prompt */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="max-w-2xl text-xs leading-relaxed text-muted-foreground sm:text-sm">
          {spanishSupport
            ? activeTemplate.scenarioEs
            : activeTemplate.scenarioEn}
        </p>

        {(isFoundationBand || spanishSupport) && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs text-primary"
            onClick={() => updateDraft(activeTemplate.starterOutlineA1A2)}
          >
            <FileCode2 className="h-3.5 w-3.5" />
            Insert Starter
          </Button>
        )}
      </div>

      {/* Progressive Hints */}
      {(showProgressiveHintsByDefault || requestHint) && (
        <ProgressiveHintLadder
          hints={{
            ...activeTemplate.progressiveHints,
            hintNoteEs:
              isFoundationBand || spanishSupport || requestHint
                ? activeTemplate.progressiveHints.hintNoteEs
                : null,
          }}
          cefrLevel={cefrLevel}
          unlockedTier={unlockedHintTier}
          onUnlockTier={(tier) =>
            setUnlockedHintTier((prev) => (tier > prev ? tier : prev))
          }
          onInsertText={(snippet) =>
            updateDraft(
              currentDraft ? `${currentDraft}\n${snippet}` : snippet
            )
          }
        />
      )}

      {errorMsg && (
        <p className="flex items-center gap-1.5 text-xs text-red-300">
          <AlertCircle className="h-3.5 w-3.5 shrink-0 text-red-400" />
          <span>{errorMsg}</span>
        </p>
      )}

      {/* Clean Single-Surface Writing Canvas */}
      <div className="space-y-2">
        <form
          onSubmit={handleEvaluate}
          className="space-y-3 rounded-xl border border-border/75 bg-card/45 p-4 focus-within:border-primary/50"
        >
          <Textarea
            rows={9}
            maxLength={4000}
            placeholder={activeTemplate.placeholder}
            value={currentDraft}
            onChange={(e) => updateDraft(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                e.preventDefault();
                if (currentDraft.trim().length >= 20 && !submitting) {
                  void handleEvaluate(e);
                }
              }
            }}
            className="border-0 bg-transparent px-0 py-0 font-mono text-xs leading-relaxed shadow-none focus-visible:ring-0 sm:text-sm"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/40 pt-3">
            <div>
              {isRemoteReadyBand && !spanishSupport && (
                <button
                  type="button"
                  onClick={() => setRequestHint((prev) => !prev)}
                  className={`inline-flex items-center gap-1 text-[11px] transition-colors ${
                    requestHint
                      ? "font-medium text-primary"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <HelpCircle className="h-3 w-3" />
                  {requestHint
                    ? "Hints & Spanish rationale active"
                    : "Show progressive hints"}
                </button>
              )}
            </div>

            <div className="flex items-center gap-3">
              <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                {currentDraft.trim().length}/4000 • Ctrl+Enter
              </span>
              <Button
                type="submit"
                size="sm"
                disabled={currentDraft.trim().length < 20 || submitting}
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    Analyze Draft
                  </>
                )}
              </Button>
            </div>
            <AiWaitStatus
              active={submitting}
              label="Analyzing your draft."
            />
          </div>
        </form>

        {/* Discreet 1-line privacy note below textarea */}
        {activeTemplate.requiresSecretReminder && (
          <SecretSafetyNotice showSpanish={spanishSupport} />
        )}
      </div>

      {/* De-boxed 3-Tier Feedback Output */}
      {feedback && (
        <section className="space-y-6 border-t border-border/45 pt-6">
          {fallbackNotice && (
            <p className="text-xs text-amber-200/90">{fallbackNotice}</p>
          )}

          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold">
                3-Layer Engineering Feedback
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {feedback.toneAndImpactSummary}
              </p>
            </div>

            <div className="flex flex-wrap gap-3 font-mono text-xs tabular-nums text-muted-foreground">
              <span>
                Clarity <strong className="text-primary">{feedback.clarityScore}</strong>
              </span>
              <span>
                Grammar <strong className="text-foreground">{feedback.grammarScore}</strong>
              </span>
              <span>
                Natural <strong className="text-emerald-300">{feedback.naturalnessScore}</strong>
              </span>
              <span>
                Vocab <strong className="text-foreground">{feedback.vocabularyScore}</strong>
              </span>
            </div>
          </div>

          <Tabs defaultValue="tier_b">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="tier_a" className="text-xs">
                (a) Minimal Fix
              </TabsTrigger>
              <TabsTrigger value="tier_b" className="text-xs">
                (b) Senior Rewrite
              </TabsTrigger>
              <TabsTrigger value="tier_c" className="text-xs">
                (c) Key Changes ({feedback.keyChangesExplanation.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="tier_a" className="mt-4 space-y-2">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Grammatical &amp; mechanical fix preserving your voice:</span>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() =>
                    void handleCopyText(feedback.minimalGrammarCorrection, "a")
                  }
                >
                  {copiedTier === "a" ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  Copy
                </Button>
              </div>
              <pre
                className={`whitespace-pre-wrap rounded-xl border border-border/60 bg-zinc-950/60 p-4 font-mono text-xs leading-relaxed text-foreground transition-all sm:text-sm ${
                  repairMasked ? "select-none blur-md" : ""
                }`}
              >
                {feedback.minimalGrammarCorrection}
              </pre>
            </TabsContent>

            <TabsContent value="tier_b" className="mt-4 space-y-2">
              <div className="flex items-center justify-between text-xs text-emerald-300">
                <span>Idiomatic rewrite for global distributed teams:</span>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() =>
                    void handleCopyText(feedback.seniorGlobalRewrite, "b")
                  }
                >
                  {copiedTier === "b" ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  Copy
                </Button>
              </div>
              <pre
                className={`whitespace-pre-wrap rounded-xl border border-emerald-500/25 bg-emerald-500/[0.04] p-4 font-mono text-xs leading-relaxed text-emerald-100 transition-all sm:text-sm ${
                  repairMasked ? "select-none blur-md" : ""
                }`}
              >
                {feedback.seniorGlobalRewrite}
              </pre>
            </TabsContent>

            <TabsContent value="tier_c" className="mt-4 divide-y divide-border/40">
              {feedback.keyChangesExplanation.map((change, idx) => (
                <div key={idx} className="space-y-1.5 py-3.5 text-xs first:pt-0">
                  <p className="font-semibold text-foreground">
                    {idx + 1}. {change.changeTitle}
                  </p>
                  <p className="text-red-300/80 line-through">
                    {change.originalSegment}
                  </p>
                  <p className="font-medium text-emerald-300">
                    {change.upgradedSegment}
                  </p>
                  <p className="leading-relaxed text-muted-foreground">
                    {change.rationale}
                  </p>
                </div>
              ))}
            </TabsContent>
          </Tabs>

          <ActiveSelfRepairCard
            key={feedback.seniorGlobalRewrite}
            targetRewrite={feedback.seniorGlobalRewrite}
            originalDraft={currentDraft}
            spanishSupport={spanishSupport}
            onMaskChange={setRepairMasked}
          />

          <WorkChunksPanel
            chunks={feedback.workChunks}
            sourceModule={activeTemplate.module}
            usageContext={activeTemplate.channelBadge}
            ttsSpeed={ttsSpeed}
            onReward={(r) => setLatestReward(r)}
          />

          {savedErrors.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/40 pt-4 text-xs">
              <span className="text-muted-foreground">
                Synced to Error Vault:{" "}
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
                Open SRS Queue →
              </Link>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
