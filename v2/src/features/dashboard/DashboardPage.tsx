import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useConnections, useGroups, useMe, useOverview } from '@/api/hooks';
import { useUI } from '@/app/ui-state';
import { Avatar, Button, Card, EmptyState, ErrorState, HealthBadge, LoadingBlock, Progress, Skeleton, TabPanel, Tabs } from '@/components/ui';
import { GroupCard, GroupCardSkeleton } from '@/features/groups/GroupCard';
import { Icon, type IconName } from '@/icons/Icon';
import { formatPHP } from '@/lib/money';
import { timeAgo } from '@/lib/time';
import { useAllActivity } from './useAllActivity';

type Tab = 'overview' | 'friends' | 'groups' | 'activity';

const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };

export function DashboardPage() {
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab) || 'overview';
  const { data: me } = useMe();
  return (
    <div className="animate-fade-up">
      <p className="text-sm text-muted">{greeting()}{me ? `, ${me.name.split(' ')[0]}` : ''}</p>
      <BalanceHero />
      <QuickActions />
      <div className="mt-12">
        <Tabs idBase="dash" label="Dashboard sections" value={tab} onChange={(t) => setParams({ tab: t }, { replace: true })}
          items={[{ id: 'overview', label: 'Overview' }, { id: 'friends', label: 'Friends' }, { id: 'groups', label: 'Groups' }, { id: 'activity', label: 'Activity' }]} />
        <div className="pt-6">
          {tab === 'overview' && <TabPanel idBase="dash" id="overview"><OverviewPanel /></TabPanel>}
          {tab === 'friends' && <TabPanel idBase="dash" id="friends"><FriendsPanel /></TabPanel>}
          {tab === 'groups' && <TabPanel idBase="dash" id="groups"><GroupsPanel /></TabPanel>}
          {tab === 'activity' && <TabPanel idBase="dash" id="activity"><ActivityPanel /></TabPanel>}
        </div>
      </div>
    </div>
  );
}

function BalanceHero() {
  const { data, status, error, refetch } = useOverview();
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem('evenfold.hideBalance') === '1'; } catch { return false; } });
  const toggle = () => setHidden((h) => { try { localStorage.setItem('evenfold.hideBalance', h ? '0' : '1'); } catch { /* ignore */ } return !h; });
  const mask = (v: string) => (hidden ? '₱ ••••••' : v);
  if (status === 'error') return <Card className="mt-6"><ErrorState compact error={error} onRetry={refetch} /></Card>;
  return (
    <section aria-label="Balance" className="mt-2">
      <div className="flex items-center gap-2">
        <h1 className="eyebrow">Total balance</h1>
        <button onClick={toggle} className="rounded-sm p-1 text-muted hover:text-ink" aria-label={hidden ? 'Show balance' : 'Hide balance'} aria-pressed={hidden}>
          <Icon name={hidden ? 'eye-off' : 'eye'} size={16} />
        </button>
      </div>
      {data ? (
        <p className="tnum mt-2 text-5xl font-semibold tracking-tight sm:text-6xl" aria-live="polite">{mask(formatPHP(data.balance))}</p>
      ) : <Skeleton className="mt-3 h-14 w-72" />}
      <dl className="mt-6 flex flex-wrap gap-x-10 gap-y-4">
        {[
          { k: 'Money in', v: data?.monthIncome, icon: 'arrow-down-left' as IconName },
          { k: 'Money out', v: data?.monthSpent, icon: 'arrow-up-right' as IconName },
          { k: "You're owed", v: data?.owedToMe, icon: 'hand-coins' as IconName, accent: true },
          { k: 'You owe', v: data?.iOwe, icon: 'receipt' as IconName },
        ].map((x) => (
          <div key={x.k} className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-full border border-line text-muted"><Icon name={x.icon} size={16} /></span>
            <div>
              <dt className="text-xs text-muted">{x.k}</dt>
              <dd className={`tnum text-sm font-medium ${x.accent && x.v ? 'text-accent-text' : ''}`}>{x.v === undefined ? <Skeleton className="mt-1 h-4 w-20" /> : mask(formatPHP(x.v))}</dd>
            </div>
          </div>
        ))}
      </dl>
    </section>
  );
}

function QuickActions() {
  const { openInvite, setCreateGroupOpen } = useUI();
  const navigate = useNavigate();
  const { data: groups } = useGroups();
  const owe = groups?.filter((g) => g.myNet < 0).sort((a, b) => a.myNet - b.myNet)[0];
  const actions: Array<{ label: string; icon: IconName; onClick: () => void }> = [
    { label: 'Add expense', icon: 'receipt', onClick: () => navigate(groups?.[0] ? `/groups/${groups[0].id}?tab=expenses` : '/people?tab=groups') },
    { label: 'New group', icon: 'house-plus', onClick: () => setCreateGroupOpen(true) },
    { label: 'Invite', icon: 'user-plus', onClick: () => openInvite('link') },
    { label: 'Enter code', icon: 'hash', onClick: () => openInvite('join') },
    { label: 'Settle up', icon: 'hand-coins', onClick: () => navigate(owe ? `/groups/${owe.id}?tab=balances` : '/people?tab=groups') },
    { label: 'Goals', icon: 'target', onClick: () => navigate(groups?.[0] ? `/groups/${groups[0].id}?tab=goals` : '/people?tab=groups') },
    { label: 'Requests', icon: 'inbox', onClick: () => navigate('/people?tab=requests') },
    { label: 'Privacy', icon: 'shield', onClick: () => navigate('/settings#privacy') },
  ];
  return (
    <nav aria-label="Quick actions" className="mt-10">
      <ul className="grid grid-cols-4 gap-y-6 sm:grid-cols-8">
        {actions.map((a) => (
          <li key={a.label}>
            <button onClick={a.onClick} className="group flex w-full flex-col items-center gap-2 rounded-md py-1 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full border border-line text-ink transition duration-base ease-out group-hover:-translate-y-0.5 group-hover:border-accent/60 group-active:scale-95">
                <Icon name={a.icon} />
              </span>
              <span className="text-xs text-muted group-hover:text-ink">{a.label}</span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function OverviewPanel() {
  const { data } = useOverview();
  const { data: groups, status: gs } = useGroups();
  if (!data) return <LoadingBlock><div className="grid gap-4 md:grid-cols-2"><Skeleton className="h-48" /><Skeleton className="h-48" /></div></LoadingBlock>;
  const used = (data.monthSpent / data.monthBudget) * 100;
  const left = data.monthBudget - data.monthSpent;
  const save = (data.savings.saved / data.savings.target) * 100;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card>
        <div className="flex items-center justify-between"><p className="eyebrow">December budget</p><HealthBadge status={used > 100 ? 'over_budget' : used > 85 ? 'watch' : 'on_track'} /></div>
        <p className="tnum mt-4 text-3xl font-semibold">{formatPHP(left)}<span className="ml-2 text-sm font-normal text-muted">left</span></p>
        <div className="mt-4"><Progress value={used} label="Budget used" tone={used > 100 ? 'danger' : used > 85 ? 'warn' : 'accent'} /></div>
        <p className="tnum mt-2 text-xs text-muted">{formatPHP(data.monthSpent)} of {formatPHP(data.monthBudget)} · {Math.round(used)}%</p>
      </Card>
      <Card>
        <div className="flex items-center justify-between"><p className="eyebrow">{data.savings.name}</p><Icon name="piggy-bank" className="text-muted" /></div>
        <p className="tnum mt-4 text-3xl font-semibold">{formatPHP(data.savings.saved)}</p>
        <div className="mt-4"><Progress value={save} label={`${data.savings.name} progress`} /></div>
        <p className="tnum mt-2 text-xs text-muted">{Math.round(save)}% of {formatPHP(data.savings.target)}</p>
      </Card>
      <Card className="md:col-span-2">
        <div className="mb-4 flex items-center justify-between"><p className="eyebrow">Open balances in groups</p><Link to="/people?tab=groups" className="text-sm text-muted hover:text-ink">See all</Link></div>
        {gs === 'loading' ? <Skeleton className="h-20" /> : !groups?.length ? (
          <p className="text-sm text-muted">No groups yet. Create one to split expenses evenly.</p>
        ) : (
          <ul className="divide-y divide-line">
            {groups.map((g) => (
              <li key={g.id}><Link to={`/groups/${g.id}`} className="flex items-center gap-4 py-3 hover:text-ink">
                <Icon name={g.icon} className="text-muted" /><span className="flex-1 text-sm">{g.name}</span>
                <span className={`tnum text-sm ${g.myNet > 0 ? 'text-accent-text' : g.myNet < 0 ? '' : 'text-muted'}`}>{g.myNet === 0 ? 'Settled' : `${g.myNet > 0 ? '+' : '−'}${formatPHP(Math.abs(g.myNet))}`}</span>
                <Icon name="chevron-right" size={16} className="text-subtle" />
              </Link></li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function FriendsPanel() {
  const { data, status, error, refetch } = useConnections();
  const { openInvite } = useUI();
  if (status === 'loading') return <LoadingBlock><Skeleton className="h-48" /></LoadingBlock>;
  if (status === 'error') return <ErrorState error={error} onRetry={refetch} />;
  const friends = data!.filter((c) => c.status === 'connected');
  if (!friends.length) return <EmptyState icon="users" title="Better together" body="Connect with friends to keep each other on track. You choose what they see." action={<Button variant="primary" icon="user-plus" onClick={() => openInvite('link')}>Invite a friend</Button>} />;
  return (
    <ul className="card divide-y divide-line">
      {friends.map((c) => (
        <li key={c.id} className="flex items-center gap-4 p-4 sm:px-6">
          <Avatar user={c.user} />
          <div className="min-w-0 flex-1"><p className="text-sm font-medium">{c.user.name}</p><p className="text-xs text-muted">You share: {c.myShare === 'none' ? 'nothing' : c.myShare === 'status' ? 'status' : 'status + goals'}</p></div>
          {c.theirSummary ? <HealthBadge status={c.theirSummary.status} /> : <span className="flex items-center gap-1 text-xs text-muted"><Icon name="lock" size={16} />Private</span>}
        </li>
      ))}
    </ul>
  );
}

function GroupsPanel() {
  const { data, status, error, refetch } = useGroups();
  const { setCreateGroupOpen } = useUI();
  if (status === 'loading') return <div className="grid gap-4 md:grid-cols-2"><GroupCardSkeleton /><GroupCardSkeleton /></div>;
  if (status === 'error') return <ErrorState error={error} onRetry={refetch} />;
  if (!data!.length) return <EmptyState icon="users" title="No groups yet" body="Create a group for a trip, your unit's bills or a barkada fund." action={<Button variant="primary" icon="plus" onClick={() => setCreateGroupOpen(true)}>New group</Button>} />;
  return <div className="grid gap-4 md:grid-cols-2">{data!.map((g) => <GroupCard key={g.id} g={g} />)}</div>;
}

function ActivityPanel() {
  const { items, loading, error, retry } = useAllActivity();
  if (loading) return <LoadingBlock><div className="space-y-3">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-14" />)}</div></LoadingBlock>;
  if (error) return <ErrorState error={error} onRetry={retry} />;
  if (!items.length) return <EmptyState icon="activity" title="Nothing yet" body="Expenses, payments and new members across your groups will show up here." />;
  return (
    <ul className="card divide-y divide-line">
      {items.slice(0, 12).map((a) => (
        <li key={a.id}><Link to={`/groups/${a.groupId}?tab=activity`} className="flex items-center gap-4 p-4 sm:px-6">
          <span className="flex h-9 w-9 items-center justify-center rounded-full border border-line text-muted"><Icon name={a.groupIcon} size={16} /></span>
          <div className="min-w-0 flex-1"><p className="truncate text-sm"><b className="font-medium">{a.actorName}</b> {a.text}</p><p className="text-xs text-muted">{a.groupName} · {timeAgo(a.at)}</p></div>
          {a.amount ? <span className="tnum text-sm">{formatPHP(a.amount)}</span> : null}
        </Link></li>
      ))}
    </ul>
  );
}
