export default function LegalLoading() {
  return (
    <div
      className="mx-auto max-w-2xl animate-pulse space-y-4 px-4 py-10"
      aria-busy="true"
      aria-label="Loading legal acceptance"
    >
      <div className="h-7 w-64 rounded-md bg-white/[0.07]" />
      <div className="h-32 rounded-xl border border-border/40 bg-white/[0.03]" />
      <div className="h-10 w-40 rounded-md bg-white/[0.05]" />
    </div>
  );
}
