import type { AppNotification, Connection, Group, Overview, Preferences, PrivacySettings, User } from './types';

const ago = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();
const ahead = (d: number) => new Date(Date.now() + d * 86400_000).toISOString();

export const ME: User = { id: 'u_me', name: 'Alex Dela Cruz', username: 'alexdc', email: 'alex@example.com', hue: 160 };

export const people: Record<string, User> = {
  bea: { id: 'u_bea', name: 'Bea Ramos', username: 'bearamos', email: 'bea@example.com', hue: 20 },
  carlo: { id: 'u_carlo', name: 'Carlo Mendoza', username: 'carlom', email: 'carlo@example.com', hue: 210 },
  jessa: { id: 'u_jessa', name: 'Jessa Lim', username: 'jessalim', email: 'jessa@example.com', hue: 300 },
  paolo: { id: 'u_paolo', name: 'Paolo Reyes', username: 'paoloreyes', email: 'paolo@example.com', hue: 45 },
  mika: { id: 'u_mika', name: 'Mika Cruz', username: 'mikacruz', email: 'mika@example.com', hue: 260 },
  nico: { id: 'u_nico', name: 'Nico Villanueva', username: 'nicov', email: 'nico@example.com', hue: 120 },
  rina: { id: 'u_rina', name: 'Rina Bautista', username: 'rinab', email: 'rina@example.com', hue: 340 },
};

/** Directory used by "invite by username/email" lookups. */
export const directory: User[] = [...Object.values(people),
  { id: 'u_tess', name: 'Tess Aquino', username: 'tessaq', email: 'tess@example.com', hue: 190 },
  { id: 'u_jm', name: 'JM Santos', username: 'jmsantos', email: 'jm@example.com', hue: 80 },
];

export interface DB {
  me: User;
  overview: Overview;
  connections: Connection[];
  groups: Group[];
  notifications: AppNotification[];
  privacy: PrivacySettings;
  prefs: Preferences;
  myInvite: { code: string; url: string; expiresAt: string };
}

export function seed(): DB {
  const { bea, carlo, jessa, paolo, mika, nico, rina } = people;
  return {
    me: ME,
    overview: {
      balance: 8_642_350,
      monthIncome: 6_500_000,
      monthSpent: 3_118_000,
      monthBudget: 4_500_000,
      savings: { id: 's_me', name: 'Emergency fund', target: 15_000_000, saved: 9_450_000 },
      owedToMe: 0,
      iOwe: 0,
    },
    connections: [
      { id: 'c1', user: bea, status: 'connected', via: 'link', createdAt: ago(24 * 40), myShare: 'status', theirSummary: { status: 'on_track', budgetUsedPct: 54, savingsGoal: { name: 'Japan trip', pct: 72 } } },
      { id: 'c2', user: carlo, status: 'connected', via: 'code', createdAt: ago(24 * 30), myShare: 'status_goals', theirSummary: { status: 'watch', budgetUsedPct: 86 } },
      { id: 'c3', user: jessa, status: 'connected', via: 'group', createdAt: ago(24 * 12), myShare: 'none', theirSummary: null },
      { id: 'c4', user: paolo, status: 'connected', via: 'direct', createdAt: ago(24 * 9), myShare: 'status', theirSummary: { status: 'over_budget', budgetUsedPct: 108 } },
      { id: 'c5', user: mika, status: 'pending_incoming', via: 'code', createdAt: ago(3), myShare: 'none', theirSummary: null },
      { id: 'c6', user: rina, status: 'pending_outgoing', via: 'direct', createdAt: ago(30), myShare: 'none', theirSummary: null },
    ],
    groups: [
      {
        id: 'g_baguio', name: 'Baguio Barkada Trip', icon: 'tent', createdAt: ago(24 * 20), inviteCode: 'EVFN-B4GU',
        members: [
          { user: ME, role: 'owner', joinedAt: ago(24 * 20), shareStatus: true, summary: { status: 'on_track', budgetUsedPct: 69 } },
          { user: bea, role: 'admin', joinedAt: ago(24 * 19), shareStatus: true, summary: { status: 'on_track', budgetUsedPct: 54 } },
          { user: carlo, role: 'member', joinedAt: ago(24 * 19), shareStatus: false, summary: null },
          { user: jessa, role: 'member', joinedAt: ago(24 * 12), shareStatus: true, summary: { status: 'watch', budgetUsedPct: 81 } },
        ],
        expenses: [
          { id: 'e1', title: 'Transient house, 2 nights', amount: 1_200_000, paidBy: 'u_me', splitAmong: ['u_me', 'u_bea', 'u_carlo', 'u_jessa'], icon: 'home', date: ago(24 * 6) },
          { id: 'e2', title: 'Bus tickets', amount: 360_000, paidBy: 'u_bea', splitAmong: ['u_me', 'u_bea', 'u_carlo', 'u_jessa'], icon: 'bus', date: ago(24 * 7) },
          { id: 'e3', title: 'Strawberry farm + pasalubong', amount: 248_000, paidBy: 'u_carlo', splitAmong: ['u_me', 'u_bea', 'u_carlo', 'u_jessa'], icon: 'shopping-bag', date: ago(24 * 5) },
          { id: 'e4', title: 'Dinner at Session Rd', amount: 312_500, paidBy: 'u_jessa', splitAmong: ['u_me', 'u_bea', 'u_carlo', 'u_jessa'], icon: 'utensils', date: ago(24 * 5) },
        ],
        settlements: [{ id: 's1', from: 'u_carlo', to: 'u_me', amount: 150_000, date: ago(24 * 2) }],
        goals: [{ id: 'gg1', name: 'Next trip: La Union', target: 2_000_000, saved: 640_000, due: ahead(90) }],
        activity: [
          { id: 'a1', actor: 'u_carlo', kind: 'settle', text: 'settled up with you', amount: 150_000, at: ago(48) },
          { id: 'a2', actor: 'u_jessa', kind: 'expense', text: 'added Dinner at Session Rd', amount: 312_500, at: ago(24 * 5) },
          { id: 'a3', actor: 'u_carlo', kind: 'expense', text: 'added Strawberry farm + pasalubong', amount: 248_000, at: ago(24 * 5) },
          { id: 'a4', actor: 'u_me', kind: 'expense', text: 'added Transient house, 2 nights', amount: 1_200_000, at: ago(24 * 6) },
          { id: 'a5', actor: 'u_jessa', kind: 'join', text: 'joined the group', at: ago(24 * 12) },
          { id: 'a6', actor: 'u_me', kind: 'created', text: 'created the group', at: ago(24 * 20) },
        ],
      },
      {
        id: 'g_condo', name: 'Unit 12B Bills', icon: 'building', createdAt: ago(24 * 90), inviteCode: 'EVFN-T2BH',
        members: [
          { user: ME, role: 'member', joinedAt: ago(24 * 90), shareStatus: false, summary: null },
          { user: paolo, role: 'owner', joinedAt: ago(24 * 90), shareStatus: true, summary: { status: 'over_budget', budgetUsedPct: 108 } },
          { user: nico, role: 'member', joinedAt: ago(24 * 60), shareStatus: false, summary: null },
        ],
        expenses: [
          { id: 'e5', title: 'Meralco, November', amount: 642_000, paidBy: 'u_paolo', splitAmong: ['u_me', 'u_paolo', 'u_nico'], icon: 'zap', date: ago(24 * 3) },
          { id: 'e6', title: 'Fiber internet', amount: 189_900, paidBy: 'u_me', splitAmong: ['u_me', 'u_paolo', 'u_nico'], icon: 'globe', date: ago(24 * 4) },
          { id: 'e7', title: 'Groceries run', amount: 275_400, paidBy: 'u_nico', splitAmong: ['u_me', 'u_paolo', 'u_nico'], icon: 'shopping-cart', date: ago(24 * 1) },
        ],
        settlements: [],
        goals: [],
        activity: [
          { id: 'b1', actor: 'u_nico', kind: 'expense', text: 'added Groceries run', amount: 275_400, at: ago(24) },
          { id: 'b2', actor: 'u_paolo', kind: 'expense', text: 'added Meralco, November', amount: 642_000, at: ago(72) },
          { id: 'b3', actor: 'u_me', kind: 'expense', text: 'added Fiber internet', amount: 189_900, at: ago(96) },
        ],
      },
    ],
    notifications: [
      { id: 'n1', kind: 'connection_request', title: 'Mika Cruz wants to connect', body: 'Joined with your invite code EVFN-7K2Q.', createdAt: ago(3), read: false, ref: { connectionId: 'c5' } },
      { id: 'n2', kind: 'expense_added', title: 'New expense in Unit 12B Bills', body: 'Nico added Groceries run. Your share is ₱918.00.', createdAt: ago(24), read: false, ref: { groupId: 'g_condo' } },
      { id: 'n3', kind: 'settled', title: 'Carlo settled up', body: 'Carlo paid you ₱1,500.00 for Baguio Barkada Trip.', createdAt: ago(48), read: true, ref: { groupId: 'g_baguio' } },
      { id: 'n4', kind: 'system', title: 'Welcome to EvenFold 2.0', body: 'Friends & Groups is here. Your money stays private until you choose to share.', createdAt: ago(72), read: true },
    ],
    privacy: { defaultShare: 'none', discoverableByUsername: true, discoverableByEmail: false, showInGroupsByDefault: false },
    prefs: { theme: 'dark', reducedMotion: false, onboarded: false, seenWhatsNew: null },
    myInvite: { code: 'EVFN-7K2Q', url: 'https://evenfold.app/i/EVFN-7K2Q', expiresAt: ahead(7) },
  };
}
