import Link from "next/link";
import {
  ArrowRight,
  BrainCircuit,
  Code2,
  Globe2,
  Layers,
  Mic,
  ShieldCheck,
  Sparkles,
  Terminal,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PedagogicalPreview } from "@/components/landing/pedagogical-preview";

export default async function LandingPage() {
  const { isConfigured } = getSupabaseEnv();
  let isAuthenticated = false;

  if (isConfigured) {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    isAuthenticated = Boolean(user);
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-background bg-grid-subtle">
      {/* Ambient top glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -top-40 mx-auto h-80 max-w-3xl rounded-full bg-primary/15 blur-3xl"
      />

      <header className="sticky top-0 z-30 border-b border-border/60 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-primary/30 bg-primary/15 text-primary">
              <Terminal className="h-4 w-4" />
            </div>
            <span className="text-sm font-semibold tracking-tight">
              DevSpeak
            </span>
            <Badge variant="outline" className="hidden sm:inline-flex">
              CEFR A1–C2
            </Badge>
          </div>

          <nav className="flex items-center gap-2">
            {isAuthenticated ? (
              <Button asChild size="sm">
                <Link href="/dashboard">
                  Open Workspace
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="ghost" size="sm">
                  <Link href="/login">Sign in</Link>
                </Button>
                <Button asChild size="sm">
                  <Link href="/signup">
                    Start Calibration
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-24 pt-16 sm:px-6 sm:pt-24">
        <section className="mx-auto max-w-3xl text-center">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-border bg-card/80 px-3 py-1 text-xs text-muted-foreground">
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            <span>
              Adaptive Technical English Engine for Global Engineering Teams
            </span>
          </div>

          <h1 className="text-balance text-3xl font-semibold tracking-tight sm:text-5xl">
            Ship code globally. Communicate like a{" "}
            <span className="text-primary">remote-native engineer</span>.
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-pretty text-sm leading-relaxed text-muted-foreground sm:text-base">
            Train daily standups, pull request defenses, async RFCs, and
            technical interviews with a strict CEFR A1–C2 pedagogical matrix—from
            Spanish-scaffolded foundations to Staff-level diplomatic hedging—backed
            by persistent spaced repetition.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button asChild size="lg">
              <Link href={isAuthenticated ? "/dashboard" : "/signup"}>
                {isAuthenticated
                  ? "Continue Training"
                  : "Calibrate Your CEFR Level"}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href="/login">Sign in to existing profile</Link>
            </Button>
          </div>
        </section>

        {/* Interactive Live Pedagogical Preview (Zero Login / Zero API Cost) */}
        <PedagogicalPreview />

        {/* CEFR Adaptive Bands */}
        <section className="mt-16 grid gap-4 md:grid-cols-3">
          <Card className="border-border/70 bg-card/70">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <Badge variant="emerald">A1 – A2</Badge>
                <span className="font-mono text-xs text-muted-foreground">
                  TTS 0.85x + ES Support
                </span>
              </div>
              <CardTitle className="pt-2 text-base">
                Foundation &amp; Scaffolding
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs leading-relaxed text-muted-foreground">
              Clear explanations in Spanish, ready-to-use sentence starters,
              bilingual dev keyword banks, and zero-shame Spanglish conversion
              focused on Git, blockers, and daily updates.
            </CardContent>
          </Card>

          <Card className="border-primary/30 bg-card/85">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <Badge variant="indigo">B1 – B2</Badge>
                <span className="font-mono text-xs text-muted-foreground">
                  Immersion + Hint-on-Demand
                </span>
              </div>
              <CardTitle className="pt-2 text-base">
                Remote Work Readiness
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs leading-relaxed text-muted-foreground">
              Full English immersion for distributed teams. Sharpens status
              tenses, technical trade-off explanations, meeting clarity, and
              eliminates recurring Hispanic false friends.
            </CardContent>
          </Card>

          <Card className="border-border/70 bg-card/70">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <Badge variant="amber">C1 – C2</Badge>
                <span className="font-mono text-xs text-muted-foreground">
                  100% Senior Register
                </span>
              </div>
              <CardTitle className="pt-2 text-base">
                Senior Global Communication
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs leading-relaxed text-muted-foreground">
              Rigorous evaluation of lexical precision, diplomatic hedging in
              code reviews, executive top-down synthesis, corporate idioms, and
              high-signal STAR interview narratives.
            </CardContent>
          </Card>
        </section>

        {/* Core Engineering Pillars */}
        <section className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-border/60 bg-card/40 p-4">
            <Code2 className="h-4 w-4 text-primary" />
            <h2 className="mt-2.5 text-sm font-medium">
              Remote Work Simulator
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Interactive standups, PR review code defense, pair bug triage, and
              STAR/System Design mock interviews.
            </p>
          </div>

          <div className="rounded-xl border border-border/60 bg-card/40 p-4">
            <Layers className="h-4 w-4 text-primary" />
            <h2 className="mt-2.5 text-sm font-medium">Async Writing Lab</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              3-tier feedback on Slack updates, PR descriptions, Linear tickets,
              and mini-RFCs: minimal fix, senior rewrite, and key deltas.
            </p>
          </div>

          <div className="rounded-xl border border-border/60 bg-card/40 p-4">
            <Mic className="h-4 w-4 text-primary" />
            <h2 className="mt-2.5 text-sm font-medium">
              Voice &amp; Speaking Drills
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              45–60s timed speaking prompts with zero-cost browser STT/TTS,
              filler-word detection, and clean text fallback.
            </p>
          </div>

          <div className="rounded-xl border border-border/60 bg-card/40 p-4">
            <BrainCircuit className="h-4 w-4 text-primary" />
            <h2 className="mt-2.5 text-sm font-medium">
              Semantic Error Vault &amp; SRS
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Deduplicates recurring mistakes via canonical pattern keys and
              schedules active daily recall exercises.
            </p>
          </div>
        </section>

        <footer className="mt-16 flex flex-col items-center justify-between gap-3 border-t border-border/50 pt-6 text-xs text-muted-foreground sm:flex-row">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            <span>
              PostgreSQL Row Level Security • Server-Side Secret Redaction •
              Strict TypeScript
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Globe2 className="h-3.5 w-3.5" />
            <span>Built for engineers interviewing &amp; shipping worldwide</span>
          </div>
        </footer>
      </main>
    </div>
  );
}
