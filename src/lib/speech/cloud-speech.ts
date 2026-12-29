export interface CloudSpeechEnvStatus {
  cloudSttConfigured: boolean;
  cloudTtsConfigured: boolean;
  baseUrl: string;
  sttModel: string;
  ttsModel: string;
  ttsVoice: string;
}

const DEFAULT_SPEECH_BASE_URL = "https://api.openai.com/v1";

/**
 * Server-side speech configuration check.
 * Allows plugging in any OpenAI-compatible Cloud STT/TTS provider via env vars
 * without altering client components, while defaulting to zero-cost Browser Web Speech.
 */
export function getCloudSpeechEnvStatus(): CloudSpeechEnvStatus {
  const apiKey = process.env.SPEECH_API_KEY?.trim() ?? "";
  const isConfigured =
    apiKey.length > 0 && apiKey !== "your-optional-speech-api-key";

  return {
    cloudSttConfigured: isConfigured,
    cloudTtsConfigured: isConfigured,
    baseUrl:
      process.env.SPEECH_API_BASE_URL?.trim() || DEFAULT_SPEECH_BASE_URL,
    sttModel: process.env.SPEECH_STT_MODEL?.trim() || "whisper-1",
    ttsModel: process.env.SPEECH_TTS_MODEL?.trim() || "tts-1",
    ttsVoice: process.env.SPEECH_TTS_VOICE?.trim() || "alloy",
  };
}
