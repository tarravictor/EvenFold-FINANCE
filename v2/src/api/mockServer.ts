/**
 * In-browser mock backend. Same async surface a real HTTP client would have,
 * so swapping it out means re-implementing this file only (see docs/08-next-steps.md).
 * State persists in localStorage; latency and failures are simulated.
 */
import { netBalances } from './balances';
import { directory, seed, type DB } from './seed';
import {
  ApiError, type AppNotification, type Connection, type Expense, type Group, type GroupRole, type GroupSummary,
  type ID, type Invite, type Overview, type Preferences, type PrivacySettings, type ShareLevel, type User,
} from './types';
import type { IconName } from '@/icons/Icon';

const KEY = 'evenfold.db.v2';
const SIM_KEY = 'evenfold.sim';

export interface SimSettings { failRate: number; slow: boolean }

function safeGet(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function safeSet(key: string, value: string) {
  try { localStorage.setItem(key, value); } catch { /* private mode: keep in memory */ }
}

let db: DB = load();
function load(): DB {
  const raw = safeGet(KEY);
  if (raw) { try { return JSON.parse(raw) as DB; } catch { /* fall through */ } }
  return seed();
}
function save() { safeSet(KEY, JSON.stringify(db)); }

export function getSim(): SimSettings {
  try { return { failRate: 0, slow: false, ...JSON.parse(safeGet(SIM_KEY) ?? '{}') }; } catch { return { failRate: 0, slow: false }; }
}
export function setSim(s: SimSettings) { safeSet(SIM_KEY, JSON.stringify(s)); }

const clone = <T,>(v: T): T => structuredClone(v);
let seq = Date.now();
const uid = (p: string) => `${p}_${(seq++).toString(36)}`;
const now = () => new Date().toISOString();

/** Wraps every endpoint: latency, optional injected failure, deep-copied result. */
async function endpoint<T>(fn: () => T, { write = false } = {}): Promise<T> {
  const sim = getSim();
  const base = sim.slow ? 1400 : 280;
  await new Promise((r) => setTimeout(r, base + Math.random() * (sim.slow ? 600 : 320)));
  if (sim.failRate > 0 && Math.random() < sim.failRate) {
    throw new ApiError("We couldn't reach EvenFold. Check your connection and try again.", 'network');
  }
  const out = fn();
  if (write) save();
  return clone(out);
}

const meId = () => db.me.id;
const findGroup = (id: ID) => {
  const g = db.groups.find((x) => x.id === id);
  if (!g) throw new ApiError('This group no longer exists, or you were removed from it.', 'not_found');
  return g;
};
const findConn = (id: ID) => {
  const c = db.connections.find((x) => x.id === id);
  if (!c) throw new ApiError('That connection was already removed.', 'not_found');
  return c;
};
const myRole = (g: Group) => g.members.find((m) => m.user.id === meId())?.role;
const requireAdmin = (g: Group) => {
  const r = myRole(g);
  if (r !== 'owner' && r !== 'admin') throw new ApiError('Only owners and admins can do that.', 'forbidden');
};
const randomCode = () => {
  const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return 'EVFN-' + Array.from({ length: 4 }, () => a[Math.floor(Math.random() * a.length)]).join('');
};
const inviteUrl = (code: string) => `${typeof location !== 'undefined' ? location.origin : ''}/join/${code}`;

function notify(n: Omit<AppNotification, 'id' | 'createdAt' | 'read'>) {
  db.notifications.unshift({ ...n, id: uid('n'), createdAt: now(), read: false });
}

function myNet(g: Group) {
  return netBalances(g.members.map((m) => m.user.id), g.expenses, g.settlements)[meId()] ?? 0;
}

/** Demo-only: codes that resolve to someone so the join flow can be tried end to end. */
const DEMO_PERSON_CODES: Record<string, string> = { 'EVFN-TESS': 'u_tess', 'EVFN-JM88': 'u_jm' };

export const api = {
  // ---- account ----
  me: () => endpoint(() => db.me),
  overview: () => endpoint<Overview>(() => {
    let owed = 0, owe = 0;
    for (const g of db.groups) { const n = myNet(g); if (n > 0) owed += n; else owe += -n; }
    return { ...db.overview, owedToMe: owed, iOwe: owe };
  }),
  getPrivacy: () => endpoint(() => db.privacy),
  setPrivacy: (p: Partial<PrivacySettings>) => endpoint(() => (db.privacy = { ...db.privacy, ...p }), { write: true }),
  getPrefs: () => endpoint(() => db.prefs),
  setPrefs: (p: Partial<Preferences>) => endpoint(() => (db.prefs = { ...db.prefs, ...p }), { write: true }),

  // ---- connections ----
  connections: () => endpoint(() => db.connections),
  searchPeople: (q: string) => endpoint<User[]>(() => {
    const s = q.trim().toLowerCase().replace(/^@/, '');
    if (s.length < 2) return [];
    const taken = new Set(db.connections.map((c) => c.user.id));
    return directory.filter((u) => !taken.has(u.id) && (u.username.includes(s) || u.name.toLowerCase().includes(s) || u.email === s)).slice(0, 5);
  }),
  sendRequest: (userId: ID) => endpoint<Connection>(() => {
    const user = directory.find((u) => u.id === userId);
    if (!user) throw new ApiError("We couldn't find that person.", 'not_found');
    if (db.connections.some((c) => c.user.id === userId)) throw new ApiError("You're already connected or have a pending request.", 'invalid');
    const c: Connection = { id: uid('c'), user, status: 'pending_outgoing', via: 'direct', createdAt: now(), myShare: db.privacy.defaultShare, theirSummary: null };
    db.connections.unshift(c);
    return c;
  }, { write: true }),
  respond: (connectionId: ID, accept: boolean) => endpoint(() => {
    const c = findConn(connectionId);
    if (c.status !== 'pending_incoming') throw new ApiError('This request was already handled.', 'invalid');
    if (accept) {
      c.status = 'connected';
      c.myShare = db.privacy.defaultShare;
      notify({ kind: 'connection_accepted', title: `You're now connected with ${c.user.name.split(' ')[0]}`, body: 'Nothing is shared until either of you opts in.' });
    } else {
      db.connections = db.connections.filter((x) => x.id !== connectionId);
    }
    db.notifications.forEach((n) => { if (n.ref?.connectionId === connectionId) { n.resolved = accept ? 'accepted' : 'declined'; n.read = true; } });
    return c;
  }, { write: true }),
  /** Cancels an outgoing request or removes a connection. Sharing stops immediately. */
  removeConnection: (connectionId: ID) => endpoint(() => {
    findConn(connectionId);
    db.connections = db.connections.filter((x) => x.id !== connectionId);
    return true;
  }, { write: true }),
  setShare: (connectionId: ID, level: ShareLevel) => endpoint(() => { const c = findConn(connectionId); c.myShare = level; return c; }, { write: true }),

  // ---- invites ----
  myInvite: () => endpoint<Invite>(() => ({ ...db.myInvite, url: inviteUrl(db.myInvite.code) })),
  regenerateInvite: () => endpoint<Invite>(() => {
    const code = randomCode();
    db.myInvite = { code, url: inviteUrl(code), expiresAt: new Date(Date.now() + 7 * 86400_000).toISOString() };
    return db.myInvite;
  }, { write: true }),
  redeem: (raw: string) => endpoint<{ kind: 'person'; connection: Connection } | { kind: 'group'; groupId: ID }>(() => {
    const code = raw.trim().toUpperCase();
    if (!/^EVFN-[A-Z0-9]{4}$/.test(code)) throw new ApiError('Codes look like EVFN-7K2Q. Check the letters and try again.', 'invalid');
    if (code === db.myInvite.code) throw new ApiError("That's your own code. Share it with a friend instead.", 'invalid');
    const g = db.groups.find((x) => x.inviteCode === code);
    if (g) {
      if (!g.members.some((m) => m.user.id === meId())) {
        g.members.push({ user: db.me, role: 'member', joinedAt: now(), shareStatus: db.privacy.showInGroupsByDefault, summary: null });
        g.activity.unshift({ id: uid('a'), actor: meId(), kind: 'join', text: 'joined the group', at: now() });
      }
      return { kind: 'group', groupId: g.id };
    }
    const personId = DEMO_PERSON_CODES[code];
    const user = directory.find((u) => u.id === personId);
    if (!user) throw new ApiError("This code doesn't match anyone. It may have expired.", 'not_found');
    const existing = db.connections.find((c) => c.user.id === user.id);
    if (existing) return { kind: 'person', connection: existing };
    const c: Connection = { id: uid('c'), user, status: 'pending_outgoing', via: 'code', createdAt: now(), myShare: db.privacy.defaultShare, theirSummary: null };
    db.connections.unshift(c);
    return { kind: 'person', connection: c };
  }, { write: true }),

  // ---- groups ----
  groups: () => endpoint<GroupSummary[]>(() => db.groups.map((g) => ({
    id: g.id, name: g.name, icon: g.icon, memberCount: g.members.length, members: g.members.map((m) => m.user),
    myNet: myNet(g), lastActivityAt: g.activity[0]?.at ?? g.createdAt, myRole: myRole(g) ?? 'member',
  })).sort((a, b) => b.lastActivityAt.localeCompare(a.lastActivityAt))),
  group: (id: ID) => endpoint(() => findGroup(id)),
  createGroup: (input: { name: string; icon: IconName; memberIds: ID[] }) => endpoint<Group>(() => {
    const name = input.name.trim();
    if (!name) throw new ApiError('Give your group a name.', 'invalid');
    const people = input.memberIds.map((id) => db.connections.find((c) => c.user.id === id && c.status === 'connected')?.user).filter(Boolean) as User[];
    const g: Group = {
      id: uid('g'), name, icon: input.icon, createdAt: now(), inviteCode: randomCode(),
      members: [{ user: db.me, role: 'owner', joinedAt: now(), shareStatus: db.privacy.showInGroupsByDefault, summary: null },
        ...people.map((u) => ({ user: u, role: 'member' as GroupRole, joinedAt: now(), shareStatus: false, summary: null }))],
      expenses: [], settlements: [], goals: [],
      activity: [{ id: uid('a'), actor: meId(), kind: 'created', text: 'created the group', at: now() }],
    };
    db.groups.unshift(g);
    return g;
  }, { write: true }),
  addExpense: (groupId: ID, e: Omit<Expense, 'id' | 'date'>) => endpoint<Expense>(() => {
    const g = findGroup(groupId);
    if (e.amount <= 0) throw new ApiError('Enter an amount above ₱0.', 'invalid');
    if (!e.splitAmong.length) throw new ApiError('Pick at least one person to split with.', 'invalid');
    const exp: Expense = { ...e, id: uid('e'), date: now() };
    g.expenses.unshift(exp);
    g.activity.unshift({ id: uid('a'), actor: e.paidBy, kind: 'expense', text: `added ${e.title}`, amount: e.amount, at: now() });
    return exp;
  }, { write: true }),
  settle: (groupId: ID, from: ID, to: ID, amount: number) => endpoint(() => {
    const g = findGroup(groupId);
    g.settlements.unshift({ id: uid('s'), from, to, amount, date: now() });
    const toName = g.members.find((m) => m.user.id === to)?.user.name.split(' ')[0] ?? 'them';
    g.activity.unshift({ id: uid('a'), actor: from, kind: 'settle', text: `settled up with ${to === meId() ? 'you' : toName}`, amount, at: now() });
    return true;
  }, { write: true }),
  addGoal: (groupId: ID, name: string, target: number) => endpoint(() => {
    const g = findGroup(groupId);
    g.goals.push({ id: uid('gg'), name, target, saved: 0 });
    g.activity.unshift({ id: uid('a'), actor: meId(), kind: 'goal', text: `started the goal ${name}`, at: now() });
    return true;
  }, { write: true }),
  contribute: (groupId: ID, goalId: ID, amount: number) => endpoint(() => {
    const g = findGroup(groupId);
    const goal = g.goals.find((x) => x.id === goalId);
    if (!goal) throw new ApiError('That goal was removed.', 'not_found');
    goal.saved += amount;
    g.activity.unshift({ id: uid('a'), actor: meId(), kind: 'goal', text: `added to ${goal.name}`, amount, at: now() });
    return true;
  }, { write: true }),
  inviteToGroup: (groupId: ID, userIds: ID[]) => endpoint(() => {
    const g = findGroup(groupId);
    requireAdmin(g);
    for (const id of userIds) {
      const u = db.connections.find((c) => c.user.id === id)?.user;
      if (u && !g.members.some((m) => m.user.id === id)) {
        g.members.push({ user: u, role: 'member', joinedAt: now(), shareStatus: false, summary: null });
        g.activity.unshift({ id: uid('a'), actor: id, kind: 'join', text: 'joined the group', at: now() });
      }
    }
    return true;
  }, { write: true }),
  setRole: (groupId: ID, userId: ID, role: GroupRole) => endpoint(() => {
    const g = findGroup(groupId);
    if (myRole(g) !== 'owner') throw new ApiError('Only the owner can change roles.', 'forbidden');
    const m = g.members.find((x) => x.user.id === userId);
    if (!m || m.role === 'owner') throw new ApiError("That role can't be changed.", 'invalid');
    m.role = role;
    return true;
  }, { write: true }),
  removeMember: (groupId: ID, userId: ID) => endpoint(() => {
    const g = findGroup(groupId);
    requireAdmin(g);
    g.members = g.members.filter((m) => m.user.id !== userId || m.role === 'owner');
    return true;
  }, { write: true }),
  leaveGroup: (groupId: ID) => endpoint(() => {
    const g = findGroup(groupId);
    if (myNet(g) !== 0) throw new ApiError('Settle up first. You still have an open balance in this group.', 'invalid');
    if (myRole(g) === 'owner' && g.members.length > 1) throw new ApiError('Make someone else the owner before you leave.', 'invalid');
    db.groups = db.groups.filter((x) => x.id !== groupId);
    return true;
  }, { write: true }),
  setGroupShare: (groupId: ID, share: boolean) => endpoint(() => {
    const g = findGroup(groupId);
    const m = g.members.find((x) => x.user.id === meId());
    if (m) { m.shareStatus = share; m.summary = share ? { status: 'on_track', budgetUsedPct: Math.round(db.overview.monthSpent / db.overview.monthBudget * 100) } : null; }
    return true;
  }, { write: true }),

  // ---- notifications ----
  notifications: () => endpoint(() => db.notifications),
  markRead: (id: ID) => endpoint(() => { const n = db.notifications.find((x) => x.id === id); if (n) n.read = true; return true; }, { write: true }),
  markAllRead: () => endpoint(() => { db.notifications.forEach((n) => (n.read = true)); return true; }, { write: true }),

  // ---- demo ----
  reset: () => endpoint(() => { db = seed(); return true; }, { write: true }),
};

export type Api = typeof api;
