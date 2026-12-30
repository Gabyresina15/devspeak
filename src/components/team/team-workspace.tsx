"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Building2,
  Check,
  Copy,
  Download,
  Flame,
  Loader2,
  LogOut,
  Printer,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import {
  computeCefrStepDelta,
  generateTeamReportCsv,
  type TeamReportPayload,
} from "@/lib/team/reporting";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

export interface TeamMembershipOption {
  organizationId: string;
  name: string;
  role: "owner" | "admin" | "member";
}

interface TeamWorkspaceProps {
  currentUserId: string;
  memberships: TeamMembershipOption[];
  activeReport: TeamReportPayload | null;
  appOrigin: string;
  spanishSupport: boolean;
}

const SEAT_PRESETS = [5, 15, 30] as const;

export function TeamWorkspace({
  currentUserId,
  memberships,
  activeReport,
  appOrigin,
  spanishSupport,
}: TeamWorkspaceProps) {
  const router = useRouter();
  const es = spanishSupport;

  const [orgName, setOrgName] = React.useState("");
  const [seatLimit, setSeatLimit] = React.useState<number>(15);
  const [joinCodeInput, setJoinCodeInput] = React.useState("");
  const [busyAction, setBusyAction] = React.useState<string | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = React.useState(false);
  const [showCreateForm, setShowCreateForm] = React.useState(
    memberships.length === 0
  );
  const [orgAdminAccepted, setOrgAdminAccepted] = React.useState(false);

  async function handleCreateOrg(e: React.FormEvent) {
    e.preventDefault();
    if (orgName.trim().length < 2) return;
    if (!orgAdminAccepted) {
      setErrorMsg(
        es
          ? "Tenés que confirmar las facultades de la organización antes de crear el piloto."
          : "You must confirm organizational authority before creating the pilot."
      );
      return;
    }
    setErrorMsg(null);
    setBusyAction("create");
    try {
      const res = await fetch("/api/team/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: orgName.trim(),
          seatLimit,
          orgAdminAccepted: true,
        }),
      });
      const payload = (await res.json()) as {
        organization?: { out_id?: string };
        error?: string;
      };
      if (!res.ok) {
        setErrorMsg(payload.error ?? "Could not create workspace.");
        return;
      }
      setOrgName("");
      setOrgAdminAccepted(false);
      setShowCreateForm(false);
      const createdId = payload.organization?.out_id;
      if (createdId) {
        router.push(`/team?org=${encodeURIComponent(createdId)}`);
      }
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Network error.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleJoinOrg(e: React.FormEvent) {
    e.preventDefault();
    if (joinCodeInput.trim().length < 6) return;
    setErrorMsg(null);
    setBusyAction("join");
    try {
      const res = await fetch("/api/team/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inviteCode: joinCodeInput.trim() }),
      });
      const payload = (await res.json()) as {
        membership?: { out_organization_id?: string };
        error?: string;
      };
      if (!res.ok) {
        setErrorMsg(payload.error ?? "Could not join workspace.");
        return;
      }
      setJoinCodeInput("");
      const joinedId = payload.membership?.out_organization_id;
      if (joinedId) {
        router.push(`/team?org=${encodeURIComponent(joinedId)}`);
      }
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Network error.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRotateInviteCode(organizationId: string) {
    setErrorMsg(null);
    setBusyAction("rotate");
    try {
      const res = await fetch("/api/team/invite/rotate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ organizationId }),
      });
      const payload = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(payload.error ?? "Could not rotate invite code.");
        return;
      }
      router.refresh();
    } finally {
      setBusyAction(null);
    }
  }

  async function handleTransferOwnership(
    organizationId: string,
    newOwnerId: string
  ) {
    setErrorMsg(null);
    setBusyAction(`transfer:${newOwnerId}`);
    try {
      const res = await fetch("/api/team/ownership/transfer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ organizationId, newOwnerId }),
      });
      const payload = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(payload.error ?? "Could not transfer ownership.");
        return;
      }
      router.refresh();
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRemoveOrLeave(
    organizationId: string,
    targetUserId: string
  ) {
    setErrorMsg(null);
    setBusyAction(`remove:${targetUserId}`);
    try {
      const res = await fetch("/api/team/member/remove", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ organizationId, targetUserId }),
      });
      const payload = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(payload.error ?? "Could not update membership.");
        return;
      }
      router.push("/team");
      router.refresh();
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCopyInviteLink(inviteCode: string) {
    const url = `${appOrigin}/join/${inviteCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedInvite(true);
      window.setTimeout(() => setCopiedInvite(false), 2000);
    } catch {
      // Clipboard blocked in restricted browser
    }
  }

  function handleExportCsv(report: TeamReportPayload) {
    const csv = generateTeamReportCsv(report);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `devspeak-team-report-${report.organization.slug}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border/45 pb-5">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-primary">
            <Building2 className="h-3.5 w-3.5" />
            DevSpeak for Teams (B2B)
          </span>
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
            {activeReport
              ? activeReport.organization.name
              : es
                ? "Espacios de Equipo para Empresas de Software"
                : "Engineering Team Workspaces"}
          </h1>
          <p className="max-w-2xl text-xs text-muted-foreground sm:text-sm">
            {es
              ? "Medí el avance real de inglés técnico (CEFR A1 → C2) de tus developers con reportes exportables para CTO y RRHH, sin exponer sus chats privados."
              : "Track real technical English progression (CEFR A1 → C2) across your engineering team with exportable CTO & HR executive reports while keeping individual practice transcripts private."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          {memberships.length > 1 && (
            <select
              aria-label="Switch organization"
              value={activeReport?.organization.id ?? ""}
              onChange={(e) =>
                router.push(`/team?org=${encodeURIComponent(e.target.value)}`)
              }
              className="h-8 rounded-md border border-border bg-card px-2.5 text-xs text-foreground"
            >
              {memberships.map((m) => (
                <option key={m.organizationId} value={m.organizationId}>
                  {m.name} ({m.role})
                </option>
              ))}
            </select>
          )}

          {memberships.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowCreateForm((prev) => !prev)}
            >
              <UserPlus className="h-3.5 w-3.5" />
              {showCreateForm
                ? es
                  ? "Cerrar"
                  : "Close"
                : es
                  ? "Crear / Unirme"
                  : "New / Join Team"}
            </Button>
          )}
        </div>
      </header>

      {errorMsg && (
        <p className="flex items-center gap-1.5 text-xs text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
          <span>{errorMsg}</span>
        </p>
      )}

      {/* Create or Join Team Panel */}
      {(showCreateForm || !activeReport) && (
        <section className="grid gap-5 md:grid-cols-2 print:hidden">
          <form
            onSubmit={handleCreateOrg}
            className="space-y-4 rounded-2xl border border-primary/30 bg-card/55 p-5"
          >
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-foreground">
                {es
                  ? "Crear espacio de empresa (Piloto CTO / RRHH)"
                  : "Create Company Workspace (CTO / HR Pilot)"}
              </h2>
              <p className="text-xs text-muted-foreground">
                {es
                  ? "Generá un link de invitación para tu equipo y obtené reportes de nivel CEFR, constancia semanal y exámenes aprobados."
                  : "Generate a team invite link in 10 seconds and track CEFR gains, weekly adoption, and certified exam passes."}
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="orgName" className="text-xs">
                {es ? "Nombre de la empresa o equipo" : "Company or Team Name"}
              </Label>
              <Input
                id="orgName"
                required
                minLength={2}
                maxLength={80}
                placeholder="e.g. Acme Nearshore Engineering"
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">
                {es ? "Cupo inicial de licencias (Piloto)" : "Pilot Seat Limit"}
              </Label>
              <div className="flex gap-2">
                {SEAT_PRESETS.map((seats) => (
                  <button
                    key={seats}
                    type="button"
                    onClick={() => setSeatLimit(seats)}
                    className={cn(
                      "rounded-md border px-3 py-1.5 font-mono text-xs transition-colors",
                      seatLimit === seats
                        ? "border-primary bg-primary/15 text-primary"
                        : "border-border/70 text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {seats} devs
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-border"
                checked={orgAdminAccepted}
                onChange={(event) => setOrgAdminAccepted(event.target.checked)}
              />
              <span>
                {es ? (
                  <>
                    Declaro que tengo facultades para aceptar los{" "}
                    <a
                      href="/terms"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-primary hover:underline"
                    >
                      Términos y Condiciones
                    </a>{" "}
                    en nombre de mi organización y que informaré a los
                    participantes del piloto que la organización verá su nombre
                    visible y sus puntajes agregados.
                  </>
                ) : (
                  <>
                    I confirm that I am authorized to accept the{" "}
                    <a
                      href="/terms?lang=en"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-primary hover:underline"
                    >
                      Terms and Conditions
                    </a>{" "}
                    on behalf of my organization, and that I will inform pilot
                    participants that the organization will see their display
                    name and aggregated scores.
                  </>
                )}
              </span>
            </label>

            <Button
              type="submit"
              size="sm"
              disabled={
                busyAction !== null ||
                orgName.trim().length < 2 ||
                !orgAdminAccepted
              }
            >
              {busyAction === "create" && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              )}
              {es ? "Crear Espacio de Equipo" : "Create Team Workspace"}
            </Button>
          </form>

          <form
            onSubmit={handleJoinOrg}
            className="space-y-4 rounded-2xl border border-border/70 bg-card/40 p-5"
          >
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-foreground">
                {es
                  ? "Unirme al equipo de mi empresa"
                  : "Join Your Company Workspace"}
              </h2>
              <p className="text-xs text-muted-foreground">
                {es
                  ? "Ingresá el código de 10 caracteres que te pasó tu Tech Lead o RRHH. Tus prácticas y errores siguen siendo privados."
                  : "Paste the 10-character invite code shared by your Tech Lead or HR. Your raw chat turns stay private."}
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="inviteCode" className="text-xs">
                {es ? "Código de invitación" : "Team Invite Code"}
              </Label>
              <Input
                id="inviteCode"
                required
                minLength={6}
                maxLength={32}
                placeholder="e.g. A1B2C3D4E5"
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                className="font-mono uppercase"
              />
            </div>

            <Button
              type="submit"
              variant="outline"
              size="sm"
              disabled={busyAction !== null || joinCodeInput.trim().length < 6}
            >
              {busyAction === "join" && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              )}
              {es ? "Unirme al Equipo" : "Join Team"}
            </Button>
          </form>
        </section>
      )}

      {/* ACTIVE WORKSPACE VIEW */}
      {activeReport && activeReport.viewerRole === "member" && (
        <section className="space-y-4 rounded-2xl border border-border/70 bg-card/45 p-6 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <span className="font-mono text-[11px] uppercase text-emerald-300">
                Active Team Member • {activeReport.organization.memberCount}/
                {activeReport.organization.seatLimit} seats
              </span>
              <h2 className="text-base font-semibold text-foreground">
                {activeReport.organization.name}
              </h2>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busyAction !== null}
              onClick={() =>
                void handleRemoveOrLeave(
                  activeReport.organization.id,
                  currentUserId
                )
              }
            >
              <LogOut className="h-3.5 w-3.5" />
              {es ? "Salir del equipo" : "Leave Team"}
            </Button>
          </div>

          <p className="flex items-start gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/[0.05] p-3 text-emerald-100/90">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <span>
              {es
                ? "Tu privacidad está protegida: tu CTO / RRHH solo ve tu nivel CEFR, constancia semanal y puntajes globales — nunca tus chats ni tus errores literales."
                : "Your privacy is protected: managers only see CEFR progression, weekly activity, and aggregate skill scores—never your raw chat turns or private mistakes."}
            </span>
          </p>
        </section>
      )}

      {/* CTO / HR EXECUTIVE REPORT DASHBOARD */}
      {activeReport &&
        (activeReport.viewerRole === "owner" ||
          activeReport.viewerRole === "admin") &&
        activeReport.summary && (
          <div className="space-y-8">
            {/* Invite & Export Executive Bar */}
            <section className="flex flex-col justify-between gap-4 rounded-2xl border border-primary/30 bg-card/55 p-5 lg:flex-row lg:items-center print:hidden">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                  <span className="rounded bg-primary/15 px-2 py-0.5 font-semibold uppercase text-primary">
                    {activeReport.organization.planTier}
                  </span>
                  <span className="text-muted-foreground">
                    {activeReport.organization.memberCount}/
                    {activeReport.organization.seatLimit} seats active
                  </span>
                  {activeReport.organization.inviteCode && (
                    <span className="text-foreground">
                      • Code:{" "}
                      <strong>{activeReport.organization.inviteCode}</strong>
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  {es
                    ? "Compartí el link en Slack/WhatsApp para sumar developers al instante:"
                    : "Share this invite link on Slack to onboard engineers in 1 click:"}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {activeReport.organization.inviteCode && (
                  <>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() =>
                        void handleCopyInviteLink(
                          activeReport.organization.inviteCode!
                        )
                      }
                    >
                      {copiedInvite ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      {copiedInvite
                        ? es
                          ? "Link copiado"
                          : "Link Copied"
                        : es
                          ? "Copiar link de invitación"
                          : "Copy Invite Link"}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      title="Rotate invite code"
                      disabled={busyAction === "rotate"}
                      onClick={() =>
                        void handleRotateInviteCode(
                          activeReport.organization.id
                        )
                      }
                    >
                      <RefreshCw
                        className={cn(
                          "h-3.5 w-3.5",
                          busyAction === "rotate" && "animate-spin"
                        )}
                      />
                    </Button>
                  </>
                )}

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleExportCsv(activeReport)}
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => window.print()}
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print / PDF
                </Button>
              </div>
            </section>

            {/* Privacy Guarantee Line */}
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>
                {es
                  ? "Reporte CTO / RRHH con privacidad garantizada: muestra evolución CEFR, consistencia y desempeño sin exponer transcripciones privadas del equipo."
                  : "Privacy-first CTO & HR report: tracks CEFR progression, weekly consistency, and exam readiness without exposing private learner transcripts."}
              </span>
            </p>

            {/* 4-Metric Executive Strip */}
            <section className="grid grid-cols-2 gap-y-5 border-y border-border/45 py-5 sm:grid-cols-4 sm:gap-y-0 sm:divide-x sm:divide-border/45">
              <div className="pr-4 sm:px-5 sm:first:pl-0">
                <span className="text-[11px] font-medium text-muted-foreground">
                  {es ? "Activos (7 días)" : "Active Devs (7d)"}
                </span>
                <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
                  {activeReport.summary.activeMembers7d}/
                  {activeReport.organization.memberCount}
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-emerald-300">
                  {activeReport.summary.weeklyAdoptionPercent}% weekly adoption
                </p>
              </div>

              <div className="pl-4 sm:px-5">
                <span className="text-[11px] font-medium text-muted-foreground">
                  {es ? "Puntaje promedio" : "Team Avg Score"}
                </span>
                <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-primary">
                  {activeReport.summary.avgCommunicationScore !== null
                    ? `${activeReport.summary.avgCommunicationScore}/100`
                    : "—"}
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                  4-skill communication avg
                </p>
              </div>

              <div className="pr-4 sm:px-5">
                <span className="text-[11px] font-medium text-muted-foreground">
                  {es ? "Ascensos CEFR" : "CEFR Promotions"}
                </span>
                <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-emerald-300">
                  {activeReport.summary.totalExamPasses}
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                  official non-compensatory
                </p>
              </div>

              <div className="pl-4 sm:px-5 sm:last:pr-0">
                <span className="text-[11px] font-medium text-muted-foreground">
                  {es ? "Sesiones totales" : "Completed Sessions"}
                </span>
                <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
                  {activeReport.summary.totalCompletedSessions}
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                  standups, PRs, async &amp; voice
                </p>
              </div>
            </section>

            {/* CEFR Cohort Breakdown */}
            <section className="space-y-3">
              <h2 className="text-sm font-semibold">
                {es
                  ? "Distribución de Nivel CEFR del Equipo"
                  : "Team CEFR Level Distribution"}
              </h2>
              <div className="flex flex-wrap gap-2">
                {activeReport.cefrDistribution.map((item) => (
                  <div
                    key={item.level}
                    className="flex items-center gap-2 rounded-lg border border-border/60 bg-card/40 px-3 py-1.5 font-mono text-xs"
                  >
                    <span className="font-semibold text-primary">
                      CEFR {item.level}
                    </span>
                    <span className="text-muted-foreground">
                      {item.count} dev{item.count === 1 ? "" : "s"}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            {/* Developer Progress Roster Table */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-semibold">
                  <Users className="h-4 w-4 text-primary" />
                  {es
                    ? `Progreso por Developer (${activeReport.members.length})`
                    : `Engineer Progress Roster (${activeReport.members.length})`}
                </h2>
              </div>

              <div className="overflow-x-auto rounded-xl border border-border/60 bg-card/35">
                <table className="w-full min-w-[740px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-border/50 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                      <th className="px-4 py-3">Engineer</th>
                      <th className="px-4 py-3">CEFR Progress</th>
                      <th className="px-4 py-3">Consistency (14d)</th>
                      <th className="px-4 py-3">Output &amp; Score</th>
                      <th className="px-4 py-3">Path &amp; Calls</th>
                      <th className="px-4 py-3">Weekly Goal</th>
                      <th className="px-4 py-3 text-right print:hidden">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/40">
                    {activeReport.members.map((member) => {
                      const delta = computeCefrStepDelta(
                        member.initialCefr,
                        member.currentCefr
                      );
                      const weeklyPct = Math.min(
                        100,
                        Math.round(
                          (member.weeklyXp /
                            Math.max(1, member.weeklyXpGoal)) *
                            100
                        )
                      );
                      const canRemove =
                        member.orgRole !== "owner" &&
                        member.userId !== currentUserId;
                      const canTransfer =
                        activeReport.viewerRole === "owner" &&
                        member.userId !== currentUserId;

                      return (
                        <tr
                          key={member.userId}
                          className="transition-colors hover:bg-white/[0.02]"
                        >
                          <td className="px-4 py-3.5">
                            <p className="font-medium text-foreground">
                              {member.displayName}
                            </p>
                            <p className="font-mono text-[10px] text-muted-foreground">
                              {member.devRole} • {member.orgRole}
                            </p>
                          </td>

                          <td className="px-4 py-3.5 font-mono">
                            <div className="flex items-center gap-1.5">
                              <span className="text-muted-foreground">
                                {member.initialCefr ?? "—"}
                              </span>
                              <span className="text-muted-foreground">→</span>
                              <span className="font-semibold text-primary">
                                {member.currentCefr ?? "—"}
                              </span>
                              {delta > 0 && (
                                <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                                  +{delta}
                                </span>
                              )}
                            </div>
                            {member.cefrLevelSource === "self_reported_ef_set" && (
                              <p className="mt-0.5 text-[10px] text-amber-300/90">
                                Self-reported (EF SET)
                              </p>
                            )}
                            {member.cefrLevelSource === "verified_exam" && (
                              <p className="mt-0.5 text-[10px] text-emerald-300/90">
                                Verified 4-skill exam
                              </p>
                            )}
                            {member.examsPassed > 0 && (
                              <p className="mt-0.5 text-[10px] text-emerald-300">
                                {member.examsPassed} certified exam
                                {member.examsPassed === 1 ? "" : "s"}
                              </p>
                            )}
                          </td>

                          <td className="px-4 py-3.5 font-mono">
                            <div className="flex items-center gap-1.5">
                              <Flame className="h-3.5 w-3.5 text-amber-400" />
                              <span className="text-foreground">
                                {member.currentStreak}d
                              </span>
                              <span className="text-muted-foreground">
                                • {member.activeDays14d}/14d
                              </span>
                            </div>
                            <p className="mt-0.5 text-[10px] text-muted-foreground">
                              Last: {member.lastPracticeDate ?? "never"}
                            </p>
                          </td>

                          <td className="px-4 py-3.5 font-mono">
                            <p className="text-foreground">
                              {member.avgScore !== null
                                ? `${member.avgScore}/100`
                                : "—"}
                            </p>
                            <p className="text-[10px] text-muted-foreground">
                              {member.completedSessions} sessions
                            </p>
                          </td>

                          <td className="px-4 py-3.5 font-mono text-muted-foreground">
                            <p>{member.learnUnitsDone}/16 units</p>
                            <p className="text-[10px]">
                              {member.listeningCallsPassed}/6 calls
                            </p>
                          </td>

                          <td className="w-36 px-4 py-3.5">
                            <div className="mb-1 flex justify-between font-mono text-[10px] text-muted-foreground">
                              <span>
                                {member.weeklyXp}/{member.weeklyXpGoal}
                              </span>
                              <span>{weeklyPct}%</span>
                            </div>
                            <Progress value={weeklyPct} className="h-1.5" />
                          </td>

                          <td className="px-4 py-3.5 text-right print:hidden">
                            <div className="flex items-center justify-end gap-1">
                              {canTransfer && (
                                <button
                                  type="button"
                                  title="Transfer ownership"
                                  disabled={
                                    busyAction === `transfer:${member.userId}`
                                  }
                                  onClick={() =>
                                    void handleTransferOwnership(
                                      activeReport.organization.id,
                                      member.userId
                                    )
                                  }
                                  className="rounded px-2 py-1 text-[10px] text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary"
                                >
                                  Make owner
                                </button>
                              )}
                              {canRemove && (
                                <button
                                  type="button"
                                  title="Remove member"
                                  disabled={
                                    busyAction === `remove:${member.userId}`
                                  }
                                  onClick={() =>
                                    void handleRemoveOrLeave(
                                      activeReport.organization.id,
                                      member.userId
                                    )
                                  }
                                  className="rounded p-1.5 text-muted-foreground transition-colors hover:bg-red-500/10 hover:text-red-300"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}
    </div>
  );
}
