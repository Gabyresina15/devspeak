"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function GlobalErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    console.error("[DevSpeak Root Error Boundary]", error);
  }, [error]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-4 text-center">
      <div className="mx-auto max-w-md space-y-5 rounded-2xl border border-border/60 bg-card/40 p-6">
        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-300">
          <AlertTriangle className="h-5 w-5" />
        </div>

        <div className="space-y-1.5">
          <h1 className="text-lg font-semibold tracking-tight text-foreground">
            Something interrupted this view
          </h1>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Your persisted progress, Error Vault items, and practice history in
            Supabase are safe. Retry rendering or return home.
          </p>
          {error.digest && (
            <p className="font-mono text-[11px] text-muted-foreground/80">
              Ref: {error.digest}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <Button type="button" size="sm" onClick={() => reset()}>
            <RotateCcw className="h-3.5 w-3.5" />
            Try Again
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/">
              <Home className="h-3.5 w-3.5" />
              Home
            </Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
