import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MockLanguageModelV4 } from "ai/test";
import { z } from "zod";
import {
  generateStrictStructuredObject,
  STRUCTURED_GENERATION_BUDGET_SECONDS,
} from "@/lib/ai/structured";

const EvaluationSchema = z.object({
  score: z.number(),
  note: z.string(),
});

const USER_PROMPT = "learner sample that must never appear in logs";

function usage(outputTokens: number, reasoningTokens = 0) {
  return {
    inputTokens: {
      total: 40,
      noCache: 40,
      cacheRead: undefined,
      cacheWrite: undefined,
    },
    outputTokens: {
      total: outputTokens,
      text: Math.max(0, outputTokens - reasoningTokens),
      reasoning: reasoningTokens,
    },
  };
}

function textResult(
  text: string,
  finishReason: "stop" | "length",
  outputTokens: number
) {
  return {
    content: text.length > 0 ? [{ type: "text" as const, text }] : [],
    finishReason: { unified: finishReason, raw: finishReason },
    usage: usage(outputTokens, finishReason === "length" ? 900 : 0),
    warnings: [],
  };
}

describe("structured generation output handling", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns a valid object and does not cap output tokens", async () => {
    const payload = JSON.stringify({
      score: 82,
      note: "Clear technical update with a concrete blocker.",
    });
    const model = new MockLanguageModelV4({
      modelId: "muse-spark-1.3",
      doGenerate: textResult(payload, "stop", 48),
    });

    const result = await generateStrictStructuredObject({
      model,
      schema: EvaluationSchema,
      schemaName: "Evaluation",
      system: "Return JSON.",
      prompt: USER_PROMPT,
    });

    expect(result).toEqual({
      score: 82,
      note: "Clear technical update with a concrete blocker.",
    });
    expect(model.doGenerateCalls.length).toBeGreaterThan(0);
    for (const call of model.doGenerateCalls) {
      expect(call.maxOutputTokens).toBeUndefined();
    }
  });

  it("accepts a valid payload larger than the old 1200-token ceiling", async () => {
    const note = "blocker ".repeat(900);
    const payload = JSON.stringify({ score: 70, note });
    expect(payload.length).toBeGreaterThan(4800);

    const model = new MockLanguageModelV4({
      modelId: "muse-spark-1.3",
      doGenerate: textResult(payload, "stop", 1800),
    });

    const result = await generateStrictStructuredObject({
      model,
      schema: EvaluationSchema,
      schemaName: "Evaluation",
      system: "Return JSON.",
      prompt: USER_PROMPT,
    });

    expect(result.score).toBe(70);
    expect(result.note).toBe(note);
  });

  it("logs finishReason length and rejects truncated JSON without logging user text", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const truncated = '{"score":82,"note":"Clear technical';
    const model = new MockLanguageModelV4({
      modelId: "muse-spark-1.3",
      doGenerate: textResult(truncated, "length", 1200),
    });

    await expect(
      generateStrictStructuredObject({
        model,
        schema: EvaluationSchema,
        schemaName: "Evaluation",
        system: "Return JSON.",
        prompt: USER_PROMPT,
      })
    ).rejects.toThrow(/AI response validation failed after retry/);

    const logged = errorSpy.mock.calls
      .map((call) => JSON.stringify(call))
      .join("\n");

    expect(logged).toContain("incomplete model output");
    expect(logged).toContain('"finishReason":"length"');
    expect(logged).toContain("muse-spark-1.3");
    expect(logged).toContain(`"textLength":${truncated.length}`);
    expect(logged).toContain('"outputTokens":1200');
    expect(logged).toContain('"reasoningTokens":900');
    expect(logged).not.toContain(USER_PROMPT);
    expect(logged).not.toContain("Clear technical");
  });

  it("logs an empty model response and fails validation", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const model = new MockLanguageModelV4({
      modelId: "muse-ember-1.1",
      doGenerate: textResult("", "length", 1200),
    });

    await expect(
      generateStrictStructuredObject({
        model,
        schema: EvaluationSchema,
        schemaName: "Evaluation",
        system: "Return JSON.",
        prompt: USER_PROMPT,
      })
    ).rejects.toThrow(/AI response validation failed after retry/);

    const logged = errorSpy.mock.calls
      .map((call) => JSON.stringify(call))
      .join("\n");

    expect(logged).toContain("incomplete model output");
    expect(logged).toContain('"textLength":0');
    expect(logged).toContain("muse-ember-1.1");
    expect(logged).not.toContain(USER_PROMPT);
  });

  it("keeps the two-call timeout budget inside the route maxDuration", async () => {
    expect(STRUCTURED_GENERATION_BUDGET_SECONDS).toBe(70);

    const routes = [
      "src/app/api/onboarding/placement/route.ts",
      "src/app/api/speaking/evaluate/route.ts",
      "src/app/api/simulator/complete/route.ts",
      "src/app/api/async-lab/evaluate/route.ts",
      "src/app/api/simulator/turn/route.ts",
      "src/app/api/exam/submit/route.ts",
      "src/app/api/srs/review/route.ts",
    ];

    for (const route of routes) {
      const source = fs.readFileSync(path.join(process.cwd(), route), "utf8");
      const match = source.match(/export const maxDuration = (\d+);/);
      expect(match, route).not.toBeNull();
      expect(Number(match?.[1])).toBeGreaterThanOrEqual(
        STRUCTURED_GENERATION_BUDGET_SECONDS
      );
    }
  });
});
