import { generateObject, generateText, type LanguageModel } from "ai";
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

const DEFAULT_LLM_TIMEOUT_MS = 35_000;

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
 * Executes strict structured generation compatible with Meta Model API (api.meta.ai/v1).
 * 1. Primary path: native structured outputs via Vercel AI SDK `generateObject` with AbortSignal timeout.
 * 2. Resilient fallback: raw JSON generation + extraction + `schema.safeParse()`,
 *    with 1 automatic self-correction retry if format validation fails.
 */
export async function generateStrictStructuredObject<
  TSchema extends z.ZodTypeAny
>(options: StructuredGenerationOptions<TSchema>): Promise<z.infer<TSchema>> {
  const temperature = options.temperature ?? 0.3;
  const timeoutMs = options.timeoutMs ?? DEFAULT_LLM_TIMEOUT_MS;

  try {
    const result = await generateObject({
      model: options.model,
      schema: options.schema,
      schemaName: options.schemaName,
      system: options.system,
      prompt: options.prompt,
      temperature,
      abortSignal: AbortSignal.timeout(timeoutMs),
    });

    return result.object as z.infer<TSchema>;
  } catch (primaryError) {
    // Do not retry twice if the upstream network timed out completely
    if (
      primaryError instanceof Error &&
      (primaryError.name === "TimeoutError" ||
        primaryError.name === "AbortError")
    ) {
      throw new Error(
        `AI provider request timed out after ${Math.round(timeoutMs / 1000)}s.`
      );
    }

    let lastValidationMessage =
      primaryError instanceof Error
        ? primaryError.message
        : "Structured output generation failed.";

    for (let attempt = 0; attempt < 2; attempt++) {
      const retryNote =
        attempt === 0
          ? "Return ONLY a single valid JSON object matching every required field (use null for nullable fields, never omit keys)."
          : `Your previous JSON response failed schema validation (${lastValidationMessage}). Fix every missing or invalid field and output ONLY valid JSON.`;

      const textResult = await generateText({
        model: options.model,
        system: `${options.system}\n\nCRITICAL OUTPUT FORMAT: ${retryNote}`,
        prompt: options.prompt,
        temperature: 0.2,
        abortSignal: AbortSignal.timeout(timeoutMs),
      });

      try {
        const jsonString = extractJsonObjectString(textResult.text);
        const parsedJson: unknown = JSON.parse(jsonString);
        const validated = options.schema.safeParse(parsedJson);

        if (validated.success) {
          return validated.data as z.infer<TSchema>;
        }

        lastValidationMessage = validated.error.issues
          .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
          .join("; ");
      } catch (parseError) {
        lastValidationMessage =
          parseError instanceof Error
            ? parseError.message
            : "Malformed JSON payload.";
      }
    }

    throw new Error(
      `AI response validation failed after retry: ${lastValidationMessage}`
    );
  }
}
