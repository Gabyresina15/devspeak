"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Loader2,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export function JoinTeamCard({ inviteCode }: { inviteCode: string }) {
  const router = useRouter();
  const [joining, setJoining] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  async function handleAcceptInvite() {
    setErrorMsg(null);
    setJoining(true);
    try {
      const res = await fetch("/api/team/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inviteCode }),
      });
      const payload = (await res.json()) as {
        membership?: { out_organization_id?: string };
        error?: string;
      };
      if (!res.ok) {
        setErrorMsg(payload.error ?? "Invite code is invalid or full.");
        return;
      }
      const orgId = payload.membership?.out_organization_id;
      router.push(orgId ? `/team?org=${encodeURIComponent(orgId)}` : "/team");
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Network error.");
    } finally {
      setJoining(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-md space-y-6 rounded-2xl border border-primary/35 bg-card/85 p-7 shadow-2xl">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <div className="flex h-7 w-7 items-center justify-center rounded-md border border-primary/35 bg-primary/15 text-primary">
            <Terminal className="h-3.5 w-3.5" />
          </div>
          <span>DevSpeak for Teams</span>
        </div>

        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-primary">
            <Building2 className="h-3.5 w-3.5" />
            Team Workspace Invitation
          </span>
          <h1 className="text-xl font-semibold tracking-tight">
            Join Your Engineering Team
          </h1>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Accepting invite code{" "}
            <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-foreground">
              {inviteCode}
            </code>{" "}
            links your CEFR progress metrics to your company&apos;s workspace.
          </p>
        </div>

        <div className="flex items-start gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] p-3.5 text-xs text-emerald-100/90">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <span>
            Privacy-first guarantee: managers see CEFR progress, active days,
            and exam passes—never your private chat turns or literal mistakes.
          </span>
        </div>

        {errorMsg && (
          <p className="flex items-center gap-1.5 text-xs text-red-300">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
            <span>{errorMsg}</span>
          </p>
        )}

        <div className="flex flex-col gap-2">
          <Button
            type="button"
            disabled={joining}
            onClick={() => void handleAcceptInvite()}
          >
            {joining ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Joining Workspace...
              </>
            ) : (
              <>
                Accept &amp; Join Team
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </Button>
          <Button asChild variant="ghost" size="sm">
            <Link href="/dashboard">Return to Dashboard</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
