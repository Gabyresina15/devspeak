"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Award,
  BookOpen,
  BrainCircuit,
  Building2,
  Code2,
  Flame,
  Headphones,
  Home,
  Layers,
  LayoutDashboard,
  LogOut,
  Mic,
  Search,
  Settings,
  ShieldCheck,
  Terminal,
  User,
} from "lucide-react";
import type { CefrLevel } from "@/types/database";
import { Progress } from "@/components/ui/progress";
import { CommandPalette } from "@/components/layout/command-palette";
import { FeedbackButton } from "@/components/feedback/feedback-dialog";
import { cn } from "@/lib/utils";
import { STREAK_EVENT, WEEKLY_XP_EVENT } from "@/lib/engagement/xp-events";

interface WorkspaceNavProps {
  displayName: string;
  email: string;
  cefrLevel: CefrLevel;
  spanishSupport?: boolean;
  dueCount: number;
  currentStreak: number;
  streakFreezeAvailable: boolean;
  weeklyXp: number;
  weeklyXpGoal: number;
  isFounder?: boolean;
}

interface NavModuleItem {
  href: string;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeText?: string;
  badgeTitle?: string;
}

interface NavSectionGroup {
  heading: string;
  items: NavModuleItem[];
}

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((p) => p.length > 0);
  if (parts.length === 0) return "DV";
  if (parts.length === 1) return (parts[0] ?? "DV").slice(0, 2).toUpperCase();
  return `${parts[0]?.[0] ?? "D"}${parts[1]?.[0] ?? "V"}`.toUpperCase();
}

export function WorkspaceNav({
  displayName,
  email,
  cefrLevel,
  spanishSupport = false,
  dueCount,
  currentStreak,
  streakFreezeAvailable,
  weeklyXp,
  weeklyXpGoal,
  isFounder = false,
}: WorkspaceNavProps) {
  const pathname = usePathname();
  const [commandOpen, setCommandOpen] = React.useState(false);
  const [weeklyXpOverride, setWeeklyXpOverride] = React.useState<{
    base: number;
    value: number;
  } | null>(null);
  const liveWeeklyXp =
    weeklyXpOverride && weeklyXpOverride.base === weeklyXp
      ? weeklyXpOverride.value
      : weeklyXp;
  const [streakOverride, setStreakOverride] = React.useState<{
    base: number;
    value: number;
  } | null>(null);
  const liveStreak =
    streakOverride && streakOverride.base === currentStreak
      ? streakOverride.value
      : currentStreak;

  React.useEffect(() => {
    function onWeeklyXp(event: Event) {
      const next = (event as CustomEvent<number>).detail;
      if (typeof next === "number" && Number.isFinite(next)) {
        setWeeklyXpOverride({ base: weeklyXp, value: next });
      }
    }
    function onStreak(event: Event) {
      const next = (event as CustomEvent<number>).detail;
      if (typeof next === "number" && Number.isFinite(next)) {
        setStreakOverride({ base: currentStreak, value: next });
      }
    }
    window.addEventListener(WEEKLY_XP_EVENT, onWeeklyXp);
    window.addEventListener(STREAK_EVENT, onStreak);
    return () => {
      window.removeEventListener(WEEKLY_XP_EVENT, onWeeklyXp);
      window.removeEventListener(STREAK_EVENT, onStreak);
    };
  }, [weeklyXp, currentStreak]);

  const es = spanishSupport || cefrLevel === "A1" || cefrLevel === "A2";
  // Cap visible badge at "5+" to avoid "22 overdue" overwhelm (reviews run in 5-card rounds)
  const reviewBadge =
    dueCount > 5 ? "5+" : dueCount > 0 ? String(dueCount) : undefined;
  const reviewBadgeTitle =
    dueCount > 5
      ? es
        ? `Ronda rápida de 5 lista (${dueCount} guardados en total)`
        : `5-card quick round ready (${dueCount} total due)`
      : undefined;

  const navGroups: NavSectionGroup[] = [
    {
      heading: es ? "Tu camino" : "Your path",
      items: [
        {
          href: "/dashboard",
          label: es ? "Inicio (Hoy)" : "Today",
          shortLabel: es ? "Hoy" : "Today",
          icon: LayoutDashboard,
        },
        {
          href: "/learn",
          label: es ? "Aprender" : "Learn",
          shortLabel: es ? "Aprender" : "Learn",
          icon: BookOpen,
        },
        {
          href: "/vault",
          label: es ? "Repasar" : "Review",
          shortLabel: es ? "Repasar" : "Review",
          icon: BrainCircuit,
          badgeText: reviewBadge,
          badgeTitle: reviewBadgeTitle,
        },
      ],
    },
    {
      heading: es ? "Práctica libre" : "Practice labs",
      items: [
        {
          href: "/simulator",
          label: es ? "Simulador" : "Simulator",
          shortLabel: "Sim",
          icon: Code2,
        },
        {
          href: "/listening",
          label: es ? "Oído" : "Listening",
          shortLabel: es ? "Oído" : "Listen",
          icon: Headphones,
        },
        {
          href: "/async-lab",
          label: es ? "Escribir" : "Writing",
          shortLabel: es ? "Escribir" : "Write",
          icon: Layers,
        },
        {
          href: "/speaking",
          label: es ? "Hablar" : "Speaking",
          shortLabel: es ? "Hablar" : "Speak",
          icon: Mic,
        },
      ],
    },
    {
      heading: es ? "Nivel y Equipos" : "Certification & Teams",
      items: [
        {
          href: "/exam",
          label: es ? "Subir de Nivel" : "Level Exam",
          shortLabel: es ? "Nivel" : "Exam",
          icon: Award,
        },
        {
          href: "/team",
          label: es ? "Equipos (B2B)" : "Teams (B2B)",
          shortLabel: "Teams",
          icon: Building2,
        },
      ],
    },
  ];

  const mobileTabs: NavModuleItem[] = [
    navGroups[0]!.items[0]!, // Today
    navGroups[0]!.items[1]!, // Learn
    navGroups[1]!.items[1]!, // Listening
    navGroups[1]!.items[0]!, // Simulator
    navGroups[0]!.items[2]!, // Review
  ];

  const isRouteActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  const weeklyProgressPct = Math.min(
    100,
    Math.round((liveWeeklyXp / Math.max(1, weeklyXpGoal)) * 100)
  );
  const initials = getInitials(displayName);

  const freezeTooltip = streakFreezeAvailable
    ? es
      ? "Protector semanal activo: si un día no podés entrar, tu racha no se pierde."
      : "Weekly Streak Freeze armed: protects your streak automatically if you miss 1 day."
    : es
      ? "Protector semanal usado esta semana — se renueva el lunes."
      : "Weekly Streak Freeze used this week — replenishes Monday.";

  return (
    <>
      <CommandPalette open={commandOpen} onOpenChange={setCommandOpen} />

      {/* DESKTOP SLIM LEFT SIDEBAR (3 clean groups — zero Hick's Law clutter) */}
      <aside
        aria-label="Workspace Sidebar"
        className="hidden md:fixed md:inset-y-0 md:left-0 md:z-30 md:flex md:w-60 md:flex-col md:border-r md:border-border/45 md:bg-zinc-950/75 md:backdrop-blur-md print-hide"
      >
        {/* Top Brand + Discreet Home Link */}
        <div className="flex h-14 items-center justify-between px-4">
          <Link
            href="/dashboard"
            className="flex items-center gap-2 text-sm font-semibold tracking-tight text-foreground transition-opacity hover:opacity-90"
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-md border border-primary/30 bg-primary/15 text-primary">
              <Terminal className="h-3.5 w-3.5" />
            </div>
            <span>DevSpeak</span>
          </Link>

          <Link
            href="/"
            title={es ? "Ir a la página pública" : "Public Home & Live Preview"}
            className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-white/[0.06] hover:text-foreground"
          >
            <Home className="h-3.5 w-3.5" />
            <span className="sr-only">Home</span>
          </Link>
        </div>

        {/* Discreet Cmd+K Trigger */}
        <div className="px-3 pb-2">
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            className="flex h-8 w-full items-center justify-between rounded-lg border border-border/50 bg-white/[0.02] px-2.5 text-xs text-muted-foreground transition-colors hover:border-border hover:bg-white/[0.05] hover:text-foreground"
          >
            <span className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5" />
              <span>{es ? "Buscar módulo..." : "Jump to..."}</span>
            </span>
            <kbd className="rounded border border-border/60 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px]">
              Ctrl K
            </kbd>
          </button>
        </div>

        {/* Grouped Navigation (3 clear tiers) */}
        <nav
          aria-label="Primary Workspace Modules"
          className="flex-1 space-y-4 overflow-y-auto px-3 py-2"
        >
          {navGroups.map((group) => (
            <div key={group.heading} className="space-y-0.5">
              <p className="px-2.5 pb-1 font-mono text-[10px] font-medium uppercase tracking-wider text-muted-foreground/70">
                {group.heading}
              </p>
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isRouteActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-center justify-between rounded-lg px-2.5 py-1.5 text-[13px] transition-colors",
                      active
                        ? "bg-white/[0.08] font-medium text-foreground"
                        : "text-muted-foreground hover:bg-white/[0.04] hover:text-foreground"
                    )}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0",
                          active ? "text-primary" : "text-muted-foreground"
                        )}
                      />
                      <span>{item.label}</span>
                    </span>

                    {item.badgeText && (
                      <span
                        title={item.badgeTitle}
                        className="rounded-full bg-primary/15 px-1.5 py-0.5 font-mono text-[10px] font-medium tabular-nums text-primary"
                      >
                        {item.badgeText}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="space-y-1 px-3 pb-1">
          {isFounder && (
            <Link
              href="/founder"
              className={cn(
                "flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs transition-colors",
                isRouteActive("/founder")
                  ? "bg-emerald-500/15 font-medium text-emerald-300"
                  : "text-muted-foreground hover:bg-white/[0.04] hover:text-foreground"
              )}
            >
              <Activity className="h-3.5 w-3.5 text-emerald-400" />
              <span>Founder Pulse</span>
            </Link>
          )}
          <FeedbackButton />
        </div>

        {/* Compact Sidebar Footer */}
        <div className="mt-auto space-y-3 border-t border-border/40 p-3.5 text-xs">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span
                title={freezeTooltip}
                className="inline-flex items-center gap-1.5 font-mono tabular-nums text-foreground"
              >
                <Flame
                  className={cn(
                    "h-3.5 w-3.5",
                    liveStreak > 0
                      ? "text-amber-400"
                      : "text-muted-foreground"
                  )}
                />
                {liveStreak}d
                <ShieldCheck
                  className={cn(
                    "h-3.5 w-3.5",
                    streakFreezeAvailable
                      ? "text-emerald-400"
                      : "text-muted-foreground/40"
                  )}
                />
              </span>

              <Link
                href="/exam"
                title={
                  es
                    ? "Ver requisitos para subir de nivel"
                    : "Official CEFR Level-Up Mastery Exam"
                }
                className="rounded border border-primary/30 bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-primary transition-colors hover:border-primary/60 hover:bg-primary/20"
              >
                {es ? `Nivel ${cefrLevel}` : `CEFR ${cefrLevel}`}
              </Link>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span>{es ? "Meta semanal" : "Weekly XP"}</span>
                <span className="font-mono tabular-nums">
                  {liveWeeklyXp}/{weeklyXpGoal}
                </span>
              </div>
              <Progress value={weeklyProgressPct} className="h-1.5" />
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-border/40 pt-2.5">
            <Link
              href="/profile"
              title={email}
              className={cn(
                "flex min-w-0 items-center gap-2 rounded-md py-1 pr-2 transition-colors hover:text-foreground",
                isRouteActive("/profile")
                  ? "font-medium text-foreground"
                  : "text-muted-foreground"
              )}
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/15 font-mono text-[10px] font-semibold text-primary">
                {initials}
              </span>
              <span className="truncate text-xs">{displayName}</span>
            </Link>

            <div className="flex shrink-0 items-center gap-0.5">
              <Link
                href="/settings"
                title={es ? "Preferencias" : "Training Preferences"}
                className={cn(
                  "rounded-md p-1.5 transition-colors hover:bg-white/[0.06] hover:text-foreground",
                  isRouteActive("/settings")
                    ? "text-primary"
                    : "text-muted-foreground"
                )}
              >
                <Settings className="h-3.5 w-3.5" />
                <span className="sr-only">Preferences</span>
              </Link>

              <form action="/api/auth/signout" method="POST">
                <button
                  type="submit"
                  title={es ? "Cerrar sesión" : "Sign out"}
                  className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-red-500/10 hover:text-red-300"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="sr-only">Sign out</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      </aside>

      {/* MOBILE MINIMAL 1-LINE HEADER (< md) */}
      <header className="sticky top-0 z-30 flex h-12 items-center justify-between border-b border-border/50 bg-background/90 px-3.5 backdrop-blur-md md:hidden">
        <div className="flex items-center gap-2">
          <Link
            href="/dashboard"
            className="flex items-center gap-1.5 text-sm font-semibold tracking-tight"
          >
            <div className="flex h-6 w-6 items-center justify-center rounded-md border border-primary/30 bg-primary/15 text-primary">
              <Terminal className="h-3.5 w-3.5" />
            </div>
            <span>DevSpeak</span>
          </Link>
          <Link
            href="/"
            title="Public Home"
            className="rounded p-1 text-muted-foreground hover:text-foreground"
          >
            <Home className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Search modules"
            onClick={() => setCommandOpen(true)}
            className="rounded-md p-1.5 text-muted-foreground hover:text-foreground"
          >
            <Search className="h-4 w-4" />
          </button>

          <Link
            href="/profile"
            title={freezeTooltip}
            className="inline-flex items-center gap-1 font-mono text-xs tabular-nums"
          >
            <Flame className="h-3.5 w-3.5 text-amber-400" />
            <span>{liveStreak}d</span>
          </Link>

          <Link
            href="/exam"
            title={es ? "Subir de nivel" : "Official CEFR Level-Up Mastery Exam"}
            className="rounded border border-primary/30 bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-primary"
          >
            {cefrLevel}
          </Link>
        </div>
      </header>

      {/* MOBILE FIXED BOTTOM BAR (< md) — 6 clean tabs */}
      <nav
        aria-label="Mobile Workspace Navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border/60 bg-background/95 px-1.5 py-1 backdrop-blur-md md:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-6 gap-0.5">
          {mobileTabs.map((item) => {
            const Icon = item.icon;
            const active = isRouteActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex flex-col items-center justify-center rounded-md py-1.5 text-[10px] font-medium transition-colors",
                  active
                    ? "text-primary"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Icon className="h-4 w-4" />
                <span className="mt-0.5 truncate">{item.shortLabel}</span>
                {item.badgeText && (
                  <span className="absolute right-1 top-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-primary px-1 font-mono text-[9px] tabular-nums text-primary-foreground">
                    {item.badgeText}
                  </span>
                )}
              </Link>
            );
          })}

          <Link
            href="/profile"
            aria-current={isRouteActive("/profile") ? "page" : undefined}
            className={cn(
              "flex flex-col items-center justify-center rounded-md py-1.5 text-[10px] font-medium transition-colors",
              isRouteActive("/profile")
                ? "text-primary"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <User className="h-4 w-4" />
            <span className="mt-0.5">{es ? "Perfil" : "Profile"}</span>
          </Link>
        </div>
      </nav>
    </>
  );
}
