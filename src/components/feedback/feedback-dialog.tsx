"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { CheckCircle2, Loader2, MessageSquarePlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type FeedbackCategory =
  | "pedagogy"
  | "ux_ui"
  | "bug"
  | "feature_idea"
  | "general";

const CATEGORY_OPTIONS: readonly { value: FeedbackCategory; label: string }[] =
  [
    { value: "pedagogy", label: "Learning quality" },
    { value: "ux_ui", label: "Design / UX" },
    { value: "bug", label: "Bug" },
    { value: "feature_idea", label: "Idea" },
    { value: "general", label: "General" },
  ];

export function FeedbackButton({ className }: { className?: string }) {
  const [open, setOpen] = React.useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] text-muted-foreground transition-colors hover:bg-white/[0.04] hover:text-foreground",
          className
        )}
      >
        <MessageSquarePlus className="h-4 w-4" />
        Send Feedback
      </button>
      {open && <FeedbackDialog onClose={() => setOpen(false)} />}
    </>
  );
}

function FeedbackDialog({ onClose }: { onClose: () => void }) {
  const pathname = usePathname();
  const [rating, setRating] = React.useState(0);
  const [category, setCategory] = React.useState<FeedbackCategory>("general");
  const [message, setMessage] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [sent, setSent] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (rating === 0) {
      setError("Please pick a rating from 1 to 5.");
      return;
    }
    setSending(true);
    setError(null);
    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rating,
          category,
          routePath: pathname ?? "/dashboard",
          message: message.trim(),
        }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(payload.error ?? "Could not send feedback.");
        return;
      }
      setSent(true);
    } catch {
      setError("Network error. Your text is still here, try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Send product feedback"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 px-4 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md space-y-4 rounded-xl border border-border/80 bg-zinc-950 p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold">Help improve DevSpeak</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Private note straight to the builder. Please don&apos;t paste
              passwords or API keys.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close feedback"
            className="rounded-md p-1 text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {sent ? (
          <div className="space-y-3 py-4 text-center">
            <CheckCircle2 className="mx-auto h-6 w-6 text-emerald-400" />
            <p className="text-sm font-medium">Thank you — feedback received.</p>
            <Button type="button" size="sm" variant="outline" onClick={onClose}>
              Close
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div
              className="flex items-center gap-1.5"
              role="radiogroup"
              aria-label="Rating"
            >
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={rating === n}
                  onClick={() => setRating(n)}
                  className={cn(
                    "h-8 w-8 rounded-md border font-mono text-xs transition-colors",
                    rating === n
                      ? "border-primary bg-primary/15 text-primary"
                      : "border-border/70 text-muted-foreground hover:text-foreground"
                  )}
                >
                  {n}
                </button>
              ))}
              <span className="ml-1 text-[11px] text-muted-foreground">
                (5 = excellent)
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {CATEGORY_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setCategory(opt.value)}
                  className={cn(
                    "rounded-md border px-2.5 py-1 text-[11px] transition-colors",
                    category === opt.value
                      ? "border-primary bg-primary/15 text-primary"
                      : "border-border/70 text-muted-foreground hover:text-foreground"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <Textarea
              rows={5}
              maxLength={1500}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="What worked, what felt confusing, what would make you use it daily?"
            />

            {error && (
              <p role="alert" className="text-xs text-red-300">
                {error}
              </p>
            )}

            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                {message.trim().length}/1500
              </span>
              <Button
                type="submit"
                size="sm"
                disabled={sending || message.trim().length < 8}
              >
                {sending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Send
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
