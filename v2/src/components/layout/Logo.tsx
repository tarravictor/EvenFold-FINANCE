/** EvenFold mark: three folded lines, the middle one shorter. Original, not derived from any other brand. */
export function Logo({ compact }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-3">
      <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden className="shrink-0">
        <rect width="32" height="32" rx="8" className="fill-surface-2" />
        <path d="M9 11h14M9 16h9M9 21h14" className="stroke-accent" strokeWidth="2.25" strokeLinecap="round" fill="none" />
      </svg>
      {!compact && <span className="text-[15px] font-semibold tracking-tight">EvenFold<span className="ml-1.5 rounded-sm border border-line px-1.5 py-0.5 text-[10px] font-medium text-muted">2.0</span></span>}
    </span>
  );
}
