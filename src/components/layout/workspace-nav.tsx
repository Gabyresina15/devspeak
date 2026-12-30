"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Award,
  BookOpen,
  BrainCircuit,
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

interface WorkspaceNavProps {
  displayName: string;
  email: string;
  cefrLevel: CefrLevel;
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
  badgeCount?: number;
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
  dueCount,
  currentStreak,
  streakFreezeAvailable,
  weeklyXp,
  weeklyXpGoal,
  isFounder = false,
}: WorkspaceNavProps) {
  const pathname = usePathname();
  const [commandOpen, setCommandOpen] = React.useState(false);

  const navItems: NavModuleItem[] = [
    {
      href: "/dashboard",
      label: "Dashboard",
      shortLabel: "Home",
      icon: LayoutDashboard,
    },
    {
      href: "/learn",
      label: "Learn",
      shortLabel: "Learn",
      icon: BookOpen,
    },
    {
      href: "/listening",
      label: "Listening",
      shortLabel: "Listen",
      icon: Headphones,
    },
    {
      href: "/simulator",
      label: "Simulator",
      shortLabel: "Sim",
      icon: Code2,
    },
    {
      href: "/async-lab",
      label: "Async Lab",
      shortLabel: "Async",
      icon: Layers,
    },
    {
      href: "/speaking",
      label: "Speaking",
      shortLabel: "Speak",
      icon: Mic,
    },
    {
      href: "/vault",
      label: "Error Vault",
      shortLabel: "Vault",
      icon: BrainCircuit,
      badgeCount: dueCount,
    },
    {
      href: "/exam",
      label: "Level Exam",
      shortLabel: "Exam",
      icon: Award,
    },
  ];

  const isRouteActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  const weeklyProgressPct = Math.min(
    100,
    Math.round((weeklyXp / Math.max(1, weeklyXpGoal)) * 100)
  );
  const initials = getInitials(displayName);

  const freezeTooltip = streakFreezeAvailable
    ? "Weekly Streak Freeze armed: automatically protects your streak if you miss 1 day."
    : "Weekly Streak Freeze used this week — replenishes Monday.";

  return (
    <>
      <CommandPalette open={commandOpen} onOpenChange={setCommandOpen} />

      {/* DESKTOP SLIM LEFT SIDEBAR (w-60, zero topbar clutter, zero 1280px overflow) */}
      <aside
        aria-label="Workspace Sidebar"
        className="hidden md:fixed md:inset-y-0 md:left-0 md:z-30 md:flex md:w-60 md:flex-col md:border-r md:border-border/45 md:bg-zinc-950/75 md:backdrop-blur-md"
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
            title="Public Home & Live Preview"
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
              <span>Jump to...</span>
            </span>
            <kbd className="rounded border border-border/60 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px]">
              Ctrl K
            </kbd>
          </button>
        </div>

        {/* Primary Module Links */}
        <nav
          aria-label="Primary Workspace Modules"
          className="flex-1 space-y-0.5 px-3 py-2"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isRouteActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center justify-between rounded-lg px-2.5 py-2 text-[13px] transition-colors",
                  active
                    ? "bg-white/[0.07] font-medium text-foreground"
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

                {item.badgeCount !== undefined && item.badgeCount > 0 && (
                  <span className="rounded-full bg-primary/15 px-1.5 py-0.5 font-mono text-[10px] font-medium tabular-nums text-primary">
                    {item.badgeCount}
                  </span>
                )}
              </Link>
            );
          })}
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

        {/* Compact Sidebar Footer: Streak + CEFR + Weekly XP + Profile/Settings/SignOut */}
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
                    currentStreak > 0
                      ? "text-amber-400"
                      : "text-muted-foreground"
                  )}
                />
                {currentStreak}d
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
                title="Official CEFR Level-Up Mastery Exam"
                className="rounded border border-primary/30 bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-primary transition-colors hover:border-primary/60 hover:bg-primary/20"
              >
                CEFR {cefrLevel}
              </Link>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span>Weekly XP</span>
                <span className="font-mono tabular-nums">
                  {weeklyXp}/{weeklyXpGoal}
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
                title="Training Preferences"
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
                  title="Sign out"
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
            <span>{currentStreak}d</span>
          </Link>

          <Link
            href="/exam"
            title="Official CEFR Level-Up Mastery Exam"
            className="rounded border border-primary/30 bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-primary"
          >
            {cefrLevel}
          </Link>
        </div>
      </header>

      {/* MOBILE FIXED BOTTOM BAR (< md) — 6 ergonomic primary tabs (Async & Speaking 1 tap away via Search / Dashboard) */}
      <nav
        aria-label="Mobile Workspace Navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border/60 bg-background/95 px-1.5 py-1 backdrop-blur-md md:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-6 gap-0.5">
          {navItems
            .filter(
              (item) =>
                item.href !== "/async-lab" &&
                item.href !== "/speaking" &&
                item.href !== "/exam"
            )
            .map((item) => {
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
                {item.badgeCount !== undefined && item.badgeCount > 0 && (
                  <span className="absolute right-1.5 top-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-primary px-1 font-mono text-[9px] tabular-nums text-primary-foreground">
                    {item.badgeCount}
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
            <span className="mt-0.5">Profile</span>
          </Link>
        </div>
      </nav>
    </>
  );
}
