export function AnimatedBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      <div className="absolute -left-40 -top-48 size-[38rem] rounded-full bg-brand-600/25 blur-[130px] animate-float-slow" />
      <div className="absolute -right-44 top-6 size-[34rem] rounded-full bg-aurora-500/20 blur-[130px] animate-float" />
      <div className="absolute bottom-[-20rem] left-1/3 size-[36rem] rounded-full bg-ai-500/15 blur-[140px] animate-float-slow" />
      <div className="absolute left-1/2 top-1/3 size-[24rem] -translate-x-1/2 rounded-full bg-brand-500/10 blur-[120px] animate-pulse-slow" />
      <div className="grid-overlay absolute inset-0 opacity-40" />
      <div className="noise-overlay absolute inset-0 opacity-[0.035]" />
    </div>
  );
}
