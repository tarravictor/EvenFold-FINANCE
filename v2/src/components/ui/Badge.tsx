import type { HealthStatus } from '@/api/types';
import { cn } from '@/lib/cn';

type Tone = 'neutral' | 'accent' | 'warn' | 'danger';
const tones: Record<Tone, string> = {
  neutral: 'text-muted border-line',
  accent: 'text-accent-text border-accent/30 bg-accent/5',
  warn: 'text-warn border-warn/30',
  danger: 'text-danger border-danger/30',
};

export function Badge({ tone = 'neutral', children, className }: { tone?: Tone; children: React.ReactNode; className?: string }) {
  return <span className={cn('inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium', tones[tone], className)}>{children}</span>;
}

const health: Record<HealthStatus, { tone: Tone; label: string }> = {
  on_track: { tone: 'accent', label: 'On track' },
  watch: { tone: 'warn', label: 'Watch spending' },
  over_budget: { tone: 'danger', label: 'Over budget' },
};
/** Status never relies on colour alone: there's always a text label and a dot. */
export function HealthBadge({ status }: { status: HealthStatus }) {
  const h = health[status];
  return <Badge tone={h.tone}><span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />{h.label}</Badge>;
}
