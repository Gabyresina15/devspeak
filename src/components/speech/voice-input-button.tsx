"use client";

import * as React from "react";
import { Mic, MicOff, Square } from "lucide-react";
import {
  browserSpeechProvider,
  useBrowserSpeechCapabilities,
} from "@/lib/speech/browser-speech";
import type { SttSessionController } from "@/lib/speech/types";
import { Button } from "@/components/ui/button";

interface VoiceInputButtonProps {
  disabled?: boolean;
  onFinalTranscriptChunk: (chunk: string) => void;
  onFallbackNotice?: (notice: string) => void;
}

export function VoiceInputButton({
  disabled = false,
  onFinalTranscriptChunk,
  onFallbackNotice,
}: VoiceInputButtonProps) {
  const capabilities = useBrowserSpeechCapabilities();
  const [recording, setRecording] = React.useState(false);
  const controllerRef = React.useRef<SttSessionController | null>(null);

  React.useEffect(() => {
    return () => {
      controllerRef.current?.stop();
    };
  }, []);

  if (!capabilities.hydrated) {
    return null;
  }

  if (!capabilities.stt) {
    return (
      <span
        title="Web Speech recognition is not supported in this browser; text input fallback is active."
        className="inline-flex items-center gap-1 rounded-md border border-border/60 bg-muted/40 px-2 py-1 text-[11px] text-muted-foreground"
      >
        <MicOff className="h-3 w-3" />
        Text mode (Browser STT unavailable)
      </span>
    );
  }

  function handleToggleMic() {
    if (recording) {
      controllerRef.current?.stop();
      controllerRef.current = null;
      setRecording(false);
      return;
    }

    const session = browserSpeechProvider.startStt({
      language: "en-US",
      continuous: true,
      onTranscript: (chunk, isFinal) => {
        if (isFinal) {
          onFinalTranscriptChunk(chunk);
        }
      },
      onError: (_reason, humanMessage) => {
        setRecording(false);
        controllerRef.current = null;
        onFallbackNotice?.(humanMessage);
      },
      onEnd: () => {
        setRecording(false);
        controllerRef.current = null;
      },
    });

    if (session) {
      controllerRef.current = session;
      setRecording(true);
    }
  }

  return (
    <Button
      type="button"
      variant={recording ? "destructive" : "outline"}
      size="sm"
      disabled={disabled}
      onClick={handleToggleMic}
      className="gap-1.5 text-xs"
    >
      {recording ? (
        <>
          <Square className="h-3 w-3 fill-current" />
          Stop Mic
        </>
      ) : (
        <>
          <Mic className="h-3.5 w-3.5 text-primary" />
          Dictate (EN)
        </>
      )}
    </Button>
  );
}
