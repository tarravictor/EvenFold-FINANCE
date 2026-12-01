import { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useGroup, useMe, useConnections } from '@/api/hooks';
import { netBalances, simplifyDebts } from '@/api/balances';
import type { Group, User } from '@/api/types';
import { api } from '@/api/mockServer';
import { invalidate } from '@/api/query';
import { keys } from '@/api/keys';
import {
  Avatar, AvatarStack, Badge, Button, Card, EmptyState, ErrorState, HealthBadge, Input, LoadingBlock, Modal, Progress, Skeleton, Switch, TabPanel, Tabs, toast,
} from '@/components/ui';
import { Icon } from '@/icons/Icon';
import { evenSplit, formatPHP, toCentavos } from '@/lib/money';
import { shortDate, timeAgo } from '@/lib/time';
import { cn } from '@/lib/cn';
import { AddExpenseModal } from './AddExpenseModal';
import { removeMember, setGroupShare, setRole, settle } from './actions';

type Tab = 'balances' | 'expenses' | 'goals' | 'members' | 'activity';

export function GroupDetailPage() {
  const { id = '' } = useParams();
  const { data: g, status, error, refetch } = useGroup(id);
  const { data: me } = useMe();

  if (status === 'loading' || !me) return <GroupSkeleton />;
  if (status === 'error' || !g) return <><BackLink /><ErrorState error={error} onRetry={refetch} /></>;
  return <GroupView g={g} me={me} />;
}

function BackLink() {
  return <Link to="/people?tab=groups" className="mb-6 inline-flex items-center gap-1 text-sm text-muted hover:text-ink"><Icon name="chevron-left" size={16} />Friends &amp; Groups</Link>;
}

function GroupView({ g, me }: { g: Group; me: User }) {
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab) || 'balances';
  const setTab = (t: Tab) => setParams((p) => { p.set('tab', t); return p; }, { replace: true });
  const [addOpen, setAddOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [settleWith, setSettleWith] = useState<{ from: string; to: string; amount: number } | null>(null);

  const ids = g.members.map((m) => m.user.id);
  const net = useMemo(() => netBalances(ids, g.expenses, g.settlements), [g]); // eslint-disable-line react-hooks/exhaustive-deps
  const transfers = useMemo(() => simplifyDebts(net), [net]);
  const myNet = net[me.id] ?? 0;
  const name = (uid: string) => (uid === me.id ? 'You' : g.members.find((m) => m.user.id === uid)?.user.name.split(' ')[0] ?? 'Former member');
  const myRole = g.members.find((m) => m.user.id === me.id)?.role ?? 'member';
  const total = g.expenses.reduce((s, e) => s + e.amount, 0);
  const mine = transfers.find((t) => t.from === me.id);

  return (
    <div className="animate-fade-up">
      <BackLink />
      <header className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <span className="flex h-14 w-14 items-center justify-center rounded-lg border border-line"><Icon name={g.icon} size={28} /></span>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{g.name}</h1>
            <div className="mt-1 flex items-center gap-3 text-sm text-muted"><AvatarStack users={g.members.map((m) => m.user)} />{g.members.length} members</div>
          </div>
        </div>
        <div className="flex gap-2">
          <Button icon="user-plus" onClick={() => setInviteOpen(true)}>Invite</Button>
          <Button variant="primary" icon="plus" onClick={() => setAddOpen(true)}>Add expense</Button>
        </div>
      </header>

      {/* Balance-first readout */}
      <section className="mt-10 grid gap-4 md:grid-cols-[1.4fr_1fr_1fr]" aria-label="Group summary">
        <Card className="flex flex-col justify-between gap-6">
          <div>
            <p className="eyebrow">Your balance here</p>
            <p className={cn('tnum mt-2 text-4xl font-semibold tracking-tight', myNet > 0 && 'text-accent-text')}>
              {myNet === 0 ? formatPHP(0) : formatPHP(Math.abs(myNet))}
            </p>
            <p className="mt-1 text-sm text-muted">{myNet === 0 ? "You're all settled. Ayos!" : myNet > 0 ? 'Others owe you' : 'You owe the group'}</p>
          </div>
          {mine && <Button variant="primary" icon="hand-coins" className="self-start" onClick={() => setSettleWith(mine)}>Settle up with {name(mine.to)}</Button>}
        </Card>
        <Card><p className="eyebrow">Total spent</p><p className="tnum mt-2 text-2xl font-semibold">{formatPHP(total)}</p><p className="mt-1 text-sm text-muted">{g.expenses.length} expenses</p></Card>
        <Card><p className="eyebrow">Group code</p><p className="mt-2 font-mono text-2xl font-semibold tracking-wider">{g.inviteCode}</p><p className="mt-1 text-sm text-muted">Anyone with it can join</p></Card>
      </section>

      <div className="mt-10">
        <Tabs idBase="group" label="Group sections" value={tab} onChange={setTab} items={[
          { id: 'balances', label: 'Balances' }, { id: 'expenses', label: 'Expenses', count: g.expenses.length },
          { id: 'goals', label: 'Goals', count: g.goals.length }, { id: 'members', label: 'Members', count: g.members.length }, { id: 'activity', label: 'Activity' },
        ]} />
        <div className="pt-6">
          {tab === 'balances' && (
            <TabPanel idBase="group" id="balances">
              {transfers.length === 0 ? (
                <EmptyState icon="circle-check" title="Everyone's even" body={g.expenses.length ? 'No one owes anything right now.' : 'Add the first expense and EvenFold will work out who owes whom.'}
                  action={<Button variant="primary" icon="plus" onClick={() => setAddOpen(true)}>Add expense</Button>} />
              ) : (
                <div className="grid gap-6 lg:grid-cols-2">
                  <Card>
                    <h3 className="font-semibold">Fewest payments to settle</h3>
                    <p className="mt-1 text-sm text-muted">We fold everyone's balances into {transfers.length} simple {transfers.length === 1 ? 'transfer' : 'transfers'}.</p>
                    <ul className="mt-6 flex flex-col gap-2">
                      {transfers.map((t) => (
                        <li key={t.from + t.to} className="flex items-center gap-3 rounded-md border border-line p-3">
                          <span className="text-sm"><b className="font-medium">{name(t.from)}</b> <span className="text-muted">pays</span> <b className="font-medium">{name(t.to)}</b></span>
                          <span className="tnum ml-auto text-sm font-medium">{formatPHP(t.amount)}</span>
                          {(t.from === me.id || t.to === me.id) && <Button size="sm" onClick={() => setSettleWith(t)}>Record</Button>}
                        </li>
                      ))}
                    </ul>
                  </Card>
                  <Card>
                    <h3 className="font-semibold">Net per member</h3>
                    <ul className="mt-4 divide-y divide-line">
                      {g.members.map((m) => {
                        const v = net[m.user.id] ?? 0;
                        return (
                          <li key={m.user.id} className="flex items-center gap-3 py-3">
                            <Avatar user={m.user} size="sm" /><span className="text-sm">{m.user.id === me.id ? 'You' : m.user.name}</span>
                            <span className={cn('tnum ml-auto text-sm', v > 0 ? 'text-accent-text' : v < 0 ? 'text-ink' : 'text-muted')}>
                              {v === 0 ? 'settled' : `${v > 0 ? 'gets back' : 'owes'} ${formatPHP(Math.abs(v))}`}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </Card>
                </div>
              )}
            </TabPanel>
          )}

          {tab === 'expenses' && (
            <TabPanel idBase="group" id="expenses">
              {g.expenses.length === 0 ? (
                <EmptyState icon="receipt" title="No expenses yet" body="Add what you've spent together. We'll split it evenly and keep the math honest."
                  action={<Button variant="primary" icon="plus" onClick={() => setAddOpen(true)}>Add the first expense</Button>} />
              ) : (
                <ul className="card divide-y divide-line">
                  {g.expenses.map((e) => {
                    const idx = e.splitAmong.indexOf(me.id);
                    const myShare = idx >= 0 ? evenSplit(e.amount, e.splitAmong.length)[idx] : 0;
                    return (
                      <li key={e.id} className={cn('flex items-center gap-4 p-4 sm:px-6', e.id.startsWith('tmp_') && 'opacity-60')}>
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-line text-muted"><Icon name={e.icon} /></span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{e.title}</p>
                          <p className="text-xs text-muted">{name(e.paidBy)} paid · {shortDate(e.date)}{e.id.startsWith('tmp_') && ' · saving…'}</p>
                        </div>
                        <div className="text-right">
                          <p className="tnum text-sm font-medium">{formatPHP(e.amount)}</p>
                          <p className="tnum text-xs text-muted">{idx >= 0 ? `your share ${formatPHP(myShare)}` : 'not in split'}</p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </TabPanel>
          )}

          {tab === 'goals' && <TabPanel idBase="group" id="goals"><Goals g={g} /></TabPanel>}

          {tab === 'members' && (
            <TabPanel idBase="group" id="members">
              <Card className="mb-6 p-0 px-6">
                <Switch label="Show my status to this group" checked={!!g.members.find((m) => m.user.id === me.id)?.shareStatus}
                  description="Members see only a label like “On track”. Never your balance or transactions."
                  onChange={(v) => setGroupShare(g.id, v, me.id)} />
              </Card>
              <ul className="card divide-y divide-line">
                {g.members.map((m) => (
                  <li key={m.user.id} className="flex flex-wrap items-center gap-4 p-4 sm:px-6">
                    <Avatar user={m.user} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{m.user.id === me.id ? `${m.user.name} (you)` : m.user.name}</p>
                      <p className="text-xs text-muted">@{m.user.username} · joined {timeAgo(m.joinedAt)}</p>
                    </div>
                    {m.shareStatus && m.summary ? <HealthBadge status={m.summary.status} /> : <Badge><Icon name="lock" size={16} />Private</Badge>}
                    {myRole === 'owner' && m.role !== 'owner' ? (
                      <select aria-label={`Role for ${m.user.name}`} value={m.role} onChange={(e) => setRole(g.id, m.user.id, e.target.value as 'admin' | 'member')}
                        className="h-8 rounded-sm border border-line bg-surface px-2 text-sm">
                        <option value="admin">Admin</option><option value="member">Member</option>
                      </select>
                    ) : <Badge tone={m.role === 'owner' ? 'accent' : 'neutral'}>{m.role === 'owner' && <Icon name="crown" size={16} />}{m.role[0].toUpperCase() + m.role.slice(1)}</Badge>}
                    {(myRole === 'owner' || myRole === 'admin') && m.role !== 'owner' && m.user.id !== me.id && (
                      <button className="text-sm text-muted hover:text-danger" onClick={() => removeMember(g.id, m.user.id, m.user.name.split(' ')[0])} aria-label={`Remove ${m.user.name}`}>
                        <Icon name="user-minus" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </TabPanel>
          )}

          {tab === 'activity' && (
            <TabPanel idBase="group" id="activity">
              {g.activity.length === 0 ? <EmptyState icon="activity" title="Quiet for now" body="Expenses, payments and new members will show up here." /> : (
                <ol className="relative ml-4 border-l border-line">
                  {g.activity.map((a) => (
                    <li key={a.id} className="mb-6 ml-6">
                      <span className="absolute -left-[5px] mt-2 h-2.5 w-2.5 rounded-full border border-line bg-surface-2" aria-hidden />
                      <p className="text-sm"><b className="font-medium">{name(a.actor)}</b> {a.text}{a.amount ? <span className="tnum text-muted"> · {formatPHP(a.amount)}</span> : null}</p>
                      <p className="text-xs text-muted">{timeAgo(a.at)}</p>
                    </li>
                  ))}
                </ol>
              )}
            </TabPanel>
          )}
        </div>
      </div>

      <AddExpenseModal open={addOpen} onClose={() => setAddOpen(false)} group={g} meId={me.id} />
      <GroupInviteModal open={inviteOpen} onClose={() => setInviteOpen(false)} g={g} canAdd={myRole !== 'member'} />
      <Modal open={!!settleWith} onClose={() => setSettleWith(null)} size="sm" title="Record a payment"
        description="Payments happen outside EvenFold for now. This records it so balances stay correct."
        footer={<><Button variant="ghost" onClick={() => setSettleWith(null)}>Cancel</Button>
          <Button variant="primary" icon="check" onClick={() => { const s = settleWith!; setSettleWith(null); void settle(g.id, s.from, s.to, s.amount, name(s.to)); }}>Mark as paid</Button></>}>
        {settleWith && (
          <div className="flex flex-col items-center gap-2 py-4 text-center">
            <p className="text-sm text-muted">{name(settleWith.from)} → {name(settleWith.to)}</p>
            <p className="tnum text-3xl font-semibold">{formatPHP(settleWith.amount)}</p>
          </div>
        )}
      </Modal>
    </div>
  );
}

function Goals({ g }: { g: Group }) {
  const [open, setOpen] = useState(false);
  const [contrib, setContrib] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [amt, setAmt] = useState('');
  const refresh = () => invalidate(keys.group(g.id));
  const create = async () => {
    if (!name.trim() || !(toCentavos(target) > 0)) return;
    setOpen(false);
    try { await api.addGoal(g.id, name.trim(), toCentavos(target)); toast(`Goal “${name.trim()}” started`); } catch (e) { toast.error((e as Error).message); }
    setName(''); setTarget(''); refresh();
  };
  const add = async () => {
    const c = contrib; const v = toCentavos(amt); setContrib(null); setAmt('');
    if (!c || !(v > 0)) return;
    try { await api.contribute(g.id, c, v); toast(`Added ${formatPHP(v)}. Konting push pa!`); } catch (e) { toast.error((e as Error).message); }
    refresh();
  };
  return (
    <>
      {g.goals.length === 0 ? (
        <EmptyState icon="target" title="No shared goals yet" body="Saving for a trip, a gift or the next bill? Set a target and watch it fill up together."
          action={<Button variant="primary" icon="plus" onClick={() => setOpen(true)}>Start a goal</Button>} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {g.goals.map((goal) => {
            const pct = (goal.saved / goal.target) * 100;
            return (
              <Card key={goal.id}>
                <div className="flex items-start justify-between">
                  <div><p className="font-semibold">{goal.name}</p>{goal.due && <p className="text-xs text-muted">Target date {shortDate(goal.due)}</p>}</div>
                  <Icon name="piggy-bank" className="text-muted" />
                </div>
                <p className="tnum mt-6 text-2xl font-semibold">{formatPHP(goal.saved)} <span className="text-sm font-normal text-muted">of {formatPHP(goal.target)}</span></p>
                <div className="mt-3"><Progress value={pct} label={`${goal.name} progress`} /></div>
                <div className="mt-6 flex items-center justify-between"><span className="tnum text-sm text-muted">{Math.round(pct)}%</span><Button size="sm" icon="plus" onClick={() => setContrib(goal.id)}>Add money</Button></div>
              </Card>
            );
          })}
          <button onClick={() => setOpen(true)} className="flex min-h-48 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-line text-muted transition hover:border-muted/40 hover:text-ink">
            <Icon name="plus" /><span className="text-sm">New goal</span>
          </button>
        </div>
      )}
      <Modal open={open} onClose={() => setOpen(false)} size="sm" title="New shared goal"
        footer={<><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button variant="primary" onClick={create}>Start goal</Button></>}>
        <div className="flex flex-col gap-4">
          <Input label="Goal name" placeholder="e.g. La Union weekend" value={name} onChange={(e) => setName(e.target.value)} data-autofocus />
          <Input label="Target" prefix="₱" inputMode="decimal" placeholder="20,000" value={target} onChange={(e) => setTarget(e.target.value.replace(/[^\d.]/g, ''))} />
        </div>
      </Modal>
      <Modal open={!!contrib} onClose={() => setContrib(null)} size="sm" title="Add to goal"
        footer={<><Button variant="ghost" onClick={() => setContrib(null)}>Cancel</Button><Button variant="primary" onClick={add}>Add</Button></>}>
        <Input label="Amount" prefix="₱" inputMode="decimal" placeholder="500" value={amt} onChange={(e) => setAmt(e.target.value.replace(/[^\d.]/g, ''))} data-autofocus />
      </Modal>
    </>
  );
}

function GroupInviteModal({ open, onClose, g, canAdd }: { open: boolean; onClose: () => void; g: Group; canAdd: boolean }) {
  const { data: conns } = useConnections();
  const candidates = (conns ?? []).filter((c) => c.status === 'connected' && !g.members.some((m) => m.user.id === c.user.id));
  const link = `${location.origin}/join/${g.inviteCode}`;
  const copy = async (text: string, what: string) => { try { await navigator.clipboard.writeText(text); toast(`${what} copied`); } catch { toast.error(`Couldn't copy. Select the ${what.toLowerCase()} and copy it manually.`); } };
  const add = async (uid: string, nm: string) => {
    try { await api.inviteToGroup(g.id, [uid]); invalidate(keys.group(g.id), keys.groups); toast(`${nm} added to ${g.name}`); } catch (e) { toast.error((e as Error).message); }
  };
  return (
    <Modal open={open} onClose={onClose} title={`Invite to ${g.name}`} description="New members can't see anyone's status unless that person opted in.">
      <div className="flex flex-col gap-6">
        <div className="flex items-center gap-2 rounded-md border border-line p-3">
          <span className="min-w-0 flex-1 truncate font-mono text-sm">{link}</span>
          <Button size="sm" icon="copy" onClick={() => copy(link, 'Link')}>Copy link</Button>
        </div>
        <div className="flex items-center justify-between rounded-md border border-line p-3">
          <span className="font-mono text-lg tracking-wider">{g.inviteCode}</span>
          <Button size="sm" icon="copy" onClick={() => copy(g.inviteCode, 'Code')}>Copy code</Button>
        </div>
        {canAdd && (
          <div>
            <p className="mb-2 text-sm font-medium">Add from your connections</p>
            {candidates.length === 0 ? <p className="text-sm text-muted">All your connections are already here.</p> : (
              <ul className="divide-y divide-line">
                {candidates.map((c) => (
                  <li key={c.id} className="flex items-center gap-3 py-2"><Avatar user={c.user} size="sm" /><span className="flex-1 text-sm">{c.user.name}</span>
                    <Button size="sm" icon="plus" onClick={() => add(c.user.id, c.user.name.split(' ')[0])}>Add</Button></li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}

function GroupSkeleton() {
  return (
    <LoadingBlock label="Loading group">
      <Skeleton className="mb-6 h-4 w-32" />
      <div className="flex items-center gap-4"><Skeleton className="h-14 w-14" /><div className="space-y-2"><Skeleton className="h-6 w-56" /><Skeleton className="h-4 w-32" /></div></div>
      <div className="mt-10 grid gap-4 md:grid-cols-3"><Skeleton className="h-40" /><Skeleton className="h-40" /><Skeleton className="h-40" /></div>
      <Skeleton className="mt-10 h-11 w-full" /><Skeleton className="mt-6 h-64 w-full" />
    </LoadingBlock>
  );
}
