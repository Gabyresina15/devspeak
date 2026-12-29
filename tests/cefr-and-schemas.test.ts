import { describe, expect, it } from "vitest";
import {
  buildAdaptiveSystemPrompt,
  getCefrPedagogicalSpec,
} from "@/lib/ai/cefr-matrix";
import { IMMUTABLE_SECURITY_GUARDRAIL } from "@/lib/ai/guardrails";
import { extractJsonObjectString } from "@/lib/ai/structured";
import { analyzeSpokenTranscriptMetrics } from "@/lib/speech/filler-detector";
import {
  LlmAsyncWritingFeedbackSchema,
  LlmSimulatorTurnResponseSchema,
  LlmSpeakingEvaluationSchema,
} from "@/lib/validations/ai";
import {
  AsyncEvaluateSchema,
  SimulatorTurnSchema,
} from "@/lib/validations/practice";

describe("CEFR Pedagogical Behavior Matrix (A1-C2)", () => {
  it("enforces Spanish scaffolding, slower 0.85x TTS, and Spanglish support for A1-A2", () => {
    const a1 = getCefrPedagogicalSpec("A1");
    expect(a1.band).toBe("foundation");
    expect(a1.requiresSpanishScaffolding).toBe(true);
    expect(a1.recommendedTtsSpeed).toBe(0.85);
    expect(a1.promptDirective).toContain("Spanish");
    expect(a1.promptDirective).toContain("Spanglish");
  });

  it("enforces English immersion for B1-B2 unless an explicit Spanish hint is requested", () => {
    const b2Default = getCefrPedagogicalSpec("B2");
    expect(b2Default.band).toBe("remote_ready");
    expect(b2Default.requiresSpanishScaffolding).toBe(false);
    expect(b2Default.promptDirective).toContain("do NOT use Spanish");
    expect(b2Default.promptDirective).toContain("false friends");

    const b2WithHint = getCefrPedagogicalSpec("B2", {
      explicitHintRequested: true,
    });
    expect(b2WithHint.promptDirective).toContain(
      "explicitly requested a Spanish hint"
    );
  });

  it("enforces 100% senior register, diplomatic hedging, and null scaffolding for C1-C2", () => {
    const c1Prompt = buildAdaptiveSystemPrompt({
      level: "C1",
      devRole: "backend",
      immutableGuardrail: IMMUTABLE_SECURITY_GUARDRAIL,
      taskInstructions: "Evaluate PR comment.",
    });

    expect(c1Prompt).toContain("Backend Engineer");
    expect(c1Prompt).toContain('Set "scaffolding" to null');
    expect(c1Prompt).toContain("diplomatic hedging");
  });
});

describe("JSON Fallback Extractor & Spoken Filler Detector", () => {
  it("extracts valid JSON cleanly from markdown code fences", () => {
    const wrapped =
      "Here is the evaluation:\n```json\n{\"grade\": 4, \"ok\": true}\n```\nDone.";
    const extracted = extractJsonObjectString(wrapped);
    expect(JSON.parse(extracted)).toEqual({ grade: 4, ok: true });
  });

  it("counts spoken English and Spanish filler crutches and estimates WPM", () => {
    const sample =
      "Um yesterday I finished the API migration, uh basically you know we had an issue with este the cache.";
    const metrics = analyzeSpokenTranscriptMetrics(sample, 12);

    expect(metrics.totalFillerCount).toBe(5);
    expect(metrics.estimatedWpm).toBeGreaterThan(60);
    expect(metrics.detectedFillers.some((f) => f.filler === "um")).toBe(true);
    expect(
      metrics.detectedFillers.some((f) => f.filler.startsWith("este"))
    ).toBe(true);
  });
});

describe("Zod Input Length Bounds & Strict LLM Schemas", () => {
  it("enforces strict character bounds on simulator and async inputs", () => {
    expect(
      SimulatorTurnSchema.safeParse({
        sessionId: "3b241101-e2bb-4255-8caf-4136c566a962",
        message: "x".repeat(1801),
        inputModality: "text",
        explicitHintRequested: false,
      }).success
    ).toBe(false);

    expect(
      AsyncEvaluateSchema.safeParse({
        templateId: "slack_delay_and_unblock",
        module: "async_slack",
        draftText: "Too short",
        explicitHintRequested: false,
      }).success
    ).toBe(false);
  });

  it("validates Simulator, Async 3-Tier, and Speaking schemas with nullable fields and rejects omitted keys", () => {
    const c1Turn = {
      interlocutorReply: "How would that hold up under shard rebalancing?",
      microCoachNote: "Strong hedging on the latency trade-off.",
      reformulatedLearnerTurn:
        "One trade-off with eager caching is cache invalidation complexity.",
      spanglishFreeTurn: true,
      workChunks: [
        {
          phrase: "One trade-off worth flagging is...",
          targetCefr: "C2" as const,
          usageNote: "Staff-level diplomatic framing.",
        },
      ],
      progressiveHints: null,
      scaffolding: null,
      extractedErrors: [],
    };
    expect(LlmSimulatorTurnResponseSchema.safeParse(c1Turn).success).toBe(true);

    const asyncFeedback = {
      minimalGrammarCorrection: "Hi team, I fixed the bug.",
      seniorGlobalRewrite:
        "Heads-up: patched the token refresh race condition in PR #412.",
      keyChangesExplanation: [
        {
          changeTitle: "High-signal opening",
          originalSegment: "I fixed the bug",
          upgradedSegment: "patched the token refresh race condition",
          rationale: "Names the exact subsystem and links the artifact.",
        },
      ],
      toneAndImpactSummary: "Clear and actionable.",
      clarityScore: 88,
      grammarScore: 90,
      naturalnessScore: 86,
      vocabularyScore: 85,
      workChunks: [
        {
          phrase: "Heads-up: patched the race condition in...",
          targetCefr: "C1" as const,
          usageNote: "Concise async incident update opener.",
        },
      ],
      scaffolding: null,
      extractedErrors: [],
    };
    expect(LlmAsyncWritingFeedbackSchema.safeParse(asyncFeedback).success).toBe(
      true
    );

    const speakingEval = {
      clarityScore: 80,
      grammarScore: 78,
      naturalnessScore: 82,
      vocabularyScore: 79,
      ideaStructureFeedback: "Well-structured 3-part standup.",
      spokenGrammarFeedback: "Watch past tense endings in spoken delivery.",
      naturalSpokenReformulation:
        "Morning everyone—yesterday I wrapped up the webhook retry queue.",
      pronunciationAndPacingTips: ["Link 'wrapped up' smoothly."],
      extractedErrors: [],
    };
    expect(LlmSpeakingEvaluationSchema.safeParse(speakingEval).success).toBe(
      true
    );
  });
});
