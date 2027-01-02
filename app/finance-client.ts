import { ZodError } from "zod";
import { refreshSteps } from "./app-update";
import { isIcon } from "./pick-icon";
import { isBank } from "./banks";
import { addDays, Bill, Entry, Goal, GroupSplit, isWeekStart, reportMonthStart } from "./finance-utils";
import { backupSchema, type BackupData } from "./backup";
import { categories as baseNames, emptyPlanner, type Planner, recurringSchema, debtSchema, nextOccurrence } from "./planner-model";
import { offlineStore } from "./offline-store";
import { offlinePreference } from "./device-settings";

type FinanceData = { entries: Entry[]; history: Entry[]; allLoans: Entry[]; bills: Bill[]; goals: Goal[]; groupSplits: GroupSplit[]; monthStart: string; budgetCents: number | null; planner: Planner; weeklyBudgets: Record<string, number> };
type Stored = BackupData;
const empty = (): Stored => ({ entries: [], bills: [], goals: [], groupSplits: [], budgets: {}, ...emptyPlanner() });

declare global { interface Window { EVENFOLD_CONFIG?: { url: string; key: string }; EVENFOLD_TOKEN?: string; EVENFOLD_PRIVACY_CONTACT?: string; EVENFOLD_USER?: string } }
function config() { return typeof window !== "undefined" ? window.EVENFOLD_CONFIG : undefined; }
function amount(value: unknown, zero = false) {
  const n = Number(value);
  if (value === "" || value == null || !Number.isFinite(n) || n < (zero ? 0 : 0.01) || n > 10000000) throw new Error("Enter a valid amount.");
  return Math.round(n * 100);
}
function label(value: unknown, name: string) {
  if (typeof value !== "string" || !value.trim() || value.length > 100) throw new Error(`Enter a valid ${name}.`);
  return value.trim();
}
function asDate(value: unknown) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value)) || new Date(`${value}T12:00:00Z`).toISOString().slice(0, 10) !== value) throw new Error("Choose a valid date.");
  return value;
}
function id(value: unknown) { if (typeof value !== "string" || !/^[a-f0-9-]{36}$/.test(value)) throw new Error("Invalid record."); return value; }
function entryAmount(s: Stored, p: Record<string, unknown>) {
  const source = amount(p.amount);
  if (!p.currency || p.currency === "PHP") return { amountCents: source, source: undefined };
  if (typeof p.currency !== "string" || !["USD", "EUR", "JPY", "SGD", "AUD"].includes(p.currency)) throw new Error("Unsupported currency.");
  const rate = s.exchangeRates[p.currency as keyof Planner["exchangeRates"]];
  if (!rate) throw new Error(`There is no saved exchange rate for ${p.currency}. Enter the amount in PHP instead.`);
  const converted = Math.round(source * rate);
  if (converted < 1 || converted > 1000000000) throw new Error("Converted amount exceeds the supported range.");
  return { amountCents: converted, source: { currency: p.currency as "USD" | "EUR" | "JPY" | "SGD" | "AUD", amountCents: source, rate } };
}
/** The category for an expense. Typing a new name next to "Other" saves it as a custom category, or reuses one with the same name. */
function entryCategory(s: Stored, p: Record<string, unknown>) {
  if (typeof p.newCategory !== "string" || !p.newCategory.trim()) return label(p.category, "category");
  const name = label(p.newCategory, "category");
  const known = [...baseNames, ...s.customCategories].find(x => x.toLocaleLowerCase() === name.toLocaleLowerCase());
  if (known) return known;
  if (s.customCategories.length >= 50) throw new Error("You already have 50 custom categories. Choose one of those instead.");
  s.customCategories.push(name);
  return name;
}
/** Where a goal's money is kept and the interest it earns. Both are optional, and a rate needs a bank. */
function goalBank(p: Record<string, unknown>): Pick<Goal, "bank" | "rate"> {
  if (!p.bank) return {};
  if (!isBank(p.bank)) throw new Error("Choose a bank from the list.");
  if (p.rate === "" || p.rate == null) return { bank: p.bank };
  const rate = Math.round(Number(p.rate) * 10000) / 10000;
  if (!(rate > 0 && rate <= 50)) throw new Error("Enter an interest rate between 0.0001% and 50% per year.");
  return { bank: p.bank, rate };
}
/** When a loan should be repaid. Optional, and never before the money was lent. */
function repayBy(p: Record<string, unknown>, lent: string) {
  if (p.kind !== "loan" || !p.dueDate) return undefined;
  const due = asDate(p.dueDate);
  if (due < lent) throw new Error("The repay by date cannot be before the date you lent the money.");
  return due;
}
/** A toggle says which way it goes (`to`), so replaying it on fresher records cannot flip it back. */
const flip = (to: unknown, now: number) => to === 0 || to === 1 ? to : now ? 0 : 1;
/** Makes one change. `newId` hands out the same ids each time a change is replayed, so later changes can still find what it added. */
function mutate(s: Stored, p: Record<string, unknown>, newId: () => string) {
  switch (p.action) {
    case "import_entries": {
      if (!Array.isArray(p.entries) || p.entries.length > 5000) throw new Error("Import up to 5,000 rows.");
      const checked = backupSchema.parse({ ...empty(), entries: p.entries }).entries;
      const fingerprint = (e: Entry) => JSON.stringify([e.date, e.kind, e.description, e.category, e.borrower, e.amountCents, e.settled]);
      const seen = new Set(s.entries.map(fingerprint));
      for (const entry of checked) { const key = fingerprint(entry); if (!seen.has(key)) { s.entries.push({ ...entry, id: newId() }); seen.add(key); } }
      break;
    }
    case "category_budget": {
      const month = String(p.month); if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error("Choose a month.");
      const category = label(p.category, "category");
      s.categoryBudgets[month] = { ...s.categoryBudgets[month], [category]: amount(p.amount, true) }; break;
    }
    case "recurring_save": {
      const item = recurringSchema.parse({ id: p.id || newId(), name: p.name, category: p.category, amountCents: amount(p.amount), nextDate: p.nextDate, frequency: p.frequency, active: true });
      s.recurring = [...s.recurring.filter(x => x.id !== item.id), { ...s.recurring.find(x => x.id === item.id), ...item }]; break;
    }
    case "recurring_delete": s.recurring = s.recurring.filter(x => x.id !== id(p.id)); break;
    case "recurring_post": {
      const item = s.recurring.find(x => x.id === id(p.id)); if (!item) throw new Error("Schedule not found.");
      if (item.nextDate !== p.expectedDate) throw new Error("This occurrence was already recorded. Refresh your list.");
      s.entries.push({ id: newId(), date: item.nextDate, kind: "expense", description: item.name, category: item.category, borrower: null, amountCents: item.amountCents, settled: 0 });
      item.nextDate = nextOccurrence(item.nextDate, item.frequency); break;
    }
    case "debt_save": {
      const item = debtSchema.parse({ id: p.id || newId(), name: p.name, balanceCents: amount(p.balance, true), apr: Number(p.apr), minimumCents: amount(p.minimum, true) });
      s.debts = [...s.debts.filter(x => x.id !== item.id), { ...s.debts.find(x => x.id === item.id), ...item }]; break;
    }
    case "debt_delete": s.debts = s.debts.filter(x => x.id !== id(p.id)); break;
    case "journal_add": {
      if (typeof p.note !== "string" || !p.note.trim() || p.note.length > 1000) throw new Error("Use 1 to 1,000 characters.");
      s.journal.unshift({ id: newId(), date: asDate(p.date), note: p.note.trim() }); break;
    }
    case "journal_delete": s.journal = s.journal.filter(x => x.id !== id(p.id)); break;
    case "budget": { const week = asDate(p.weekStart); if (!isWeekStart(week)) throw new Error("Choose a valid week."); s.budgets[week] = amount(p.amount, true); break; }
    case "add": { const week = asDate(p.weekStart), date = asDate(p.date); if (!isWeekStart(week) || date < week || date >= addDays(week, 7)) throw new Error("Choose a date in this week."); if (p.kind !== "expense" && p.kind !== "loan") throw new Error("Choose an entry type."); s.entries.unshift({ id: newId(), date, kind: p.kind, description: label(p.description, "description"), category: p.kind === "loan" ? "Lent money" : entryCategory(s, p), borrower: p.kind === "loan" ? label(p.borrower, "borrower") : null, ...entryAmount(s,p), settled: 0, dueDate: repayBy(p, date), ...(isIcon(p.icon) ? { icon: p.icon } : {}) }); break; }
    case "edit": { const entry = s.entries.find(e => e.id === id(p.id)); if (!entry) throw new Error("Invalid entry."); const date = asDate(p.date); if (p.kind !== "expense" && p.kind !== "loan") throw new Error("Choose an entry type."); entry.date = date; entry.kind = p.kind; entry.description = label(p.description, "description"); Object.assign(entry, entryAmount(s,p)); entry.category = p.kind === "loan" ? "Lent money" : entryCategory(s, p); entry.borrower = p.kind === "loan" ? label(p.borrower, "borrower") : null; entry.dueDate = repayBy(p, date); if (isIcon(p.icon)) entry.icon = p.icon; else delete entry.icon; break; }
    case "delete": s.entries = s.entries.filter(e => e.id !== id(p.id)); break;
    case "settle": { const e = s.entries.find(e => e.id === id(p.id) && e.kind === "loan"); if (!e) throw new Error("Invalid loan."); e.settled = flip(p.to, e.settled); break; }
    case "add_split": { const date = asDate(p.date), title = label(p.title, "bill name"), totalCents = amount(p.total); if (!Array.isArray(p.people) || p.people.length < 1 || p.people.length > 19) throw new Error("Choose 2 to 20 people."); const names = ["You", ...p.people.map(x => label(x, "person's name"))]; if (new Set(names.map(x => x.toLocaleLowerCase())).size !== names.length || typeof p.payer !== "string" || !names.includes(p.payer)) throw new Error("Choose unique names and a payer."); const splitId = newId(), base = Math.floor(totalCents / names.length), rest = totalCents % names.length; s.groupSplits.unshift({ id: splitId, title, date, totalCents, payer: p.payer, shares: names.map((name, i) => ({ id: newId(), splitId, name, amountCents: base + (i < rest ? 1 : 0), paid: name === p.payer ? 1 : 0 })) }); break; }
    case "toggle_split_share": { const share = s.groupSplits.flatMap(x => x.shares.filter(a => a.name !== x.payer)).find(x => x.id === id(p.id)); if (!share) throw new Error("Invalid share."); share.paid = flip(p.to, share.paid); break; }
    case "delete_split": s.groupSplits = s.groupSplits.filter(x => x.id !== id(p.id)); break;
    case "add_bill": s.bills.push({ id: newId(), name: label(p.name, "bill name"), dueDate: asDate(p.dueDate), amountCents: amount(p.amount), paid: 0 }); break;
    case "toggle_bill": { const b = s.bills.find(x => x.id === id(p.id)); if (!b) throw new Error("Invalid bill."); b.paid = b.paid ? 0 : 1; break; }
    case "delete_bill": s.bills = s.bills.filter(x => x.id !== id(p.id)); break;
    case "add_goal": s.goals.push({ id: newId(), name: label(p.name, "goal name"), targetCents: amount(p.target), savedCents: 0, ...(p.dueDate ? { dueDate: asDate(p.dueDate) } : {}), ...(isIcon(p.icon) ? { icon: p.icon } : {}), ...goalBank(p) }); break;
    case "edit_goal": { const g = s.goals.find(x => x.id === id(p.id)); if (!g) throw new Error("Invalid goal."); g.name = label(p.name, "goal name"); g.targetCents = amount(p.target); if (p.dueDate) g.dueDate = asDate(p.dueDate); else delete g.dueDate; if (isIcon(p.icon)) g.icon = p.icon; const kept = goalBank(p); /* A bank only a newer version knows stays as it is. */ if (kept.bank || isBank(g.bank)) { delete g.bank; delete g.rate; Object.assign(g, kept); } break; }
    case "adjust_goal": { const g = s.goals.find(x => x.id === id(p.id)); if (!g || (p.mode !== "add" && p.mode !== "withdraw")) throw new Error("Choose a valid goal adjustment."); const next = g.savedCents + amount(p.amount) * (p.mode === "add" ? 1 : -1); if (next < 0 || next > 1000000000) throw new Error("That adjustment cannot be saved."); g.savedCents = next; break; }
    case "delete_goal": s.goals = s.goals.filter(x => x.id !== id(p.id)); break;
    default: throw new Error("Unknown action.");
  }
  const savings = s.goals.reduce((n, goal) => n + goal.savedCents, 0);
  const savingsStage = savings >= 100000000 ? 4 : savings >= 10000000 ? 3 : savings >= 2500000 ? 2 : savings >= 500000 ? 1 : 0;
  const dates = [...new Set(s.entries.map(e => e.date))].sort();
  let longest = 0, current = 0;
  for (let i = 0; i < dates.length; i++) {
    current = i && dates[i] === addDays(dates[i - 1], 1) ? current + 1 : 1;
    longest = Math.max(longest, current);
  }
  const streakStage = longest >= 365 ? 4 : longest >= 90 ? 3 : longest >= 30 ? 2 : longest >= 7 ? 1 : 0;
  s.petStage = Math.max(s.petStage, savingsStage, streakStage);
}
/** The server could not be reached, or answered with an error. */
class RequestError extends Error { constructor(message: string, readonly code?: string) { super(message); } }
async function request(path: string, method = "GET", body?: unknown) {
  if (!navigator.onLine) throw new Error("Reconnect to save changes. Offline changes are not queued.");
  const c = config(); if (!c || !window.EVENFOLD_TOKEN) throw new Error("Sign in to access your tracker.");
  // A save that never gets an answer must not hold up the ones behind it.
  const response = await fetch(`${c.url}/rest/v1/${path}`, { method, signal: AbortSignal.timeout(45000), headers: { apikey: c.key, Authorization: `Bearer ${window.EVENFOLD_TOKEN}`, "Content-Type": "application/json", Prefer: method === "GET" ? "" : "return=representation" }, body: body === undefined ? undefined : JSON.stringify(body) })
    .catch(() => { throw new RequestError("Could not reach the server. Check your connection and try again."); });
  if (!response.ok) { const error = await response.json().catch(() => ({})) as { message?: string; code?: string }; throw new RequestError(error.message || "Could not save your data.", error.code); }
  return response.json() as Promise<any>;
}

// Your records are kept in memory after the first load, so changing week or screen does not download them again.
// The copy is replaced when you save, when another device has saved a newer version, and on restore. It is dropped on sign-out.
type Snapshot = { data: Stored; version: number };
type Change = { payload: Record<string, unknown>; ids: string[]; settle: (error?: unknown) => void; done: Promise<void>; from?: Stored; to?: Stored };
const freshFor = 60_000;
let confirmed: Snapshot | null = null, checkedAt = -Infinity, epoch = 0;
let changes: Change[] = [], working = false;
let shown: Stored | null = null;
const listeners = new Set<() => void>();
const emit = () => { shown = null; listeners.forEach(listener => listener()); };
export const onFinanceChange = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export const financeSaving = () => changes.length > 0;
/** Waits for changes that are still being saved, but not for longer than `limit`. */
export const financeSaved = (limit: number) => Promise.race([Promise.allSettled(changes.map(change => change.done)).then(() => {}), new Promise<void>(resolve => setTimeout(resolve, limit))]);
/** On sign-out, or when another account signs in on this device. Nothing that was still waiting is sent for the next account. */
export function forgetFinance() {
  epoch++; confirmed = null; checkedAt = -Infinity; working = false; shown = null;
  const dropped = changes; changes = []; dropped.forEach(change => change.settle(new Error("You signed out before this was saved.")));
}

function keep(next: Snapshot) {
  confirmed = next; checkedAt = performance.now();
  if (offlinePreference() && window.EVENFOLD_USER) void offlineStore(window.EVENFOLD_USER, next).catch(() => {});
}
function applied(base: Stored, change: Change) {
  if (change.to && change.from === base) return change.to;
  const copy = structuredClone(base); let used = 0;
  try {
    mutate(copy, change.payload, () => change.ids[used++] ??= crypto.randomUUID());
    change.to = backupSchema.parse(copy); change.from = base;
  } catch (cause) { throw cause instanceof ZodError ? new Error("Some of those details are not valid. Check them and try again.") : cause; }
  return change.to;
}
/** The saved records plus every change still on its way. */
function current(): Stored | null {
  if (!confirmed) return null;
  if (shown) return shown;
  let data = confirmed.data;
  for (const change of changes) { try { data = applied(data, change); } catch { /* Its own turn reports the problem. */ } }
  return shown = data;
}
/** Someone may have typed a category, such as "shopping", before it became a built-in one. Theirs joins the built-in one, so it is not listed twice. */
function tidyCategories(s: Stored): Stored {
  const builtIn = (name: string) => baseNames.find(x => x.toLocaleLowerCase() === name.toLocaleLowerCase());
  const twins = s.customCategories.filter(builtIn);
  if (!twins.length) return s;
  const rename = (name: string) => twins.includes(name) ? builtIn(name)! : name;
  return { ...s, customCategories: s.customCategories.filter(name => !twins.includes(name)), entries: s.entries.map(e => e.kind === "expense" ? { ...e, category: rename(e.category) } : e) };
}
/** Checks saved records. What the check found is for developers, so people get plain words instead. */
function readStored(data: unknown): Stored {
  const result = backupSchema.safeParse(data);
  if (result.success) return tidyCategories(result.data);
  console.warn("Saved records could not be read", result.error.issues.map(issue => `${issue.code} at ${issue.path.join(".")}`));
  throw new Error(`This version of EvenFold could not open your records. Nothing was deleted. ${refreshSteps()}`);
}
async function download(): Promise<Snapshot> {
  if (!navigator.onLine) {
    if (offlinePreference() && window.EVENFOLD_USER) {
      const saved = await offlineStore<Snapshot>(window.EVENFOLD_USER);
      if (saved) return { ...saved, data: readStored(saved.data) };
    }
    throw new Error("No offline snapshot available. Reconnect to load your records.");
  }
  const rows = await request("finance_state?select=data,version&limit=1") as Snapshot[];
  return rows[0] ? { version: rows[0].version, data: readStored(rows[0].data) } : { data: empty(), version: -1 };
}
/** Makes sure the copy in memory is there and recent. Asks only for the version number first, and downloads when it moved. */
async function refresh(force: boolean) {
  const started = epoch;
  if (confirmed && !force && performance.now() - checkedAt < freshFor) return;
  if (confirmed && !navigator.onLine) return;
  if (confirmed && !force) {
    const rows = await request("finance_state?select=version&limit=1") as { version: number }[];
    if (started !== epoch || !confirmed) return;
    if ((rows[0]?.version ?? -1) <= confirmed.version) { checkedAt = performance.now(); return; }
  }
  const next = await download();
  // A save may have finished while this was on its way. Never go back to an older copy.
  if (started !== epoch || (confirmed && next.version < confirmed.version)) return;
  keep(next); emit();
}
export async function readBackupState() { return download(); }
export async function restoreBackup(data: BackupData, expectedVersion: number) {
  const validated = backupSchema.parse(data);
  const rows = expectedVersion === -1
    ? await request("finance_state?select=version", "POST", { data: validated, version: 0 })
    : await request(`finance_state?version=eq.${expectedVersion}&select=version`, "PATCH", { data: validated, version: expectedVersion + 1 });
  if (!rows.length) throw new Error("Your records changed since preview. Open the backup again before restoring.");
}

function weekOf(s: Stored, weekStart: string): FinanceData {
  const monthStart = reportMonthStart(weekStart);
  return { planner: { petStage: s.petStage, customCategories: s.customCategories, exchangeRates: s.exchangeRates, categoryBudgets: s.categoryBudgets, recurring: s.recurring, debts: s.debts, journal: s.journal }, weeklyBudgets: s.budgets, entries: s.entries.filter(e => e.date >= weekStart && e.date < addDays(weekStart, 7)).sort((a,b) => b.date.localeCompare(a.date)), history: s.entries, allLoans: s.entries.filter(e => e.kind === "loan"), bills: [...s.bills].sort((a,b) => a.dueDate.localeCompare(b.dueDate)), goals: [...s.goals].sort((a,b) => a.name.localeCompare(b.name)), groupSplits: [...s.groupSplits].sort((a,b) => b.date.localeCompare(a.date)), monthStart, budgetCents: s.budgets[weekStart] ?? s.budgets[addDays(weekStart, 1)] ?? null };
}
/** What can be shown right now without asking the server. Null before the first load. */
export function peekFinance(weekStart: string): FinanceData | null { const s = current(); return s && weekOf(s, weekStart); }
export async function loadFinance(weekStart: string, force = false): Promise<FinanceData> {
  if (!config()) { const r = await fetch(`/api/finance?weekStart=${encodeURIComponent(weekStart)}`, { cache: "no-store" }); const d = await r.json() as FinanceData & { error?: string }; if (!r.ok) throw new Error(d.error || "Could not load your data."); return d; }
  await refresh(force);
  const s = current(); if (!s) throw new Error("Could not load your data.");
  return weekOf(s, weekStart);
}

async function send(change: Change, started: number) {
  const stillHere = () => { if (started !== epoch) throw new Error("You signed out before this was saved."); };
  for (let attempt = 0; attempt < 3; attempt++) {
    const remembered = attempt === 0 && !!confirmed;
    if (!remembered) { const next = await download(); stillHere(); keep(next); emit(); }
    const base = confirmed!;
    let data: Stored;
    // The copy in memory may be behind another device, so only a fresh copy can refuse a change.
    try { data = applied(base.data, change); } catch (cause) { if (remembered) continue; throw cause; }
    let rows: unknown[];
    try {
      rows = base.version === -1
        ? await request("finance_state?on_conflict=owner&select=version", "POST", { data, version: 0 })
        : await request(`finance_state?version=eq.${base.version}&select=version`, "PATCH", { data, version: base.version + 1 });
    } catch (cause) { stillHere(); if (base.version === -1 && cause instanceof RequestError && cause.code === "23505") continue; throw cause; }
    stillHere();
    if (rows.length) { keep({ data, version: base.version + 1 }); return; }
  }
  throw new Error("Your data changed in another tab. Please retry.");
}
/** Sends changes one at a time, in the order they were made. */
async function work() {
  if (working) return;
  const started = epoch; working = true;
  while (started === epoch && changes.length) {
    const change = changes[0]; let problem: unknown;
    try { await send(change, started); } catch (cause) { problem = cause ?? new Error("Could not save."); }
    if (started !== epoch) return;
    changes = changes.slice(1); emit();
    change.settle(problem);
    // No answer does not prove that nothing was saved, so look again before the next change.
    if (problem) { checkedAt = -Infinity; await refresh(true).catch(() => {}); }
  }
  if (started === epoch) working = false;
}
/**
 * Shows the change straight away and saves it in the background. `done` settles once the server has it; when it rejects,
 * the change is already off the screen. Throws here, before anything is shown, when the change itself is not valid.
 */
export function changeFinance(payload: Record<string, unknown>): { instant: boolean; done: Promise<void> } {
  if (!navigator.onLine) throw new Error("Reconnect before saving. Offline changes are not queued.");
  if (!config()) return { instant: false, done: fetch("/api/finance", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }).then(async r => { const d = await r.json() as { error?: string }; if (!r.ok) throw new Error(d.error || "Could not save."); }) };
  let settle!: Change["settle"];
  const done = new Promise<void>((resolve, reject) => { settle = error => error ? reject(error) : resolve(); });
  const change: Change = { payload, ids: [], settle, done };
  const now = current();
  let instant = !!now;
  // Refused by the copy in memory: leave the screen alone and let the server's latest copy decide.
  if (now) { try { applied(now, change); } catch { instant = false; } }
  changes = [...changes, change];
  emit(); void work();
  return { instant, done };
}
export async function saveFinance(payload: Record<string, unknown>): Promise<void> { await changeFinance(payload).done; }
