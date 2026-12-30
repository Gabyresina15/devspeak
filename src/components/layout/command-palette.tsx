"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Award,
  BookOpen,
  BrainCircuit,
  Building2,
  Code2,
  Compass,
  Headphones,
  Home,
  Layers,
  LayoutDashboard,
  Mic,
  Search,
  Settings,
  User,
} from "lucide-react";
import { cn } from "@/lib/utils";

export interface CommandDestination {
  id: string;
  label: string;
  subtitle: string;
  href: string;
  keywords: string;
  icon: React.ComponentType<{ className?: string }>;
}

const COMMAND_DESTINATIONS: readonly CommandDestination[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    subtitle: "Next action, daily 10-min mission, and metrics",
    href: "/dashboard",
    keywords: "overview mission streak readiness home",
    icon: LayoutDashboard,
  },
  {
    id: "learn",
    label: "Guided Learning Path (16 Units • A1→C1)",
    subtitle: "Step-by-step units: rule, audio dialogue, drills, then live practice",
    href: "/learn",
    keywords: "learn lesson course beginner a1 grammar foundations unit",
    icon: BookOpen,
  },
  {
    id: "listening",
    label: "Listening & Call Comprehension Lab",
    subtitle: "Blind-listen real engineering calls with dictation & transcript reveal",
    href: "/listening",
    keywords: "listening ear audio call standup dictation comprehension",
    icon: Headphones,
  },
  {
    id: "simulator",
    label: "Remote Work Simulator",
    subtitle: "Daily Standup, PR Code Defense, Triage & Mock Interviews",
    href: "/simulator",
    keywords: "roleplay standup pr review interview chat",
    icon: Code2,
  },
  {
    id: "async-lab",
    label: "Async Writing Lab",
    subtitle: "3-tier feedback for Slack, PRs, Linear tickets & Mini-RFCs",
    href: "/async-lab",
    keywords: "writing slack pull request ticket rfc async",
    icon: Layers,
  },
  {
    id: "speaking",
    label: "Speaking & Shadowing",
    subtitle: "15s Guided Shadowing warm-up & 60s timed oral drills",
    href: "/speaking",
    keywords: "voice microphone oral shadowing pronunciation fillers",
    icon: Mic,
  },
  {
    id: "vault",
    label: "Error Vault & Active SRS",
    subtitle: "Interleaved SM-2 queue, recurring patterns & saved chunks",
    href: "/vault",
    keywords: "srs flashcards errors grammar false friends chunks",
    icon: BrainCircuit,
  },
  {
    id: "exam",
    label: "Level-Up Mastery Exam (CEFR Certification)",
    subtitle: "4-skill non-compensatory promotion exam & 5 Mastery Gates",
    href: "/exam",
    keywords: "exam promotion level up certification ef set test mastery gates",
    icon: Award,
  },
  {
    id: "team",
    label: "DevSpeak for Teams (B2B CTO / HR Reports)",
    subtitle: "Manage software engineering teams, invite links & CSV/PDF reports",
    href: "/team",
    keywords: "team b2b organization company cto hr csv report seats invite",
    icon: Building2,
  },
  {
    id: "profile",
    label: "Developer Profile",
    subtitle: "4-skill mastery, Streak Freeze, milestones & saved chunks",
    href: "/profile",
    keywords: "account badges xp streak freeze history",
    icon: User,
  },
  {
    id: "settings",
    label: "Training Preferences",
    subtitle: "Engineering track, Spanish support & TTS voice speed",
    href: "/settings",
    keywords: "preferences config role language tts speed",
    icon: Settings,
  },
  {
    id: "onboarding",
    label: "Re-calibrate CEFR Level",
    subtitle: "Import official EF SET score or run 12-item placement test",
    href: "/onboarding",
    keywords: "ef set placement test level calibration",
    icon: Compass,
  },
  {
    id: "landing",
    label: "Public Home & Live Preview",
    subtitle: "Return to the public landing page",
    href: "/",
    keywords: "home landing preview public",
    icon: Home,
  },
];

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
  // Global Ctrl+K / Cmd+K shortcut
  React.useEffect(() => {
    function handleGlobalKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        onOpenChange(!open);
      } else if (event.key === "Escape" && open) {
        event.preventDefault();
        onOpenChange(false);
      }
    }

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [open, onOpenChange]);

  if (!open) return null;

  return <CommandPaletteDialog onClose={() => onOpenChange(false)} />;
}

function CommandPaletteDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [query, setQuery] = React.useState("");
  const [activeIndex, setActiveIndex] = React.useState(0);
  const inputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    const timer = window.setTimeout(() => inputRef.current?.focus(), 10);
    return () => window.clearTimeout(timer);
  }, []);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return COMMAND_DESTINATIONS;
    return COMMAND_DESTINATIONS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.keywords.includes(q)
    );
  }, [query]);

  function selectDestination(dest: CommandDestination) {
    onClose();
    router.push(dest.href);
  }

  const safeIndex =
    filtered.length > 0 ? Math.min(activeIndex, filtered.length - 1) : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quick navigation command palette"
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 px-4 pt-[14vh] backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-lg overflow-hidden rounded-xl border border-border/80 bg-zinc-950 shadow-2xl">
        <div className="flex items-center gap-2.5 border-b border-border/50 px-3.5 py-2.5">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveIndex((prev) =>
                  filtered.length > 0 ? (prev + 1) % filtered.length : 0
                );
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveIndex((prev) =>
                  filtered.length > 0
                    ? (prev - 1 + filtered.length) % filtered.length
                    : 0
                );
              } else if (e.key === "Enter") {
                e.preventDefault();
                const chosen = filtered[safeIndex];
                if (chosen) {
                  selectDestination(chosen);
                }
              }
            }}
            placeholder="Jump to any module or setting..."
            className="h-7 w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          <kbd className="rounded border border-border/70 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-1.5">
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-xs text-muted-foreground">
              No matching destinations for &ldquo;{query}&rdquo;.
            </p>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === safeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => selectDestination(item)}
                  className={cn(
                    "flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition-colors",
                    isSelected
                      ? "bg-white/[0.07] text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Icon
                      className={cn(
                        "h-4 w-4 shrink-0",
                        isSelected ? "text-primary" : "text-muted-foreground"
                      )}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-foreground">
                        {item.label}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>
                  {isSelected && (
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
