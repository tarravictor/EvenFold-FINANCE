export type Health = "on_track" | "watch" | "over_budget";
// What a member shares with a group. budgetPct is read only for older snapshots; new ones send health.
export type Status = { health?: Health; budgetPct?: number; goal?: { name: string; pct: number }; daysLogged?: number };
export type Role = "owner" | "admin" | "member";
export type Member = { user_id: string; display_name: string; status: Status; updated_at: string; role: Role; joined_at: string };
export type GroupIcon = "users" | "home" | "plane" | "utensils" | "heart" | "briefcase" | "gift" | "piggy-bank";
export type Circle = { id: string; name: string; code: string; icon: GroupIcon; created_by: string | null; circle_members: Member[] };
export type Sharing = { budget: boolean; goal: boolean; days: boolean; paused: boolean };
export type GroupExpense = { id: string; title: string; amount_cents: number; paid_by: string; split_among: string[]; spent_on: string; created_by: string | null; created_at: string };
export type PaymentMethod = "cash" | "online";
// method is missing on payments recorded before December 2026.
export type GroupSettlement = { id: string; from_user: string; to_user: string; amount_cents: number; created_at: string; method?: PaymentMethod | null; icon?: string | null };
export type GroupGoal = { id: string; name: string; target_cents: number; saved_cents: number; due: string | null; created_by: string | null; icon?: string | null };
export type GroupActivity = { id: number; actor: string | null; kind: string; text: string; amount_cents: number | null; created_at: string };
export type GroupDetail = { expenses: GroupExpense[]; settlements: GroupSettlement[]; proofs: string[]; goals: GroupGoal[]; activity: GroupActivity[]; settleIcons: SettleIcon[] | null };
/** What a "How to settle up" line is for. The whole list is null until 20261231010000_icons_and_gcash.sql is applied. */
export type SettleIcon = { from_user: string; to_user: string; icon: string };
export type ShareLevel = "none" | "status" | "status_goals";
/** One-to-one friends are switched off: the app is groups only. Saved friend data stays on the server. Set to true to bring the tab back. */
export const friendsEnabled: boolean = false;

export type Connection = { id: string; friend_id: string; friend_name: string; state: "connected" | "pending_incoming" | "pending_outgoing"; my_share: ShareLevel; their_health: Health | null; their_goal: { name: string; pct: number } | null; their_updated_at: string | null; created_at: string };

export const codePattern = /^[A-HJ-NP-Z2-9]{8}$/;
export const groupIcons: GroupIcon[] = ["users", "home", "plane", "utensils", "heart", "briefcase", "gift", "piggy-bank"];
const sharingKey = "evenfold-circle-sharing-v1";
// Privacy by default: nothing is shared with a group until you switch it on.
export const defaultSharing: Sharing = { budget: false, goal: false, days: false, paused: false };

export function readSharing(): Sharing {
  try { return { ...defaultSharing, ...JSON.parse(localStorage.getItem(sharingKey) || "{}") }; } catch { return defaultSharing; }
}
export function writeSharing(value: Sharing) { localStorage.setItem(sharingKey, JSON.stringify(value)); }

let writing = 0;
/** A change to a group is on its way to the server. */
export const groupsSaving = () => writing > 0;
async function call(path: string, method: "GET" | "POST" | "PATCH", body?: unknown, prefer?: string) {
  if (!navigator.onLine) throw new Error("Reconnect to use Groups.");
  const c = window.EVENFOLD_CONFIG;
  if (!c || !window.EVENFOLD_TOKEN) throw new Error("Sign in to use Groups.");
  if (method !== "GET") writing++;
  const response = await fetch(`${c.url}/rest/v1/${path}`, {
    method,
    headers: { apikey: c.key, Authorization: `Bearer ${window.EVENFOLD_TOKEN}`, "Content-Type": "application/json", ...(prefer ? { Prefer: prefer } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(45000),
  }).catch(() => { throw new Error("Could not reach the server. Check your connection and try again."); })
    .finally(() => { if (method !== "GET") writing--; });
  if (!response.ok) {
    const error = await response.json().catch(() => ({})) as { message?: string; code?: string };
    if (error.code === "PGRST202" || error.code === "42P01" || error.code === "42703" || error.code === "PGRST200" || error.code === "PGRST204" || error.code === "PGRST205") throw new Error("Groups are not set up on this server yet.");
    throw new Error(error.message || "Something went wrong. Please try again.");
  }
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}
const rpc = (name: string, args: Record<string, unknown> = {}) => call(`rpc/${name}`, "POST", args);

// The last answer for the group list and for each group you opened, so going back to one shows it at once while the
// latest is fetched. In memory only, and dropped on sign-out. GCash numbers of other people are never kept.
let groups: Circle[] | null = null, epoch = 0;
const details = new Map<string, GroupDetail>();
export const peekCircles = () => groups;
export const keepCircles = (next: Circle[]) => { groups = next; };
export const peekGroup = (id: string) => details.get(id) ?? null;
export function forgetGroups() { epoch++; groups = null; details.clear(); }

// Groups
export async function listCircles() {
  const started = epoch;
  const list = await call("circles?select=id,name,code,icon,created_by,circle_members(user_id,display_name,status,updated_at,role,joined_at)&order=created_at.asc", "GET") as Circle[];
  if (started === epoch) { groups = list; for (const id of details.keys()) if (!list.some(c => c.id === id)) details.delete(id); }
  return list;
}
export const createCircle = (name: string, displayName: string) => rpc("create_circle", { p_name: name, p_display_name: displayName }) as Promise<string>;
export const joinCircle = (code: string, displayName: string) => rpc("join_circle", { p_code: code, p_display_name: displayName }) as Promise<string>;
export const leaveCircle = (id: string) => rpc("leave_circle", { p_circle: id });
export const rotateCode = (id: string) => rpc("rotate_circle_code", { p_circle: id }) as Promise<string>;
export const updateGroup = (id: string, name: string, icon: GroupIcon) => rpc("update_group", { p_circle: id, p_name: name, p_icon: icon });
export const setMemberRole = (id: string, user: string, role: Role) => rpc("set_member_role", { p_circle: id, p_user: user, p_role: role });
export const removeMember = (id: string, user: string) => rpc("remove_member", { p_circle: id, p_user: user });
export const addGroupExpense = (id: string, title: string, cents: number, paidBy: string, splitAmong: string[], spentOn: string) => rpc("add_group_expense", { p_circle: id, p_title: title, p_amount_cents: cents, p_paid_by: paidBy, p_split_among: splitAmong, p_spent_on: spentOn }) as Promise<string>;
export const deleteGroupExpense = (expense: string) => rpc("delete_group_expense", { p_expense: expense });
/** proof is a JPEG data URL; the server requires one for online payments. */
export const recordPayment = (id: string, from: string, to: string, cents: number, method: PaymentMethod, proof: string | null) => rpc("record_payment", { p_circle: id, p_from: from, p_to: to, p_amount_cents: cents, p_method: method, p_proof: proof ? proof.slice(proof.indexOf(",") + 1) : null });
export const loadProof = (payment: string) => rpc("payment_proof", { p_settlement: payment }) as Promise<string | null>;
export const addGroupGoal = (id: string, name: string, targetCents: number, due: string | null) => rpc("add_group_goal", { p_circle: id, p_name: name, p_target_cents: targetCents, p_due: due }) as Promise<string>;
export const setGoalIcon = (goal: string, icon: string) => rpc("set_group_goal_icon", { p_goal: goal, p_icon: icon });
export const setSettleIcon = (id: string, from: string, to: string, icon: string) => rpc("set_settle_icon", { p_circle: id, p_from: from, p_to: to, p_icon: icon });

// GCash number: your own, and one group member at a time when you are about to pay them.
export const myGcashNumber = async (user: string) => ((await call(`payment_details?select=gcash_number&user_id=eq.${user}`, "GET")) as { gcash_number: string }[])[0]?.gcash_number ?? "";
export const setGcashNumber = (number: string | null) => rpc("set_gcash_number", { p_number: number });
export const gcashNumberOf = (id: string, user: string) => rpc("gcash_number_of", { p_circle: id, p_user: user }) as Promise<string | null>;
export const contributeGroupGoal = (goal: string, cents: number) => rpc("contribute_group_goal", { p_goal: goal, p_amount_cents: cents });
export const deleteGroupGoal = (goal: string) => rpc("delete_group_goal", { p_goal: goal });
// Balances need every expense and payment, so read all pages, not just the latest ones.
const pageSize = 500;
async function callAll(path: string) {
  const rows: unknown[] = [];
  for (;;) {
    const page = await call(`${path}&limit=${pageSize}&offset=${rows.length}`, "GET") as unknown[];
    rows.push(...page);
    if (page.length < pageSize) return rows as any[];
  }
}
export async function loadGroup(id: string): Promise<GroupDetail> {
  const q = `circle_id=eq.${id}`, started = epoch;
  const [expenses, settlements, goals, activity, proofs, settleIcons] = await Promise.all([
    callAll(`group_expenses?${q}&order=spent_on.desc,created_at.desc,id.asc`),
    callAll(`group_settlements?${q}&order=created_at.desc,id.asc`),
    call(`group_goals?${q}&order=created_at.asc`, "GET"),
    call(`group_activity?${q}&order=created_at.desc&limit=50`, "GET"),
    // Only proofs you may open come back. Balances matter more, so a problem here never blocks the group.
    callAll(`group_payment_proofs?${q}&select=settlement_id&order=settlement_id.asc`).catch(() => []),
    call(`group_settle_icons?${q}&select=from_user,to_user,icon`, "GET").catch(() => null),
  ]);
  const detail: GroupDetail = { expenses, settlements, goals, activity, proofs: proofs.map((p: { settlement_id: string }) => p.settlement_id), settleIcons };
  if (started === epoch) details.set(id, detail);
  return detail;
}
// The database returns the keys in its own order, so compare them in a fixed one.
const statusText = (status?: Status) => JSON.stringify(status ?? {}, ["budgetPct", "daysLogged", "goal", "health", "name", "pct"]);
/** Saves your status to every group that does not have it yet, in one request. Returns the list as it is now. */
export async function pushStatus(circles: Circle[], userId: string, status: Status) {
  const behind = circles.filter(circle => { const me = circle.circle_members.find(m => m.user_id === userId); return me && statusText(me.status) !== statusText(status); });
  if (!behind.length) return circles;
  await call(`circle_members?user_id=eq.${userId}&circle_id=in.(${behind.map(circle => circle.id).join(",")})`, "PATCH", { status, updated_at: new Date().toISOString() });
  return circles.map(circle => behind.includes(circle) ? { ...circle, circle_members: circle.circle_members.map(m => m.user_id === userId ? { ...m, status } : m) } : circle);
}

// Friends
export const myFriendCode = (displayName: string) => rpc("my_friend_code", { p_display_name: displayName }) as Promise<string>;
export const rotateFriendCode = () => rpc("rotate_friend_code") as Promise<string>;
export const requestConnection = (code: string, displayName: string) => rpc("request_connection", { p_code: code, p_display_name: displayName }) as Promise<"pending" | "connected">;
export const respondConnection = (id: string, accept: boolean) => rpc("respond_connection", { p_id: id, p_accept: accept });
export const removeConnection = (id: string) => rpc("remove_connection", { p_id: id });
export const setConnectionShare = (id: string, level: ShareLevel) => rpc("set_connection_share", { p_id: id, p_level: level });
export const listConnections = () => rpc("list_connections") as Promise<Connection[]>;
export async function pushHealth(userId: string, health: Health | null, goal: { name: string; pct: number } | null) {
  await call("shared_status?on_conflict=user_id", "POST", { user_id: userId, health, goal, updated_at: new Date().toISOString() }, "resolution=merge-duplicates,return=minimal");
}

/** Accepts EVFN-ABCD-EFGH, evfnabcdefgh or ABCDEFGH. Returns the 8-character code or "". */
export function cleanFriendCode(input: string) {
  let c = input.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (c.length === 12 && c.startsWith("EVFN")) c = c.slice(4);
  return codePattern.test(c) ? c : "";
}
export const showFriendCode = (code: string) => `EVFN-${code.slice(0, 4)}-${code.slice(4)}`;

export function inviteLink(code: string) {
  return `${window.location.origin}${import.meta.env.BASE_URL}#join=${code}`;
}
export function friendLink(code: string) {
  return `${window.location.origin}${import.meta.env.BASE_URL}#friend=${code}`;
}
export function healthFromBudget(pct: number | null): Health | null {
  if (pct === null) return null;
  return pct > 100 ? "over_budget" : pct >= 80 ? "watch" : "on_track";
}
export const healthLabel: Record<Health, string> = { on_track: "On track", watch: "Watching spending", over_budget: "Over budget" };

/** Date and 12-hour time in Manila, such as "Dec 28, 2026 · 2:35 PM". */
export function dateTime(iso: string) {
  const at = new Date(iso), part = (options: Intl.DateTimeFormatOptions) => at.toLocaleString("en-US", { ...options, timeZone: "Asia/Manila" });
  return `${part({ month: "short", day: "numeric", year: "numeric" })} · ${part({ hour: "numeric", minute: "2-digit", hour12: true })}`;
}

// Balances. Mirrors group_net() in the migration: leftover centavos go to the first people in the split.
export function evenSplit(total: number, count: number) {
  if (count <= 0) return [];
  const base = Math.floor(total / count), rem = total - base * count;
  return Array.from({ length: count }, (_, i) => base + (i < rem ? 1 : 0));
}
export function netBalances(detail: GroupDetail) {
  const net: Record<string, number> = {};
  const add = (id: string, v: number) => { net[id] = (net[id] ?? 0) + v; };
  for (const e of detail.expenses) { add(e.paid_by, e.amount_cents); evenSplit(e.amount_cents, e.split_among.length).forEach((share, i) => add(e.split_among[i], -share)); }
  for (const s of detail.settlements) { add(s.from_user, s.amount_cents); add(s.to_user, -s.amount_cents); }
  return net;
}
export type Transfer = { from: string; to: string; amount: number };
/** The fewest simple payments that settle everyone (greedy, at most n-1). */
export function simplifyDebts(net: Record<string, number>): Transfer[] {
  const debtors = Object.entries(net).filter(([, v]) => v < 0).map(([id, v]) => ({ id, v: -v })).sort((a, b) => b.v - a.v);
  const creditors = Object.entries(net).filter(([, v]) => v > 0).map(([id, v]) => ({ id, v })).sort((a, b) => b.v - a.v);
  const out: Transfer[] = [];
  let i = 0, j = 0;
  while (i < debtors.length && j < creditors.length) {
    const amount = Math.min(debtors[i].v, creditors[j].v);
    if (amount > 0) out.push({ from: debtors[i].id, to: creditors[j].id, amount });
    debtors[i].v -= amount; creditors[j].v -= amount;
    if (debtors[i].v === 0) i++;
    if (creditors[j].v === 0) j++;
  }
  return out;
}
