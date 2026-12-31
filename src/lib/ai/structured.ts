import {
  generateText,
  NoObjectGeneratedError,
  Output,
  type LanguageModel,
  type LanguageModelUsage,
} from "ai";
import type { z } from "zod";

export interface StructuredGenerationOptions<TSchema extends z.ZodTypeAny> {
  model: LanguageModel;
  schema: TSchema;
  schemaName: string;
  system: string;
  prompt: string;
  temperature?: number;
  timeoutMs?: number;
}

/** Short budget for interactive turns and SRS grading (fast tier). */
export const DEFAULT_LLM_TIMEOUT_MS = 35_000;
export const INTERACTIVE_LLM_TIMEOUT_MS = DEFAULT_LLM_TIMEOUT_MS;

/**
 * Smart-tier evaluations (speaking, placement, session report, async lab, exam)
 * regularly take 25–37s. 90s leaves margin above the observed 37s speaking timeout
 * without depending on an output-token cap.
 */
export const EVALUATION_LLM_TIMEOUT_MS = 90_000;

/** Extra seconds so auth, quota, and persistence can finish after the model returns. */
export const ROUTE_DURATION_MARGIN_SECONDS = 30;

/**
 * Worst-case wall clock for one structured call: the primary attempt plus one
 * repair retry, each bounded by the per-call timeout. Route handlers that invoke
 * the model export `maxDuration` at or above this budget.
 */
export function structuredGenerationBudgetSeconds(
  timeoutMs: number = DEFAULT_LLM_TIMEOUT_MS
): number {
  return Math.ceil((timeoutMs * 2) / 1000);
}

export const STRUCTURED_GENERATION_BUDGET_SECONDS =
  structuredGenerationBudgetSeconds(DEFAULT_LLM_TIMEOUT_MS);

export const INTERACTIVE_ROUTE_MAX_DURATION_SECONDS =
  STRUCTURED_GENERATION_BUDGET_SECONDS + ROUTE_DURATION_MARGIN_SECONDS;

export const EVALUATION_ROUTE_MAX_DURATION_SECONDS =
  structuredGenerationBudgetSeconds(EVALUATION_LLM_TIMEOUT_MS) +
  ROUTE_DURATION_MARGIN_SECONDS;

/**
 * Extracts the outermost JSON object from raw model text (handles markdown ```json fences).
 */
export function extractJsonObjectString(rawText: string): string {
  const fencedMatch = rawText.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = (fencedMatch?.[1] ?? rawText).trim();

  const firstBrace = candidate.indexOf("{");
  const lastBrace = candidate.lastIndexOf("}");

  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    return candidate.slice(firstBrace, lastBrace + 1);
  }

  return candidate;
}

/**
 * Local repairs that do not need another model call: markdown fences are already
 * stripped by extractJsonObjectString, and trailing commas are removed here.
 */
export function repairJsonObjectString(rawText: string): string {
  return extractJsonObjectString(rawText).replace(/,\s*([}\]])/g, "$1");
}

function parseStructuredCandidate<TSchema extends z.ZodTypeAny>(
  rawText: string,
  schema: TSchema
):
  | { success: true; data: z.infer<TSchema> }
  | { success: false; message: string } {
  try {
    const parsedJson: unknown = JSON.parse(repairJsonObjectString(rawText));
    const validated = schema.safeParse(parsedJson);
    if (validated.success) {
      return { success: true, data: validated.data as z.infer<TSchema> };
    }
    return {
      success: false,
      message: validated.error.issues
        .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
        .join("; "),
    };
  } catch (parseError) {
    return {
      success: false,
      message:
        parseError instanceof Error
          ? parseError.message
          : "Malformed JSON payload.",
    };
  }
}

function modelIdOf(model: LanguageModel): string {
  if (typeof model === "string") {
    return model;
  }
  return model.modelId;
}

function usageForLog(usage: LanguageModelUsage | undefined) {
  if (!usage) {
    return null;
  }

  return {
    inputTokens: usage.inputTokens ?? null,
    outputTokens: usage.outputTokens ?? null,
    textTokens: usage.outputTokenDetails?.textTokens ?? null,
    reasoningTokens: usage.outputTokenDetails?.reasoningTokens ?? null,
    totalTokens: usage.totalTokens ?? null,
  };
}

/**
 * Server-only diagnostic for truncated or empty model output.
 * Logs finish reason, token usage, model id, and text length. Never logs prompt
 * or response content.
 */
export function logIncompleteModelOutput(details: {
  phase: "generateText";
  model: LanguageModel;
  finishReason: string | undefined;
  usage: LanguageModelUsage | undefined;
  textLength: number;
}): void {
  const empty = details.textLength === 0;
  if (details.finishReason !== "length" && !empty) {
    return;
  }

  console.error("[ai/structured] incomplete model output", {
    phase: details.phase,
    model: modelIdOf(details.model),
    finishReason: details.finishReason ?? null,
    textLength: details.textLength,
    usage: usageForLog(details.usage),
  });
}

function isTimeoutError(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.name === "TimeoutError" || error.name === "AbortError")
  );
}

function timeoutError(timeoutMs: number): Error {
  return new Error(
    `AI provider request timed out after ${Math.round(timeoutMs / 1000)}s.`
  );
}

/**
 * Executes strict structured generation compatible with Meta Model API (api.meta.ai/v1).
 * 1. Primary path: native structured outputs via Vercel AI SDK `generateText` with `Output.object()` and AbortSignal timeout.
 * 2. Resilient fallback: raw JSON generation + extraction + `schema.safeParse()`,
 *    with 1 automatic self-correction retry if format validation fails.
 *
 * Output length is left to the provider. Daily per-user and per-org quotas are the
 * cost control; a fixed `maxOutputTokens` truncates evaluation JSON and, on
 * reasoning models, can consume the budget before any visible text is emitted.
 */
export async function generateStrictStructuredObject<
  TSchema extends z.ZodTypeAny
>(options: StructuredGenerationOptions<TSchema>): Promise<z.infer<TSchema>> {
  const temperature = options.temperature ?? 0.3;
  const timeoutMs = options.timeoutMs ?? DEFAULT_LLM_TIMEOUT_MS;

  try {
    const result = await generateText({
      model: options.model,
      output: Output.object({
        schema: options.schema,
        name: options.schemaName,
      }),
      system: options.system,
      prompt: options.prompt,
      temperature,
      abortSignal: AbortSignal.timeout(timeoutMs),
    });

    const objectText = JSON.stringify(result.output);
    logIncompleteModelOutput({
      phase: "generateText",
      model: options.model,
      finishReason: result.finishReason,
      usage: result.usage,
      textLength: objectText.length,
    });

    return result.output as z.infer<TSchema>;
  } catch (primaryError) {
    if (isTimeoutError(primaryError)) {
      throw timeoutError(timeoutMs);
    }

    if (NoObjectGeneratedError.isInstance(primaryError)) {
      logIncompleteModelOutput({
        phase: "generateText",
        model: options.model,
        finishReason: primaryError.finishReason,
        usage: primaryError.usage,
        textLength: primaryError.text?.length ?? 0,
      });

      if (primaryError.text) {
        const repaired = parseStructuredCandidate(
          primaryError.text,
          options.schema
        );
        if (repaired.success) {
          return repaired.data;
        }
      }
    }

    let lastValidationMessage =
      primaryError instanceof Error
        ? primaryError.message
        : "Structured output generation failed.";

    for (let attempt = 0; attempt < 1; attempt++) {
      const retryNote =
        "Return ONLY a single valid JSON object matching every required field (use null for nullable fields, never omit keys).";

      let textResult;
      try {
        textResult = await generateText({
          model: options.model,
          system: `${options.system}\n\nCRITICAL OUTPUT FORMAT: ${retryNote}`,
          prompt: options.prompt,
          temperature: 0.2,
          abortSignal: AbortSignal.timeout(timeoutMs),
        });
      } catch (retryError) {
        if (isTimeoutError(retryError)) {
          throw timeoutError(timeoutMs);
        }
        throw retryError;
      }

      logIncompleteModelOutput({
        phase: "generateText",
        model: options.model,
        finishReason: textResult.finishReason,
        usage: textResult.usage,
        textLength: textResult.text.length,
      });

      const repaired = parseStructuredCandidate(textResult.text, options.schema);
      if (repaired.success) {
        return repaired.data;
      }
      lastValidationMessage = repaired.message;
    }

    throw new Error(
      `AI response validation failed after retry: ${lastValidationMessage}`
    );
  }
}
