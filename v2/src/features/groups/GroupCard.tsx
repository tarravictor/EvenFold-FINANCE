import { Link } from 'react-router-dom';
import type { GroupSummary } from '@/api/types';
import { AvatarStack } from '@/components/ui';
import { Icon } from '@/icons/Icon';
import { formatPHP } from '@/lib/money';
import { timeAgo } from '@/lib/time';

export function NetLabel({ net }: { net: number }) {
  if (net === 0) return <span className="text-sm text-muted">All settled</span>;
  return net > 0
    ? <span className="text-sm"><span className="text-muted">You're owed </span><span className="tnum font-medium text-accent-text">{formatPHP(net)}</span></span>
    : <span className="text-sm"><span className="text-muted">You owe </span><span className="tnum font-medium">{formatPHP(-net)}</span></span>;
}

export function GroupCard({ g }: { g: GroupSummary }) {
  return (
    <Link to={`/groups/${g.id}`} className="card group flex flex-col gap-6 p-6 transition duration-base ease-out hover:-translate-y-0.5 hover:border-muted/30">
      <div className="flex items-start justify-between">
        <span className="flex h-12 w-12 items-center justify-center rounded-md border border-line text-ink"><Icon name={g.icon} size={24} /></span>
        <Icon name="arrow-up-right" className="text-subtle transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-ink" />
      </div>
      <div>
        <h3 className="font-semibold">{g.name}</h3>
        <p className="mt-0.5 text-sm text-muted">{g.memberCount} members · active {timeAgo(g.lastActivityAt)}</p>
      </div>
      <div className="flex items-center justify-between border-t border-line pt-4">
        <NetLabel net={g.myNet} />
        <AvatarStack users={g.members} />
      </div>
    </Link>
  );
}

export function GroupCardSkeleton() {
  return (
    <div className="card flex flex-col gap-6 p-6" aria-hidden>
      <div className="skeleton h-12 w-12" />
      <div className="space-y-2"><div className="skeleton h-4 w-2/3" /><div className="skeleton h-3 w-1/2" /></div>
      <div className="skeleton h-4 w-1/3" />
    </div>
  );
}
