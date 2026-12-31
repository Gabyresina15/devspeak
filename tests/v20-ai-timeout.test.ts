import { describe, expect, it } from "vitest";
import { MockLanguageModelV4 } from "ai/test";
import { z } from "zod";
import {
  DEFAULT_LLM_TIMEOUT_MS,
  EVALUATION_LLM_TIMEOUT_MS,
  generateStrictStructuredObject,
  INTERACTIVE_LLM_TIMEOUT_MS,
} from "@/lib/ai/structured";

const schema = z.object({ ok: z.boolean() });

function abortError(): Error {
  const error = new Error("The operation was aborted.");
  error.name = "AbortError";
  return error;
}

function hangingModel() {
  return new MockLanguageModelV4({
    modelId: "muse-spark-1.3",
    doGenerate: async (options) => {
      const signal = options.abortSignal;
      await new Promise<never>((_, reject) => {
        if (!signal) {
          reject(new Error("missing abort signal"));
          return;
        }
        if (signal.aborted) {
          reject(abortError());
          return;
        }
        signal.addEventListener("abort", () => reject(abortError()), {
          once: true,
        });
      });
      throw new Error("unreachable");
    },
  });
}

describe("configurable structured-generation timeout", () => {
  it("keeps the interactive default shorter than the evaluation timeout", () => {
    expect(DEFAULT_LLM_TIMEOUT_MS).toBe(35_000);
    expect(INTERACTIVE_LLM_TIMEOUT_MS).toBe(35_000);
    expect(EVALUATION_LLM_TIMEOUT_MS).toBe(90_000);
    expect(EVALUATION_LLM_TIMEOUT_MS).toBeGreaterThan(INTERACTIVE_LLM_TIMEOUT_MS);
  });

  it("aborts with the timeout supplied by the caller", async () => {
    const model = hangingModel();

    await expect(
      generateStrictStructuredObject({
        model,
        schema,
        schemaName: "TimeoutCheck",
        system: "Return JSON.",
        prompt: "grade this",
        timeoutMs: 1_000,
      })
    ).rejects.toThrow("AI provider request timed out after 1s.");

    expect(model.doGenerateCalls).toHaveLength(1);
    expect(model.doGenerateCalls[0]?.abortSignal).toBeDefined();
  });

  it("returns a valid object that arrives before the caller timeout", async () => {
    const model = new MockLanguageModelV4({
      modelId: "muse-spark-1.3",
      doGenerate: async () => {
        await new Promise((resolve) => setTimeout(resolve, 30));
        return {
          content: [{ type: "text" as const, text: '{"ok":true}' }],
          finishReason: { unified: "stop" as const, raw: "stop" },
          usage: {
            inputTokens: {
              total: 12,
              noCache: 12,
              cacheRead: undefined,
              cacheWrite: undefined,
            },
            outputTokens: {
              total: 6,
              text: 6,
              reasoning: 0,
            },
          },
          warnings: [],
        };
      },
    });

    const result = await generateStrictStructuredObject({
      model,
      schema,
      schemaName: "TimeoutCheck",
      system: "Return JSON.",
      prompt: "grade this",
      timeoutMs: 1_000,
    });

    expect(result).toEqual({ ok: true });
  });
});
