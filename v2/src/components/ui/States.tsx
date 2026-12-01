import type { ReactNode } from 'react';
import { Icon, type IconName } from '@/icons/Icon';
import { Button } from './Button';
import { cn } from '@/lib/cn';

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton', className)} aria-hidden />;
}

/** Wraps skeletons so screen readers hear one "Loading" instead of nothing. */
export function LoadingBlock({ label = 'Loading', children }: { label?: string; children: ReactNode }) {
  return <div role="status" aria-label={label}>{children}<span className="sr-only">{label}…</span></div>;
}

/** Every empty state offers a next step: no dead ends. */
export function EmptyState({ icon, title, body, action, compact }: { icon: IconName; title: string; body: string; action?: ReactNode; compact?: boolean }) {
  return (
    <div className={cn('flex flex-col items-center text-center', compact ? 'py-8' : 'py-16')}>
      <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-line text-muted"><Icon name={icon} size={28} /></span>
      <h3 className="text-base font-semibold">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-muted">{body}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry, compact }: { error?: Error; onRetry: () => void; compact?: boolean }) {
  return (
    <EmptyState compact={compact} icon="cloud-off" title="This didn't load"
      body={error?.message ?? 'Something went wrong on our side. Your data is safe.'}
      action={<Button icon="refresh" onClick={onRetry}>Try again</Button>} />
  );
}
