import * as React from "react";
import type {
  BrowserSpeechRecognitionConstructor,
  SpeechErrorReason,
  SpeechProvider,
  SttSessionController,
  SttStartOptions,
  TtsSpeakOptions,
  WindowWithSpeechRecognition,
} from "@/lib/speech/types";

function getRecognitionConstructor(): BrowserSpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as WindowWithSpeechRecognition;
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function detectBrowserSpeechSupport(): {
  stt: boolean;
  tts: boolean;
} {
  if (typeof window === "undefined") {
    return { stt: false, tts: false };
  }

  const stt = getRecognitionConstructor() !== null;
  const tts =
    typeof window.speechSynthesis !== "undefined" &&
    typeof window.SpeechSynthesisUtterance !== "undefined";

  return { stt, tts };
}

function mapRecognitionError(rawCode: string): {
  reason: SpeechErrorReason;
  message: string;
} {
  switch (rawCode) {
    case "not-allowed":
    case "service-not-allowed":
      return {
        reason: "permission_denied",
        message:
          "Microphone permission was denied. Switched cleanly to text input mode.",
      };
    case "audio-capture":
      return {
        reason: "audio_capture_failed",
        message:
          "No working microphone detected. You can type your response directly below.",
      };
    case "no-speech":
      return {
        reason: "no_speech_detected",
        message:
          "No speech detected—click the mic to try again or continue typing.",
      };
    case "network":
      return {
        reason: "network_error",
        message:
          "Browser speech service encountered a network hiccup. Text mode remains active.",
      };
    default:
      return {
        reason: "unknown",
        message:
          "Voice capture stopped unexpectedly. You can continue seamlessly in text mode.",
      };
  }
}

export class BrowserWebSpeechProvider implements SpeechProvider {
  readonly providerId = "browser_web_speech" as const;

  startStt(options: SttStartOptions): SttSessionController | null {
    const RecognitionCtor = getRecognitionConstructor();
    if (!RecognitionCtor) {
      options.onError(
        "not_supported",
        "Your current browser does not expose Web Speech STT (try Chrome/Edge or use text input)."
      );
      return null;
    }

    const recognition = new RecognitionCtor();
    recognition.lang = options.language ?? "en-US";
    recognition.continuous = options.continuous ?? true;
    recognition.interimResults = true;

    recognition.onresult = (event) => {
      let finalChunk = "";
      let interimChunk = "";

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const alt = res?.[0];
        if (!res || !alt) continue;
        if (res.isFinal) {
          finalChunk += alt.transcript;
        } else {
          interimChunk += alt.transcript;
        }
      }

      if (finalChunk.trim()) {
        options.onTranscript(finalChunk.trim(), true);
      } else if (interimChunk.trim()) {
        options.onTranscript(interimChunk.trim(), false);
      }
    };

    recognition.onerror = (event) => {
      const mapped = mapRecognitionError(event.error);
      options.onError(mapped.reason, mapped.message);
    };

    recognition.onend = () => {
      options.onEnd();
    };

    try {
      recognition.start();
    } catch {
      options.onError(
        "unknown",
        "Could not start microphone session. Text fallback is active."
      );
      return null;
    }

    return {
      stop: () => {
        try {
          recognition.stop();
        } catch {
          // Ignore already-stopped recognition errors
        }
      },
    };
  }

  async speakTts(options: TtsSpeakOptions): Promise<void> {
    if (
      typeof window === "undefined" ||
      typeof window.speechSynthesis === "undefined"
    ) {
      options.onError?.("Browser speech synthesis is unavailable.");
      return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(options.text);
    utterance.lang = options.language ?? "en-US";
    utterance.rate = Math.min(1.5, Math.max(0.5, options.rate ?? 1.0));

    const voices = window.speechSynthesis.getVoices();
    const preferredEnglishVoice =
      voices.find(
        (v) =>
          v.lang.startsWith("en-US") &&
          (v.name.includes("Natural") ||
            v.name.includes("Google") ||
            v.name.includes("Microsoft"))
      ) ?? voices.find((v) => v.lang.startsWith("en"));

    if (preferredEnglishVoice) {
      utterance.voice = preferredEnglishVoice;
    }

    utterance.onend = () => {
      options.onEnd?.();
    };
    utterance.onerror = () => {
      options.onError?.("Audio playback interrupted.");
    };

    window.speechSynthesis.speak(utterance);
  }

  stopTts(): void {
    if (
      typeof window !== "undefined" &&
      typeof window.speechSynthesis !== "undefined"
    ) {
      window.speechSynthesis.cancel();
    }
  }
}

export const browserSpeechProvider = new BrowserWebSpeechProvider();

interface ClientSpeechSnapshot {
  hydrated: boolean;
  stt: boolean;
  tts: boolean;
}

const SERVER_SPEECH_SNAPSHOT: ClientSpeechSnapshot = {
  hydrated: false,
  stt: false,
  tts: false,
};

let cachedClientSnapshot: ClientSpeechSnapshot | null = null;

function subscribeNoop(): () => void {
  return () => {};
}

function getClientSpeechSnapshot(): ClientSpeechSnapshot {
  if (!cachedClientSnapshot) {
    const support = detectBrowserSpeechSupport();
    cachedClientSnapshot = {
      hydrated: true,
      stt: support.stt,
      tts: support.tts,
    };
  }
  return cachedClientSnapshot;
}

function getServerSpeechSnapshot(): ClientSpeechSnapshot {
  return SERVER_SPEECH_SNAPSHOT;
}

export function useBrowserSpeechCapabilities(): ClientSpeechSnapshot {
  return React.useSyncExternalStore(
    subscribeNoop,
    getClientSpeechSnapshot,
    getServerSpeechSnapshot
  );
}
