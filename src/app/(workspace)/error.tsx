"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, LayoutDashboard, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function WorkspaceErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    console.error("[DevSpeak Workspace Error Boundary]", error);
  }, [error]);

  return (
    <div className="mx-auto flex min-h-[55vh] max-w-lg flex-col items-center justify-center text-center">
      <div className="w-full space-y-4 rounded-2xl border border-border/60 bg-card/40 p-6">
        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-300">
          <AlertTriangle className="h-5 w-5" />
        </div>

        <div className="space-y-1.5">
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            Could not load this workspace module
          </h2>
          <p className="text-xs leading-relaxed text-muted-foreground">
            A temporary network or server error occurred while loading data. Your
            session and saved progress remain intact.
          </p>
          {error.digest && (
            <p className="font-mono text-[11px] text-muted-foreground/80">
              Ref: {error.digest}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button type="button" size="sm" onClick={() => reset()}>
            <RotateCcw className="h-3.5 w-3.5" />
            Retry Module
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/dashboard">
              <LayoutDashboard className="h-3.5 w-3.5" />
              Dashboard
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
