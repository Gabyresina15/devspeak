import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import type { LanguageModel } from "ai";

export type AiProviderName = "meta" | "google";
export type ModelTier = "fast" | "smart";

const DEFAULT_META_BASE_URL = "https://api.meta.ai/v1";
const DEFAULT_META_MODEL_FAST = "muse-ember-1.1";
const DEFAULT_META_MODEL_SMART = "muse-spark-1.3";
const DEFAULT_GOOGLE_MODEL = "gemini-2.5-flash";

export function getActiveAiProviderName(): AiProviderName {
  const raw = process.env.AI_PROVIDER?.trim().toLowerCase();
  return raw === "google" ? "google" : "meta";
}

export function resolveModelId(
  tier: ModelTier,
  provider: AiProviderName = getActiveAiProviderName()
): string {
  if (provider === "google") {
    if (tier === "fast") {
      return process.env.GOOGLE_AI_MODEL_FAST?.trim() || DEFAULT_GOOGLE_MODEL;
    }
    return process.env.GOOGLE_AI_MODEL_SMART?.trim() || DEFAULT_GOOGLE_MODEL;
  }

  if (tier === "fast") {
    return process.env.AI_MODEL_FAST?.trim() || DEFAULT_META_MODEL_FAST;
  }
  return process.env.AI_MODEL_SMART?.trim() || DEFAULT_META_MODEL_SMART;
}

export function checkAiProviderStatus(): {
  configured: boolean;
  provider: AiProviderName;
  fastModel: string;
  smartModel: string;
  missingEnvVar: string | null;
} {
  const provider = getActiveAiProviderName();
  const fastModel = resolveModelId("fast", provider);
  const smartModel = resolveModelId("smart", provider);

  if (provider === "google") {
    const key = process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim() ?? "";
    const configured = key.length > 0;
    return {
      configured,
      provider,
      fastModel,
      smartModel,
      missingEnvVar: configured ? null : "GOOGLE_GENERATIVE_AI_API_KEY",
    };
  }

  const metaKey = process.env.META_API_KEY?.trim() ?? "";
  const configured =
    metaKey.length > 0 && metaKey !== "your-meta-model-api-key";

  return {
    configured,
    provider,
    fastModel,
    smartModel,
    missingEnvVar: configured ? null : "META_API_KEY",
  };
}

/**
 * Returns the configured Vercel AI SDK LanguageModelV1 for the requested tier:
 * - "fast"  -> muse-ember-1.1 (interactive turns, scaffolding hints, SRS checks)
 * - "smart" -> muse-spark-1.3 (CEFR placement eval, session reports, 3-tier async analysis)
 */
export function getLanguageModel(tier: ModelTier): LanguageModel {
  const status = checkAiProviderStatus();

  if (!status.configured) {
    throw new Error(
      `AI provider '${status.provider}' is not configured. Missing environment variable: ${status.missingEnvVar ?? "API_KEY"}.`
    );
  }

  const modelId = tier === "fast" ? status.fastModel : status.smartModel;

  if (status.provider === "google") {
    const google = createGoogleGenerativeAI({
      apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim(),
    });
    return google(modelId);
  }

  const meta = createOpenAICompatible({
    name: "meta",
    baseURL: process.env.META_BASE_URL?.trim() || DEFAULT_META_BASE_URL,
    apiKey: process.env.META_API_KEY?.trim(),
    supportsStructuredOutputs: true,
  });

  return meta.chatModel(modelId);
}
