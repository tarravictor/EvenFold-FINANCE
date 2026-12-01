import type { User } from '@/api/types';
import { cn } from '@/lib/cn';

const sizes = { sm: 'h-7 w-7 text-[11px]', md: 'h-10 w-10 text-sm', lg: 'h-14 w-14 text-lg' };
export const initials = (name: string) => name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();

/** Monochrome initials with a faint hue tint, so people are tell-apart-able without adding colour noise. */
export function Avatar({ user, size = 'md', className, single }: { user: Pick<User, 'name' | 'hue'>; size?: keyof typeof sizes; className?: string; single?: boolean }) {
  return (
    <span aria-hidden
      className={cn('inline-flex shrink-0 select-none items-center justify-center rounded-full border border-line font-semibold text-ink', sizes[size], className)}
      style={{ background: `hsl(${user.hue} 16% var(--avatar-l))` }}>
      {single ? initials(user.name)[0] : initials(user.name)}
    </span>
  );
}

export function AvatarStack({ users, max = 4 }: { users: Array<Pick<User, 'id' | 'name' | 'hue'>>; max?: number }) {
  const shown = users.slice(0, max);
  const extra = users.length - shown.length;
  return (
    <span className="flex -space-x-2" aria-label={`${users.length} members`}>
      {shown.map((u) => <Avatar key={u.id} user={u} size="sm" single className="ring-2 ring-bg" />)}
      {extra > 0 && <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-surface-2 text-[11px] font-medium text-muted ring-2 ring-bg">+{extra}</span>}
    </span>
  );
}
