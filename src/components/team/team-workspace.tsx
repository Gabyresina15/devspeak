"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Building2,
  Loader2,
  LogOut,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import {
  computeCefrStepDelta,
  generateTeamReportCsv,
  type TeamReportPayload,
} from "@/lib/team/reporting";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

const SEAT_PRESETS = [2, 3, 5] as const;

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
  const [seatLimit, setSeatLimit] = React.useState<number>(5);
  const [inviteEmail, setInviteEmail] = React.useState("");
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

  async function handleInviteEmail(organizationId: string) {
    setErrorMsg(null);
    setBusyAction("invite");
    try {
      const res = await fetch("/api/team/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ organizationId, email: inviteEmail.trim() }),
      });
      const payload = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(payload.error ?? "Could not save invitation.");
        return;
      }
      setInviteEmail("");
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
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border/45 pb-5 print-hide">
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

        <div className="flex flex-wrap items-center gap-2 print-hide">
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
        <section className="grid gap-5 md:grid-cols-2 print-hide">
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
                    participantes del piloto que la organización verá el reporte
                    de avance descrito en la{" "}
                    <a
                      href="/privacy"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-primary hover:underline"
                    >
                      Política de Privacidad
                    </a>{" "}
                    (nivel, puntajes, actividad completada y si estuvieron
                    activos en la última semana), sin transcripciones ni emails.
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
                    participants that the organization will see the progress
                    report described in the{" "}
                    <a
                      href="/privacy?lang=en"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-primary hover:underline"
                    >
                      Privacy Policy
                    </a>{" "}
                    (level, scores, completed activity and whether they were
                    active in the last week), without transcripts or emails.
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
          <div className="print-report space-y-6">
            <section className="space-y-3 rounded-2xl border border-primary/30 bg-card/55 p-5 print:border-0 print:bg-white print:p-0">
              <p className="text-sm font-medium text-foreground">
                {activeReport.headline}
              </p>
              <p className="text-xs text-muted-foreground">
                Pilot {activeReport.organization.pilotStartsAt.slice(0, 10)} →{" "}
                {activeReport.organization.pilotEndsAt.slice(0, 10)}
                {activeReport.organization.pilotActive
                  ? ""
                  : " · ended, report is read-only"}
              </p>
              <div className="flex flex-wrap items-center gap-2 print-hide">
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
                      {copiedInvite ? "Link Copied" : "Copy Invite Link"}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={busyAction === "rotate"}
                      onClick={() =>
                        void handleRotateInviteCode(activeReport.organization.id)
                      }
                    >
                      Rotate code
                    </Button>
                  </>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleExportCsv(activeReport)}
                >
                  Export CSV
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => window.print()}
                >
                  Print / PDF
                </Button>
              </div>
              {activeReport.organization.pilotActive && (
                <form
                  className="flex flex-wrap items-end gap-2 print-hide"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void handleInviteEmail(activeReport.organization.id);
                  }}
                >
                  <div className="space-y-1">
                    <Label htmlFor="inviteEmail" className="text-xs">
                      Invite by email
                    </Label>
                    <Input
                      id="inviteEmail"
                      type="email"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      placeholder="dev@company.com"
                    />
                  </div>
                  <Button type="submit" size="sm" disabled={!inviteEmail.trim()}>
                    Save invitation
                  </Button>
                </form>
              )}
            </section>

            <section className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-border/60 p-4">
                <p className="text-xs text-muted-foreground">Team average</p>
                <p className="mt-1 font-mono text-2xl">
                  {activeReport.summary.avgCommunicationScore ?? "—"}
                </p>
                <p className="text-xs text-muted-foreground">
                  Based on {activeReport.summary.scoredSessionCount} scored
                  sessions
                </p>
              </div>
              <div className="rounded-xl border border-border/60 p-4">
                <p className="text-xs text-muted-foreground">Completed sessions</p>
                <p className="mt-1 font-mono text-2xl">
                  {activeReport.summary.totalCompletedSessions}
                </p>
              </div>
              <div className="rounded-xl border border-border/60 p-4">
                <p className="text-xs text-muted-foreground">CEFR distribution</p>
                <p className="mt-1 text-sm">
                  {activeReport.cefrDistribution
                    .map((row) => `${row.level}: ${row.count}`)
                    .join(" · ") || "—"}
                </p>
              </div>
            </section>

            <section className="overflow-x-auto rounded-xl border border-border/60">
              <table className="w-full min-w-[720px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border/50 text-[10px] uppercase tracking-wider text-muted-foreground">
                    <th className="px-3 py-2">Name</th>
                    <th className="px-3 py-2">Track / role</th>
                    <th className="px-3 py-2">CEFR</th>
                    <th className="px-3 py-2">Score</th>
                    <th className="px-3 py-2">Skills</th>
                    <th className="px-3 py-2">Completed</th>
                    <th className="px-3 py-2">Active 7d</th>
                    <th className="px-3 py-2 print-hide">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {activeReport.members.map((member) => {
                    const delta = computeCefrStepDelta(
                      member.initialCefr,
                      member.currentCefr
                    );
                    const canRemove =
                      member.orgRole !== "owner" &&
                      member.userId !== currentUserId;
                    const canTransfer =
                      activeReport.viewerRole === "owner" &&
                      member.userId !== currentUserId;
                    return (
                      <tr key={member.userId} className="border-b border-border/40">
                        <td className="px-3 py-2 font-medium">{member.displayName}</td>
                        <td className="px-3 py-2">
                          {member.track} · {member.orgRole}
                        </td>
                        <td className="px-3 py-2 font-mono">
                          {member.initialCefr ?? "—"} → {member.currentCefr ?? "—"}
                          {delta !== 0 ? ` (${delta > 0 ? "+" : ""}${delta})` : ""}
                        </td>
                        <td className="px-3 py-2 font-mono">
                          {member.avgScore ?? "—"}
                          {member.scoreStart !== null
                            ? ` · start ${member.scoreStart}`
                            : ""}
                          <div className="text-[10px] text-muted-foreground">
                            {member.scoredSessions} scored / {member.completedSessions} sessions
                          </div>
                        </td>
                        <td className="px-3 py-2 font-mono">
                          C {member.clarityScore ?? "—"} · G {member.grammarScore ?? "—"} · N{" "}
                          {member.naturalnessScore ?? "—"} · V {member.vocabularyScore ?? "—"}
                        </td>
                        <td className="px-3 py-2 font-mono">
                          {member.unitsCompleted} units · {member.listeningCompleted} listening ·{" "}
                          {member.examsCompleted} exams
                        </td>
                        <td className="px-3 py-2">
                          {member.activeLast7Days ? "Yes" : "No"}
                        </td>
                        <td className="px-3 py-2 print-hide">
                          {canTransfer && (
                            <button
                              type="button"
                              className="mr-2 text-[10px] text-primary"
                              onClick={() =>
                                void handleTransferOwnership(
                                  activeReport.organization.id,
                                  member.userId
                                )
                              }
                            >
                              Make owner
                            </button>
                          )}
                          {canRemove && (
                            <button
                              type="button"
                              className="text-[10px] text-red-300"
                              onClick={() =>
                                void handleRemoveOrLeave(
                                  activeReport.organization.id,
                                  member.userId
                                )
                              }
                            >
                              Remove
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </section>

            <section className="rounded-xl border border-border/60 p-4">
              <h2 className="text-sm font-semibold">Team improvement areas</h2>
              {activeReport.teamWeakAreasHidden ? (
                <p className="mt-2 text-xs text-muted-foreground">
                  Team improvement areas appear after at least 3 participants have
                  practice data.
                </p>
              ) : (
                <ul className="mt-2 list-disc pl-5 text-xs">
                  {activeReport.teamWeakAreas.map((area) => (
                    <li key={area.category}>
                      {area.category}: {area.count}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-xl border border-border/60 p-4">
              <h2 className="text-sm font-semibold">Invitations</h2>
              <ul className="mt-2 space-y-1 text-xs">
                {activeReport.invitations.length === 0 && (
                  <li className="text-muted-foreground">No invitations yet.</li>
                )}
                {activeReport.invitations.map((invite) => (
                  <li key={invite.id}>
                    {invite.status === "pending"
                      ? `Pending · ${invite.email}`
                      : `Accepted · ${invite.displayName}`}
                  </li>
                ))}
              </ul>
            </section>
          </div>
        )}

    </div>
  );
}
