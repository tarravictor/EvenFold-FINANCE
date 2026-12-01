import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export function Card({ className, interactive, ...rest }: HTMLAttributes<HTMLDivElement> & { interactive?: boolean }) {
  return <div className={cn('card p-6', interactive && 'transition duration-base ease-out hover:-translate-y-0.5 hover:border-muted/30', className)} {...rest} />;
}

export function SectionHeader({ title, action, eyebrow }: { title: string; eyebrow?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      </div>
      {action}
    </div>
  );
}
