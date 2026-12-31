"use client";

import * as React from "react";

export function AiWaitStatus({
  active,
  label,
}: {
  active: boolean;
  label: string;
}) {
  const [elapsedSeconds, setElapsedSeconds] = React.useState(0);

  React.useEffect(() => {
    if (!active) {
      return;
    }

    const startedAt = Date.now();
    const tick = () => {
      setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
    };
    const immediate = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 500);

    return () => {
      window.clearTimeout(immediate);
      window.clearInterval(timer);
    };
  }, [active]);

  if (!active) {
    return null;
  }

  return (
    <p
      role="status"
      aria-live="polite"
      className="text-xs leading-relaxed text-muted-foreground"
    >
      {label}{" "}
      <span className="font-mono tabular-nums text-foreground">
        {elapsedSeconds}s
      </span>
      . The model is still working; this screen stays put until the result is
      saved.
    </p>
  );
}
