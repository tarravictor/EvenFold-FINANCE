import { useId } from 'react';
import { cn } from '@/lib/cn';

export function Switch({ checked, onChange, label, description, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string; disabled?: boolean }) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-6 py-4">
      <div>
        <label htmlFor={id} className="text-sm font-medium">{label}</label>
        {description && <p id={`${id}-d`} className="mt-0.5 text-sm text-muted">{description}</p>}
      </div>
      <button id={id} role="switch" aria-checked={checked} aria-describedby={description ? `${id}-d` : undefined} disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn('relative mt-0.5 h-6 w-10 shrink-0 rounded-full border transition-colors duration-base disabled:opacity-50',
          checked ? 'border-accent bg-accent' : 'border-line bg-surface-2')}>
        <span className={cn('absolute top-0.5 h-[18px] w-[18px] rounded-full transition-transform duration-base ease-spring',
          checked ? 'translate-x-[18px] bg-accent-ink' : 'translate-x-0.5 bg-muted')} />
      </button>
    </div>
  );
}

export function Progress({ value, label, tone = 'accent' }: { value: number; label: string; tone?: 'accent' | 'warn' | 'danger' }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100} className="h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
      <div className={cn('h-full rounded-full transition-[width] duration-slow ease-out', tone === 'accent' ? 'bg-accent' : tone === 'warn' ? 'bg-warn' : 'bg-danger')} style={{ width: `${pct}%` }} />
    </div>
  );
}
