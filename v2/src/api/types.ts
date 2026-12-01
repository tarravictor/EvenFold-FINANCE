import type { IconName } from '@/icons/Icon';
import type { Centavos } from '@/lib/money';

export type ID = string;

export interface User {
  id: ID;
  name: string;
  username: string;
  email: string;
  /** Hue (0-360) for the monochrome avatar ring; kept low-saturation in UI. */
  hue: number;
}

/** What a person has opted to show their connections. Default is 'none'. */
export type ShareLevel = 'none' | 'status' | 'status_goals';

export type HealthStatus = 'on_track' | 'watch' | 'over_budget';

/** The only financial data a connection can ever see, and only with opt-in. */
export interface SharedSummary {
  status: HealthStatus;
  budgetUsedPct: number;
  savingsGoal?: { name: string; pct: number };
}

export type ConnectionStatus = 'pending_incoming' | 'pending_outgoing' | 'connected';

export interface Connection {
  id: ID;
  user: User;
  status: ConnectionStatus;
  via: 'link' | 'code' | 'direct' | 'group';
  createdAt: string;
  /** What I share with this person. Overrides my default. */
  myShare: ShareLevel;
  /** What they chose to share with me. Null when they share nothing. */
  theirSummary: SharedSummary | null;
}

export type GroupRole = 'owner' | 'admin' | 'member';

export interface GroupMember {
  user: User;
  role: GroupRole;
  joinedAt: string;
  shareStatus: boolean;
  summary: SharedSummary | null;
}

export interface Expense {
  id: ID;
  title: string;
  amount: Centavos;
  paidBy: ID;
  splitAmong: ID[];
  icon: IconName;
  date: string;
}

export interface Settlement {
  id: ID;
  from: ID;
  to: ID;
  amount: Centavos;
  date: string;
}

export interface SavingsGoal {
  id: ID;
  name: string;
  target: Centavos;
  saved: Centavos;
  due?: string;
}

export interface ActivityItem {
  id: ID;
  actor: ID;
  kind: 'expense' | 'settle' | 'join' | 'goal' | 'created' | 'role';
  text: string;
  amount?: Centavos;
  at: string;
}

export interface Group {
  id: ID;
  name: string;
  icon: IconName;
  createdAt: string;
  inviteCode: string;
  members: GroupMember[];
  expenses: Expense[];
  settlements: Settlement[];
  goals: SavingsGoal[];
  activity: ActivityItem[];
}

export interface GroupSummary {
  id: ID;
  name: string;
  icon: IconName;
  memberCount: number;
  members: User[];
  /** Positive: others owe me. Negative: I owe. */
  myNet: Centavos;
  lastActivityAt: string;
  myRole: GroupRole;
}

export type NotificationKind = 'connection_request' | 'connection_accepted' | 'group_invite' | 'expense_added' | 'settled' | 'goal' | 'system';

export interface AppNotification {
  id: ID;
  kind: NotificationKind;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  /** Pending actions resolve inline from the notification. */
  ref?: { connectionId?: ID; groupId?: ID };
  resolved?: 'accepted' | 'declined';
}

export interface Overview {
  balance: Centavos;
  monthIncome: Centavos;
  monthSpent: Centavos;
  monthBudget: Centavos;
  savings: SavingsGoal;
  owedToMe: Centavos;
  iOwe: Centavos;
}

export interface Invite {
  code: string;
  url: string;
  expiresAt: string;
}

export interface PrivacySettings {
  defaultShare: ShareLevel;
  discoverableByUsername: boolean;
  discoverableByEmail: boolean;
  showInGroupsByDefault: boolean;
}

export interface Preferences {
  theme: 'dark' | 'light';
  reducedMotion: boolean;
  onboarded: boolean;
  seenWhatsNew: string | null;
}

export class ApiError extends Error {
  constructor(message: string, public code: 'network' | 'not_found' | 'invalid' | 'forbidden' = 'network') {
    super(message);
  }
}
