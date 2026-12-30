"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Compass,
  Loader2,
  Save,
  Target,
  Volume2,
} from "lucide-react";
import type { CefrLevel, DevRole } from "@/types/database";
import { CEFR_LEVEL_META, DEV_ROLE_OPTIONS } from "@/lib/validations/domain";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { LEGAL_CHECKBOX_COPY } from "@/lib/legal/copy";

function DeleteAccountSection({ spanishSupport }: { spanishSupport: boolean }) {
  const router = useRouter();
  const copy = spanishSupport ? LEGAL_CHECKBOX_COPY.es : LEGAL_CHECKBOX_COPY.en;
  const [open, setOpen] = React.useState(false);
  const [confirmText, setConfirmText] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [err, setErr] = React.useState<string | null>(null);

  async function handleDelete() {
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation: confirmText }),
      });
      const payload = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErr(payload.error ?? "Could not delete the account.");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setErr("Network error. Nothing was deleted.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      id="delete-account"
      className="space-y-3 rounded-xl border border-red-500/25 bg-red-500/[0.04] p-4"
    >
      <div>
        <p className="text-sm font-medium text-red-200">Delete account &amp; data</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Permanently removes your profile, sessions, Error Vault, chunks and
          feedback. This cannot be undone. If you are the only owner or admin of
          a team that still has members, transfer ownership first.
        </p>
        <p className="mt-2 text-sm text-zinc-100">
          <a href="#delete-account" className="underline-offset-2 hover:underline">
            {copy.withdrawTransfer}
          </a>
        </p>
      </div>
      {!open ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setOpen(true)}
        >
          Delete my account
        </Button>
      ) : (
        <div className="space-y-2">
          <Label htmlFor="deleteConfirm" className="text-xs">
            Type <span className="font-mono">DELETE MY ACCOUNT</span> to confirm
          </Label>
          <Input
            id="deleteConfirm"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            autoComplete="off"
          />
          {err && (
            <p role="alert" className="text-xs text-red-300">
              {err}
            </p>
          )}
          <div className="flex gap-2">
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={busy || confirmText !== "DELETE MY ACCOUNT"}
              onClick={() => void handleDelete()}
            >
              {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Permanently delete
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setOpen(false);
                setConfirmText("");
                setErr(null);
              }}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

interface SettingsFormProps {
  initialDisplayName: string;
  initialDevRole: DevRole;
  initialSpanishSupport: boolean;
  initialTtsSpeed: number;
  initialWeeklyXpGoal: number;
  initialStudyTriggerIf?: string;
  initialStudyTriggerThen?: string;
  cefrLevel: CefrLevel;
  email: string;
}

const IF_THEN_PRESETS = [
  {
    label: "Morning Coffee Anchor",
    ifPart: "After I pour my morning coffee before opening Slack",
    thenPart: "I run my 10-minute DevSpeak mission (or 2-min rescue)",
  },
  {
    label: "Pre-Standup Warmup",
    ifPart: "15 minutes before our daily engineering standup",
    thenPart: "I complete 1 SRS review + 15s spoken shadowing",
  },
  {
    label: "End-of-Day Git Push",
    ifPart: "Right after pushing my final PR/commit of the workday",
    thenPart: "I practice 1 async or simulator scenario for 5 minutes",
  },
] as const;

const TTS_SPEED_OPTIONS = [0.75, 0.85, 1.0, 1.1, 1.2] as const;
const WEEKLY_XP_PRESETS = [
  { value: 150, label: "150 XP (Light)" },
  { value: 250, label: "250 XP (Standard)" },
  { value: 400, label: "400 XP (Intensive)" },
  { value: 600, label: "600 XP (Sprint)" },
] as const;

export function SettingsForm({
  initialDisplayName,
  initialDevRole,
  initialSpanishSupport,
  initialTtsSpeed,
  initialWeeklyXpGoal,
  initialStudyTriggerIf = "",
  initialStudyTriggerThen = "",
  cefrLevel,
  email,
}: SettingsFormProps) {
  const router = useRouter();
  const [displayName, setDisplayName] = React.useState(initialDisplayName);
  const [devRole, setDevRole] = React.useState<DevRole>(initialDevRole);
  const [spanishSupport, setSpanishSupport] = React.useState(
    initialSpanishSupport
  );
  const [ttsSpeed, setTtsSpeed] = React.useState<number>(initialTtsSpeed);
  const [weeklyXpGoal, setWeeklyXpGoal] =
    React.useState<number>(initialWeeklyXpGoal);
  const [studyTriggerIf, setStudyTriggerIf] = React.useState<string>(
    initialStudyTriggerIf
  );
  const [studyTriggerThen, setStudyTriggerThen] = React.useState<string>(
    initialStudyTriggerThen
  );
  const [saving, setSaving] = React.useState(false);
  const [savedNotice, setSavedNotice] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    setErrorMsg(null);

    try {
      const response = await fetch("/api/profile/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: displayName.trim() || "Developer",
          devRole,
          spanishSupportEnabled: spanishSupport,
          ttsSpeed,
          weeklyXpGoal,
          studyTriggerIf: studyTriggerIf.trim() || null,
          studyTriggerThen: studyTriggerThen.trim() || null,
        }),
      });

      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        setErrorMsg(payload.error ?? "Could not save settings.");
        return;
      }

      setSavedNotice(true);
      router.refresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Network error updating profile."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Profile &amp; Pedagogical Settings
        </h1>
        <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
          Adjust your developer track, Spanish scaffolding behavior, TTS voice
          pacing, or run a fresh CEFR progress assessment.
        </p>
        <p className="mt-2 flex flex-wrap gap-3 text-xs text-muted-foreground">
          <Link href="/privacy" className="hover:text-foreground">
            Política de Privacidad
          </Link>
          <Link href="/terms" className="hover:text-foreground">
            Términos y Condiciones
          </Link>
        </p>
      </div>

      <Card className="border-border/80 bg-card/85">
        <CardHeader className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <CardTitle className="text-base">
                Active CEFR Calibration
              </CardTitle>
              <Badge variant="indigo">{cefrLevel}</Badge>
            </div>
            <CardDescription className="mt-1 text-xs">
              {CEFR_LEVEL_META[cefrLevel].title} —{" "}
              {CEFR_LEVEL_META[cefrLevel].bandTitle}
            </CardDescription>
          </div>

          <Button asChild variant="outline" size="sm">
            <Link href="/onboarding">
              <Compass className="h-3.5 w-3.5" />
              Re-test / Update EF SET
            </Link>
          </Button>
        </CardHeader>
      </Card>

      <form onSubmit={handleSubmit}>
        <Card className="border-border/80 bg-card/85">
          <CardHeader>
            <CardTitle className="text-base">Training Preferences</CardTitle>
            <CardDescription className="text-xs">
              Signed in as <span className="font-mono">{email}</span>
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-6">
            {errorMsg && (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200">
                {errorMsg}
              </div>
            )}

            {savedNotice && (
              <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                <span>Preferences saved and synchronized across modules.</span>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="settingsDisplayName">Display Name</Label>
              <Input
                id="settingsDisplayName"
                maxLength={60}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label>Primary Engineering Track</Label>
              <div className="grid gap-2.5 sm:grid-cols-3">
                {DEV_ROLE_OPTIONS.map((opt) => {
                  const selected = devRole === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setDevRole(opt.value)}
                      className={`rounded-lg border p-3 text-left transition-all ${
                        selected
                          ? "border-primary bg-primary/10 ring-1 ring-primary/40"
                          : "border-border/70 bg-background/50 hover:border-border"
                      }`}
                    >
                      <span className="text-xs font-semibold">{opt.label}</span>
                      <p className="mt-1 text-[11px] leading-snug text-muted-foreground">
                        {opt.stackPreview}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-border/70 bg-background/50 p-4">
              <div className="space-y-0.5 pr-4">
                <p className="text-sm font-medium">
                  Spanish Scaffolding &amp; Support
                </p>
                <p className="text-xs text-muted-foreground">
                  Automatic for A1–A2 (provides Spanish explanations, sentence
                  starters, and bilingual keyword banks). Toggle off anytime for
                  full English immersion.
                </p>
              </div>
              <Switch
                checked={spanishSupport}
                onCheckedChange={setSpanishSupport}
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Volume2 className="h-4 w-4 text-primary" />
                <Label>TTS Voice Playback Speed</Label>
              </div>
              <div className="flex flex-wrap gap-2">
                {TTS_SPEED_OPTIONS.map((speed) => {
                  const active = Math.abs(ttsSpeed - speed) < 0.03;
                  return (
                    <button
                      key={speed}
                      type="button"
                      onClick={() => setTtsSpeed(speed)}
                      className={`rounded-md border px-3 py-1.5 font-mono text-xs transition-all ${
                        active
                          ? "border-primary bg-primary/15 text-primary"
                          : "border-border bg-background/50 text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {speed.toFixed(2)}x
                      {speed === 0.85 ? " (A1–A2)" : ""}
                      {speed === 1.0 ? " (Standard)" : ""}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Target className="h-4 w-4 text-primary" />
                <Label>Weekly XP Consistency Goal</Label>
              </div>
              <div className="flex flex-wrap gap-2">
                {WEEKLY_XP_PRESETS.map((preset) => {
                  const active = weeklyXpGoal === preset.value;
                  return (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => setWeeklyXpGoal(preset.value)}
                      className={`rounded-md border px-3 py-1.5 font-mono text-xs transition-all ${
                        active
                          ? "border-primary bg-primary/15 text-primary"
                          : "border-border bg-background/50 text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Gollwitzer Implementation Intentions (If -> Then Habit Trigger) */}
            <div className="space-y-3 rounded-lg border border-border/70 bg-background/45 p-4">
              <div>
                <p className="text-sm font-medium">
                  If → Then Habit Trigger (Implementation Intention)
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Behavioral studies (Gollwitzer, d=0.65) show anchoring study to
                  an existing daily cue more than doubles weekly consistency.
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {IF_THEN_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => {
                      setStudyTriggerIf(p.ifPart);
                      setStudyTriggerThen(p.thenPart);
                    }}
                    className="rounded border border-border/70 bg-card/60 px-2 py-1 font-mono text-[10px] text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
                  >
                    + {p.label}
                  </button>
                ))}
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="triggerIf" className="text-xs">
                    IF / AFTER (Daily Cue)
                  </Label>
                  <Input
                    id="triggerIf"
                    maxLength={160}
                    placeholder="e.g. After my 9:00 AM coffee before Slack..."
                    value={studyTriggerIf}
                    onChange={(e) => setStudyTriggerIf(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="triggerThen" className="text-xs">
                    THEN I WILL (Action)
                  </Label>
                  <Input
                    id="triggerThen"
                    maxLength={160}
                    placeholder="e.g. Run 10-min mission (or 2-min rescue)"
                    value={studyTriggerThen}
                    onChange={(e) => setStudyTriggerThen(e.target.value)}
                  />
                </div>
              </div>
            </div>
          </CardContent>

          <CardFooter className="justify-end border-t border-border/60 pt-4">
            <Button type="submit" disabled={saving}>
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Save Preferences
            </Button>
          </CardFooter>
        </Card>
      </form>

      <DeleteAccountSection spanishSupport={spanishSupport} />
    </div>
  );
}
