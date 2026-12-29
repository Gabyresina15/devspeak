export default function WorkspaceLoadingSkeleton() {
  return (
    <div
      className="mx-auto max-w-5xl animate-pulse space-y-6"
      aria-busy="true"
      aria-label="Loading workspace module"
    >
      <div className="space-y-2 border-b border-border/40 pb-4">
        <div className="h-3 w-28 rounded bg-white/[0.06]" />
        <div className="h-7 w-64 rounded-md bg-white/[0.07]" />
      </div>

      <div className="h-28 w-full rounded-xl border border-border/40 bg-white/[0.03]" />

      <div className="grid gap-4 sm:grid-cols-4">
        <div className="h-16 rounded-lg bg-white/[0.03]" />
        <div className="h-16 rounded-lg bg-white/[0.03]" />
        <div className="h-16 rounded-lg bg-white/[0.03]" />
        <div className="h-16 rounded-lg bg-white/[0.03]" />
      </div>

      <div className="space-y-3 pt-2">
        <div className="h-12 w-full rounded-lg bg-white/[0.03]" />
        <div className="h-12 w-full rounded-lg bg-white/[0.03]" />
        <div className="h-12 w-full rounded-lg bg-white/[0.03]" />
      </div>
    </div>
  );
}
