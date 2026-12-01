import type { Connection, ShareLevel } from '@/api/types';
import { Avatar, Badge, Button, HealthBadge, Progress, Segmented } from '@/components/ui';
import { Icon } from '@/icons/Icon';
import { timeAgo } from '@/lib/time';
import { removeConnection, respond, setShare } from './actions';

export const SHARE_OPTIONS: { id: ShareLevel; label: string }[] = [
  { id: 'none', label: 'Nothing' }, { id: 'status', label: 'Status' }, { id: 'status_goals', label: 'Status + goals' },
];

export function FriendCard({ c, highlight }: { c: Connection; highlight?: boolean }) {
  const s = c.theirSummary;
  return (
    <li id={`conn-${c.id}`} className={`card flex flex-col gap-6 p-6 transition ${highlight ? 'border-accent/60' : ''}`}>
      <div className="flex items-center gap-4">
        <Avatar user={c.user} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{c.user.name}</p>
          <p className="text-xs text-muted">@{c.user.username} · connected {timeAgo(c.createdAt)}</p>
        </div>
      </div>
      <div className="min-h-[52px]">
        <p className="eyebrow mb-2">Their status</p>
        {s ? (
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-3"><HealthBadge status={s.status} /><span className="tnum text-xs text-muted">{s.budgetUsedPct}% of budget used</span></div>
            {s.savingsGoal && <div><div className="mb-1 flex justify-between text-xs"><span className="text-muted">{s.savingsGoal.name}</span><span className="tnum">{s.savingsGoal.pct}%</span></div><Progress value={s.savingsGoal.pct} label={`${s.savingsGoal.name} progress`} /></div>}
          </div>
        ) : <p className="flex items-center gap-2 text-sm text-muted"><Icon name="lock" size={16} />{c.user.name.split(' ')[0]} keeps their status private</p>}
      </div>
      <div className="flex flex-col gap-3 border-t border-line pt-4">
        <p className="text-xs text-muted">What {c.user.name.split(' ')[0]} can see from you</p>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Segmented label={`What ${c.user.name} can see`} options={SHARE_OPTIONS} value={c.myShare} onChange={(v) => setShare(c, v)} />
          <button className="text-sm text-muted hover:text-danger" onClick={() => removeConnection(c)}>Remove</button>
        </div>
      </div>
    </li>
  );
}

export function RequestRow({ c }: { c: Connection }) {
  const incoming = c.status === 'pending_incoming';
  return (
    <li className="flex flex-wrap items-center gap-4 p-4 sm:px-6">
      <Avatar user={c.user} />
      <div className="min-w-0 flex-1">
        <p className="font-medium">{c.user.name}</p>
        <p className="text-xs text-muted">{incoming ? `Wants to connect · via ${c.via}` : 'Waiting for them to accept'} · {timeAgo(c.createdAt)}</p>
      </div>
      {incoming ? (
        <div className="flex gap-2"><Button size="sm" variant="ghost" onClick={() => respond(c, false)}>Decline</Button><Button size="sm" variant="primary" onClick={() => respond(c, true)}>Accept</Button></div>
      ) : (
        <div className="flex items-center gap-3"><Badge><Icon name="clock" size={16} />Pending</Badge><Button size="sm" variant="ghost" onClick={() => removeConnection(c)}>Cancel request</Button></div>
      )}
    </li>
  );
}
