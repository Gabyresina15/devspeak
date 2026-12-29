"use client";

import * as React from "react";
import { Square, Volume2 } from "lucide-react";
import {
  browserSpeechProvider,
  useBrowserSpeechCapabilities,
} from "@/lib/speech/browser-speech";
import { Button } from "@/components/ui/button";

interface TtsPlayButtonProps {
  text: string;
  speed?: number;
  label?: string;
}

export function TtsPlayButton({
  text,
  speed = 1.0,
  label = "Listen",
}: TtsPlayButtonProps) {
  const capabilities = useBrowserSpeechCapabilities();
  const [playing, setPlaying] = React.useState(false);

  React.useEffect(() => {
    return () => {
      browserSpeechProvider.stopTts();
    };
  }, []);

  if (!capabilities.hydrated || !capabilities.tts) {
    return null;
  }

  function handleToggle() {
    if (playing) {
      browserSpeechProvider.stopTts();
      setPlaying(false);
      return;
    }

    setPlaying(true);
    void browserSpeechProvider.speakTts({
      text,
      rate: speed,
      onEnd: () => setPlaying(false),
      onError: () => setPlaying(false),
    });
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={handleToggle}
      title={playing ? "Stop audio" : `Play audio (${speed.toFixed(2)}x)`}
      className="h-7 gap-1.5 px-2 text-[11px] text-muted-foreground hover:text-foreground"
    >
      {playing ? (
        <>
          <Square className="h-3 w-3 fill-primary text-primary" />
          Stop
        </>
      ) : (
        <>
          <Volume2 className="h-3.5 w-3.5 text-primary" />
          {label} ({speed.toFixed(2)}x)
        </>
      )}
    </Button>
  );
}
