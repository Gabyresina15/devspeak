import { describe, expect, it } from "vitest";
import { MockLanguageModelV4 } from "ai/test";
import { z } from "zod";
import { hasSupabaseAuthCookie } from "@/lib/supabase/auth-cookie";
import {
  generateStrictStructuredObject,
  repairJsonObjectString,
} from "@/lib/ai/structured";

const schema = z.object({
  ok: z.boolean(),
  note: z.string(),
});

function usage() {
  return {
    inputTokens: {
      total: 10,
      noCache: 10,
      cacheRead: undefined,
      cacheWrite: undefined,
    },
    outputTokens: {
      total: 8,
      text: 8,
      reasoning: 0,
    },
  };
}

describe("request auth cookie detection", () => {
  it("treats Supabase auth cookies, including chunks, as a signed-in session", () => {
    expect(
      hasSupabaseAuthCookie([{ name: "sb-vjqjunjvxwyudnlkzemc-auth-token" }])
    ).toBe(true);
    expect(
      hasSupabaseAuthCookie([
        { name: "sb-vjqjunjvxwyudnlkzemc-auth-token.0" },
      ])
    ).toBe(true);
    expect(hasSupabaseAuthCookie([{ name: "theme" }])).toBe(false);
  });
});

describe("local structured JSON repair", () => {
  it("strips fences and trailing commas without a second model call", () => {
    expect(
      repairJsonObjectString('```json\n{"ok":true,"note":"ready",}\n```')
    ).toBe('{"ok":true,"note":"ready"}');
  });

  it("accepts a fenced object with a trailing comma on the first model response", async () => {
    let calls = 0;
    const model = new MockLanguageModelV4({
      modelId: "muse-spark-1.3",
      doGenerate: async () => {
        calls += 1;
        return {
          content: [
            {
              type: "text" as const,
              text: '```json\n{"ok":true,"note":"ready",}\n```',
            },
          ],
          finishReason: { unified: "stop" as const, raw: "stop" },
          usage: usage(),
          warnings: [],
        };
      },
    });

    const result = await generateStrictStructuredObject({
      model,
      schema,
      schemaName: "RepairCheck",
      system: "Return JSON.",
      prompt: "grade this",
      timeoutMs: 5_000,
    });

    expect(result).toEqual({ ok: true, note: "ready" });
    expect(calls).toBe(1);
    expect(model.doGenerateCalls[0]?.maxOutputTokens).toBeUndefined();
  });
});
