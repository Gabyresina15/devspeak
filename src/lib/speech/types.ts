export interface SpeechCapabilities {
  browserSttSupported: boolean;
  browserTtsSupported: boolean;
  cloudSttConfigured: boolean;
  cloudTtsConfigured: boolean;
}

export type SpeechErrorReason =
  | "not_supported"
  | "permission_denied"
  | "audio_capture_failed"
  | "no_speech_detected"
  | "network_error"
  | "unknown";

export interface SttStartOptions {
  language?: string;
  continuous?: boolean;
  onTranscript: (transcript: string, isFinal: boolean) => void;
  onError: (reason: SpeechErrorReason, humanMessage: string) => void;
  onEnd: () => void;
}

export interface SttSessionController {
  stop: () => void;
}

export interface TtsSpeakOptions {
  text: string;
  rate?: number;
  language?: string;
  onEnd?: () => void;
  onError?: (message: string) => void;
}

export interface SpeechProvider {
  readonly providerId: "browser_web_speech" | "cloud_api";
  startStt(options: SttStartOptions): SttSessionController | null;
  speakTts(options: TtsSpeakOptions): Promise<void>;
  stopTts(): void;
}

// Strict browser Web Speech API DOM interfaces (zero `any`)
export interface BrowserSpeechRecognitionAlternative {
  readonly transcript: string;
  readonly confidence: number;
}

export interface BrowserSpeechRecognitionResult {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: BrowserSpeechRecognitionAlternative | undefined;
}

export interface BrowserSpeechRecognitionResultList {
  readonly length: number;
  [index: number]: BrowserSpeechRecognitionResult | undefined;
}

export interface BrowserSpeechRecognitionEvent extends Event {
  readonly resultIndex: number;
  readonly results: BrowserSpeechRecognitionResultList;
}

export interface BrowserSpeechRecognitionErrorEvent extends Event {
  readonly error: string;
  readonly message?: string;
}

export interface BrowserSpeechRecognitionInstance extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

export type BrowserSpeechRecognitionConstructor =
  new () => BrowserSpeechRecognitionInstance;

export interface WindowWithSpeechRecognition {
  SpeechRecognition?: BrowserSpeechRecognitionConstructor;
  webkitSpeechRecognition?: BrowserSpeechRecognitionConstructor;
}
