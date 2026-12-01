import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useConnections, useNotifications } from '@/api/hooks';
import { api } from '@/api/mockServer';
import { keys } from '@/api/keys';
import { mutate } from '@/api/query';
import type { AppNotification, NotificationKind } from '@/api/types';
import { Badge, Button, EmptyState, ErrorState, LoadingBlock, Segmented, Skeleton, toast } from '@/components/ui';
import { respond } from '@/features/friends/actions';
import { Icon, type IconName } from '@/icons/Icon';
import { timeAgo } from '@/lib/time';
import { cn } from '@/lib/cn';

const kindIcon: Record<NotificationKind, IconName> = {
  connection_request: 'user-plus', connection_accepted: 'user-check', group_invite: 'users', expense_added: 'receipt', settled: 'hand-coins', goal: 'target', system: 'sparkles',
};

export function NotificationsPage() {
  const { data, status, error, refetch } = useNotifications();
  const { data: conns } = useConnections();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const navigate = useNavigate();
  const list = (data ?? []).filter((n) => filter === 'all' || !n.read);
  const unread = (data ?? []).filter((n) => !n.read).length;
  const today = list.filter((n) => Date.now() - new Date(n.createdAt).getTime() < 86400_000);
  const earlier = list.filter((n) => !today.includes(n));

  const markAll = () => mutate({ request: api.markAllRead, optimistic: [[keys.notifications, (l: AppNotification[]) => l.map((n) => ({ ...n, read: true }))]], invalidates: [keys.notifications] })
    .then(() => toast('All caught up')).catch((e: Error) => toast.error(e.message));
  const open = (n: AppNotification) => {
    if (!n.read) void mutate({ request: () => api.markRead(n.id), optimistic: [[keys.notifications, (l: AppNotification[]) => l.map((x) => (x.id === n.id ? { ...x, read: true } : x))]] }).catch(() => {});
    if (n.ref?.groupId) navigate(`/groups/${n.ref.groupId}?tab=activity`);
    else if (n.kind === 'connection_accepted') navigate('/people?tab=friends');
  };

  const Row = ({ n }: { n: AppNotification }) => {
    const conn = n.ref?.connectionId ? conns?.find((c) => c.id === n.ref!.connectionId) : undefined;
    const actionable = n.kind === 'connection_request' && !n.resolved && conn?.status === 'pending_incoming';
    return (
      <li className={cn('relative flex gap-4 p-4 transition-colors sm:px-6', !n.read && 'bg-surface-2/40')}>
        {!n.read && <span className="absolute left-1.5 top-1/2 h-1.5 w-1.5 -translate-y-1/2 rounded-full bg-accent sm:left-2.5" aria-hidden />}
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line text-muted"><Icon name={kindIcon[n.kind]} /></span>
        <div className="min-w-0 flex-1">
          <button onClick={() => open(n)} className="text-left">
            <p className="text-sm font-medium">{n.title}{!n.read && <span className="sr-only"> (unread)</span>}</p>
            <p className="text-sm text-muted">{n.body}</p>
          </button>
          <p className="mt-1 text-xs text-subtle">{timeAgo(n.createdAt)}</p>
          {actionable && conn && (
            <div className="mt-3 flex gap-2"><Button size="sm" variant="primary" onClick={() => respond(conn, true)}>Accept</Button><Button size="sm" variant="ghost" onClick={() => respond(conn, false)}>Decline</Button></div>
          )}
          {n.resolved && <Badge className="mt-3" tone={n.resolved === 'accepted' ? 'accent' : 'neutral'}>{n.resolved === 'accepted' ? 'Accepted' : 'Declined'}</Badge>}
        </div>
      </li>
    );
  };

  return (
    <div className="mx-auto max-w-3xl animate-fade-up">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="text-3xl font-semibold tracking-tight">Notifications</h1><p className="mt-1 text-muted">{unread ? `${unread} unread` : "You're all caught up"}</p></div>
        <div className="flex items-center gap-2">
          <Segmented label="Filter notifications" value={filter} onChange={setFilter} options={[{ id: 'all', label: 'All' }, { id: 'unread', label: 'Unread' }]} />
          <Button variant="ghost" icon="check-check" onClick={markAll} disabled={!unread}>Mark all read</Button>
        </div>
      </header>
      <div className="mt-8">
        {status === 'loading' ? <LoadingBlock label="Loading notifications"><div className="space-y-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-20" />)}</div></LoadingBlock>
          : status === 'error' ? <ErrorState error={error} onRetry={refetch} />
          : list.length === 0 ? (
            <EmptyState icon="bell-off" title={filter === 'unread' ? 'No unread notifications' : 'Nothing here yet'}
              body={filter === 'unread' ? 'Nice. Everything has been seen.' : 'Requests, new expenses and payments will appear here.'}
              action={filter === 'unread' ? <Button onClick={() => setFilter('all')}>Show all</Button> : <Button onClick={() => navigate('/people')}>Go to Friends &amp; Groups</Button>} />
          ) : (
            <div className="flex flex-col gap-8">
              {today.length > 0 && <section><h2 className="eyebrow mb-3">Today</h2><ul className="card divide-y divide-line overflow-hidden">{today.map((n) => <Row key={n.id} n={n} />)}</ul></section>}
              {earlier.length > 0 && <section><h2 className="eyebrow mb-3">Earlier</h2><ul className="card divide-y divide-line overflow-hidden">{earlier.map((n) => <Row key={n.id} n={n} />)}</ul></section>}
            </div>
          )}
      </div>
    </div>
  );
}
