export default function OnboardingLoading() {
  return (
    <div
      className="mx-auto max-w-3xl animate-pulse space-y-4 px-4 py-10"
      aria-busy="true"
      aria-label="Loading onboarding"
    >
      <div className="h-7 w-56 rounded-md bg-white/[0.07]" />
      <div className="h-40 rounded-xl border border-border/40 bg-white/[0.03]" />
      <div className="h-24 rounded-xl bg-white/[0.03]" />
    </div>
  );
}
