import Link from "next/link";
import { ArrowLeft, Compass, Terminal } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFoundPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-4 text-center">
      <div className="mx-auto max-w-md space-y-5">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-border/70 bg-card/60 text-primary">
          <Terminal className="h-5 w-5" />
        </div>

        <div className="space-y-1.5">
          <p className="font-mono text-xs uppercase tracking-widest text-primary">
            404 • Route Not Found
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            This page does not exist in DevSpeak
          </h1>
          <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
            The route may have moved or the URL was typed with a typo. Jump back
            to your training workspace or the public preview.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          <Button asChild size="sm">
            <Link href="/dashboard">
              <Compass className="h-3.5 w-3.5" />
              Go to Dashboard
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Home
            </Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
