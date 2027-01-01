"use client";

import { usePhotos } from "./profile-photos";
import { entryIcon, EntryIconField, GoalIconField, goalIcon, isIcon, PickedIcon, type IconKey } from "./pick-icon";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowDownLeft, ArrowRight, ArrowUpRight, BarChart3, CalendarDays, Check, ChevronLeft, ChevronRight, CircleDollarSign, Clock3, Download, FileImage, FileText, LayoutDashboard, List, MessageSquare, MoreHorizontal, Pencil, Plus, Receipt, Target, Trash2, Users, Wallet, LogOut, UserRound, Home as HomeIcon, SettingsGear, History, CircleUser, type AppIcon } from "@/components/icons";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ConfirmDialog, type ConfirmTarget } from "./confirm-dialog";
import { notify, notifyError, startWork } from "./toast";
import { Loader } from "./loader";
import { BusyLabel, LoadingNote, SkeletonRows } from "./progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { addDays, Bill, currentWeekStart, dayLabel, Entry, Goal, goalDue, GroupSplit, money, monthLabel, reportMonthStart, todayInManila, weekDays, weekLabel, weekStartOf } from "./finance-utils";
import { Dashboard } from "./dashboard";
import { Feedback } from "./feedback";
import { Settings } from "./settings";
import { ThemeToggle } from "./theme-toggle";
import { CsvPanel } from "./csv-panel";
import { emptyPlanner, type Planner } from "./planner-model";
import { categories as baseCategories } from "./planner-model";
import { preference, setPreference } from "./device-settings";
import { Sparkles, HandCoins, Settings2, Repeat2, CreditCard } from "@/components/icons";
import { DateField } from "./date-field";
import { SplitBills } from "./split-bills";
import { LegalDialog, LegalTopic } from "./legal";
import { Onboarding } from "./onboarding";
import { Circles, CirclesComingSoon, friendsComingSoon } from "./circles";
import { friendsEnabled, groupsSaving } from "./circles-client";
import { clearPendingInvite, invitedCode } from "./pending-invite";
import { changeFinance, financeSaving, loadFinance, onFinanceChange, peekFinance, saveFinance } from "./finance-client";
import { ReceiptScan } from "./receipt-scan";
import type { ScanResult } from "./receipt-ocr";

type View = "overview" | "activity" | "collect" | "splits" | "goals" | "circles" | "reports" | "feedback" | "settings";
type EntryKind = "expense" | "loan";
type ReportPeriod = "week" | "month" | "year";
// What the confirmation toast says after each kind of save. A caller can pass its own message instead.
function savedMessage(payload: Record<string, unknown>): { message: string; detail?: string } {
  const text = (key: string) => typeof payload[key] === "string" && payload[key] ? String(payload[key]) : undefined;
  switch (payload.action) {
    case "add": return { message: payload.kind === "loan" ? "Loan recorded" : "Expense added", detail: text("description") };
    case "edit": return { message: "Changes saved", detail: text("description") };
    case "delete": return { message: "Entry deleted" };
    case "budget": return { message: "Weekly budget saved" };
    case "add_goal": return { message: "Goal created", detail: text("name") };
    case "edit_goal": return { message: "Goal updated", detail: text("name") };
    case "adjust_goal": return { message: payload.mode === "withdraw" ? "Withdrawal saved" : "Savings added" };
    case "delete_goal": return { message: "Goal deleted" };
    case "delete_bill": return { message: "Bill deleted" };
    case "add_split": return { message: "Split saved", detail: text("title") };
    case "delete_split": return { message: "Split deleted" };
    case "toggle_split_share": return { message: "Payment status updated" };
    case "settle": return { message: "Loan updated" };
    case "import_entries": return { message: "Import complete", detail: "Identical rows already saved were skipped." };
    default: return { message: "Saved" };
  }
}
// What the pill says while that save is on its way.
function savingMessage(payload: Record<string, unknown>) {
  const action = String(payload.action);
  if (action.startsWith("delete")) return "Deleting…";
  switch (action) {
    case "add": return payload.kind === "loan" ? "Recording loan…" : "Adding expense…";
    case "add_goal": return "Creating goal…";
    case "import_entries": return "Importing your entries…";
    case "settle": case "toggle_split_share": return "Updating…";
    default: return "Saving…";
  }
}
/** Names what was taken off the screen after a failed save. */
function undone(payload: Record<string, unknown>) {
  const what = payload.description || payload.title || payload.name;
  return typeof what === "string" && what ? `Your change to “${what}” was undone.` : "Your change was undone.";
}
const navigation: { id: View; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "overview", label: "Home", icon: HomeIcon },
  { id: "activity", label: "Activity", icon: History },
  { id: "collect", label: "To collect", icon: HandCoins },
  { id: "splits", label: "Split bills", icon: CircleDollarSign },
  { id: "goals", label: "Goals", icon: Target },
  { id: "circles", label: "Groups", icon: Users },
  { id: "reports", label: "Reports", icon: FileText },
  { id: "settings", label: "Settings", icon: SettingsGear },
];
// Mobile bottom nav: Home, Settings, Add (centre), Activity, Account. To collect and Split bills stay in the Overview quick actions.
const mobileViews: View[] = ["overview", "settings", "activity"];
// Bottom-nav icons: outline at rest, solid when that tab is open.
const navIcons: Partial<Record<View, AppIcon>> = { overview: HomeIcon, settings: SettingsGear, activity: History };
const pageCopy: Record<View, { title: string; detail: string }> = {
  feedback: { title: "Feedback", detail: "Tell us what to fix or add next." },
  settings: { title: "Settings", detail: "Account, appearance, backups and help." },
  overview: { title: "Home", detail: "This week at a glance." },
  activity: { title: "Activity", detail: "Every expense and loan this week." },
  collect: { title: "To collect", detail: "Loans and group shares not yet paid back." },
  splits: { title: "Split bills", detail: "Share a bill and track who has paid." },
  circles: { title: "Groups", detail: "Shared costs and settling up. Private by default." },
  goals: { title: "Goals", detail: "What you are saving for." },
  reports: { title: "Reports", detail: "Download a record of any week, month or year." },
};
const sum = (entries: Entry[]) => entries.reduce((total, item) => total + item.amountCents, 0);
const greeting = () => {
  const hour = new Date().toLocaleString("en-US", { timeZone: "Asia/Manila", hour: "numeric", hour12: false });
  const value = Number(hour);
  if (value < 12) return "Good morning";
  if (value < 18) return "Good afternoon";
  return "Good evening";
};

function Entries({ entries, onDelete, onEdit, onAdd, hideDate }: { hideDate?: boolean; entries: Entry[]; onDelete: (entry: Entry) => void; onEdit: (entry: Entry) => void; onAdd?: () => void }) {
  const [page, setPage] = useState(0);
  const gesture = useRef<{ x: number; y: number } | null>(null);
  const current = Math.min(page, Math.max(0, Math.ceil(entries.length / 25) - 1));
  if (!entries.length) return <div className="empty-state"><span className="empty-icon"><Wallet size={23}/></span><strong>No entries here yet</strong><p>Add a purchase or money lent to get started.</p>{onAdd && <button type="button" className="primary-button" onClick={onAdd}><Plus size={17}/> Add your first entry</button>}</div>;
  return <div className="transaction-list">{entries.slice(current * 25, (current + 1) * 25).map(entry => {
    const isLoan = entry.kind === "loan";
    return <div className="transaction" key={entry.id} onTouchStart={event => { gesture.current = { x: event.touches[0].clientX, y: event.touches[0].clientY }; }} onTouchEnd={event => { if (!gesture.current) return; const dx = event.changedTouches[0].clientX - gesture.current.x, dy = event.changedTouches[0].clientY - gesture.current.y; gesture.current = null; if (Math.abs(dx) > 85 && Math.abs(dx) > Math.abs(dy) * 1.5) { if (dx > 0) onEdit(entry); else onDelete(entry); } }}>
      <span className={`transaction-symbol ${isLoan ? "lent" : ""}`}><PickedIcon icon={entryIcon(entry)} size={19}/></span>
      <div className="transaction-name"><strong>{entry.description}</strong><span>{entry.source ? `${entry.source.currency} ${(entry.source.amountCents/100).toFixed(2)} · ` : ""}{hideDate ? "" : `${dayLabel(entry.date)} · `}{isLoan ? `${entry.borrower}${entry.settled ? " · Repaid" : " · Money lent"}` : entry.category}</span></div>
      <div className="transaction-value"><b>{money(entry.amountCents)}</b><small>{isLoan ? entry.settled ? "REPAID" : "TO COLLECT" : "SPENT"}</small></div>
      <button className="delete-button" type="button" aria-label={`Edit ${entry.description}`} onClick={() => onEdit(entry)}><Pencil size={16}/></button>
      <button className="delete-button" type="button" aria-label={`Delete ${entry.description}`} onClick={() => onDelete(entry)}><Trash2 size={16}/></button>
    </div>;
  })}{entries.length > 25 && <div className="pagination"><button className="icon-control" aria-label="Previous transactions" disabled={!current} onClick={() => setPage(current - 1)}><ChevronLeft size={18}/></button><span>{current + 1} / {Math.ceil(entries.length / 25)}</span><button className="icon-control" aria-label="Next transactions" disabled={(current + 1) * 25 >= entries.length} onClick={() => setPage(current + 1)}><ChevronRight size={18}/></button></div>}</div>;
}

export default function Home({ welcome = false, accountName = "there", accountEmail, onReady, onAccount, onSignOut }: { welcome?: boolean; onReady?: () => void; accountName?: string; accountEmail?: string; onAccount?: () => void; onSignOut?: () => void }) {
  const myPhoto = usePhotos()[window.EVENFOLD_USER || ""];
  const [planner, setPlanner] = useState<Planner>(emptyPlanner);
  const [weeklyBudgets, setWeeklyBudgets] = useState<Record<string, number>>({});
  const [weekStart, setWeekStart] = useState(currentWeekStart);
  const [currentWeek, setCurrentWeek] = useState(currentWeekStart);
  const [inviteCode] = useState(() => invitedCode("join"));
  const [friendInvite] = useState(() => invitedCode("friend"));
  useEffect(clearPendingInvite, []);
  useEffect(() => {
    if (friendsEnabled || !/^#friend=/.test(window.location.hash)) return;
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    notify("Friend links are no longer used", { detail: "Ask for a group invite code instead, then join from Groups." });
  }, []);
  const [view, setView] = useState<View>(inviteCode || friendInvite ? "circles" : "overview");
  const [search, setSearch] = useState("");
  // Phone nav shrinks while scrolling down and comes back on scroll up (see glass-nav.css).
  const [navCollapsed, setNavCollapsed] = useState(false);
  useEffect(() => { setNavCollapsed(false); }, [view]);
  useEffect(() => {
    let last = window.scrollY, frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const y = window.scrollY, delta = y - last;
        if (y < 40) setNavCollapsed(false);
        else if (delta > 8) setNavCollapsed(true);
        else if (delta < -8) setNavCollapsed(false);
        if (Math.abs(delta) > 8 || y < 40) last = y;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); cancelAnimationFrame(frame); };
  }, []);
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update(); window.addEventListener("online", update); window.addEventListener("offline", update);
    return () => { window.removeEventListener("online", update); window.removeEventListener("offline", update); };
  }, []);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [history, setHistory] = useState<Entry[]>([]);
  const [allLoans, setAllLoans] = useState<Entry[]>([]);
  const [groupSplits, setGroupSplits] = useState<GroupSplit[]>([]);
  const [bills, setBills] = useState<Bill[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [monthStart, setMonthStart] = useState(() => reportMonthStart(weekStart));
  const [budgetCents, setBudgetCents] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [legalTopic, setLegalTopic] = useState<LegalTopic>(null);
  const [tourOpen, setTourOpen] = useState(false);
  const [entryOpen, setEntryOpen] = useState(false);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [billOpen, setBillOpen] = useState(false);
  const [goalOpen, setGoalOpen] = useState(false);
  const [adjustGoal, setAdjustGoal] = useState<Goal | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<ConfirmTarget | null>(null);
  const [editingEntry, setEditingEntry] = useState<Entry | null>(null);
  const [kind, setKind] = useState<EntryKind>("expense");
  const [date, setDate] = useState(currentWeekStart);
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("PHP");
  const [category, setCategory] = useState("Food");
  const [pickedIcon, setPickedIcon] = useState<IconKey | null>(null);
  const [newCategory, setNewCategory] = useState("");
  const [borrower, setBorrower] = useState("");
  const [scanFilled, setScanFilled] = useState<string[]>([]);
  const [budgetInput, setBudgetInput] = useState("");
  const [billName, setBillName] = useState("");
  const [billAmount, setBillAmount] = useState("");
  const [billDate, setBillDate] = useState(todayInManila);
  const [goalName, setGoalName] = useState("");
  const [goalTarget, setGoalTarget] = useState("");
  const [goalDate, setGoalDate] = useState("");
  const [goalGlyph, setGoalGlyph] = useState<IconKey | null>(null);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  function openGoal(goal: Goal | null = null) { setEditingGoal(goal); setGoalName(goal?.name ?? ""); setGoalTarget(goal ? String(goal.targetCents / 100) : ""); setGoalDate(goal?.dueDate ?? ""); setGoalGlyph(isIcon(goal?.icon) ? goal.icon : null); setGoalOpen(true); }
  const [adjustAmount, setAdjustAmount] = useState("");
  const [adjustMode, setAdjustMode] = useState<"add" | "withdraw">("add");
  const [reportPeriod, setReportPeriod] = useState<ReportPeriod>("week");
  const [reportBusy, setReportBusy] = useState<"pdf" | "jpg" | null>(null);
  const [reportLink, setReportLink] = useState<{ url: string; filename: string } | null>(null);
  const requestVersion = useRef(0);
  const loadedWeek = useRef("");
  // Nothing has loaded yet. Lists that cover every week show placeholders only then, not on each week change.
  const firstLoad = loading && !loadedWeek.current;
  // After signing in, the loader stays until the first records arrive: at least 0.7s so it does not flicker, at most 8s.
  const [greetingPhase, setGreetingPhase] = useState<"start" | "ready" | "full" | "done">(welcome ? "start" : "done");
  useEffect(() => {
    if (!welcome) return;
    const ready = window.setTimeout(() => setGreetingPhase(phase => phase === "start" ? "ready" : phase), 700);
    const limit = window.setTimeout(() => setGreetingPhase("done"), 8000);
    return () => { window.clearTimeout(ready); window.clearTimeout(limit); };
  }, [welcome]);
  useEffect(() => { if (greetingPhase === "ready" && !loading) setGreetingPhase("full"); }, [greetingPhase, loading]);
  // Let the bar reach the end before the app opens.
  useEffect(() => { if (greetingPhase !== "full") return; const open = window.setTimeout(() => setGreetingPhase("done"), 320); return () => window.clearTimeout(open); }, [greetingPhase]);
  // The app is on screen and the first-time tour is not in the way.
  useEffect(() => { if (greetingPhase === "done" && !tourOpen && localStorage.getItem("evenfold-tour-v1")) onReady?.(); }, [greetingPhase, tourOpen, onReady]);
  const days = useMemo(() => weekDays(weekStart), [weekStart]);
  const today = todayInManila();
  useEffect(() => {
    const handle = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k" && !document.querySelector('[role="dialog"], [role="alertdialog"]')) {
        event.preventDefault(); openEntry("expense");
      }
    };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, [weekStart]);

  useEffect(() => {
    const timer = setInterval(() => {
      const fresh = currentWeekStart();
      setCurrentWeek(previous => {
        if (previous !== fresh) setWeekStart(selected => selected === previous ? fresh : selected);
        return fresh;
      });
    }, 60000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => { if (!editingEntry && !entryOpen) setDate(days.includes(todayInManila()) ? todayInManila() : days[0]); }, [days, editingEntry, entryOpen]);
  useEffect(() => { if (!localStorage.getItem("evenfold-tour-v1")) setTourOpen(true); }, []);
  const closeTour = useCallback(() => { localStorage.setItem("evenfold-tour-v1", "seen"); setTourOpen(false); }, []);
  useEffect(() => () => { if (reportLink) URL.revokeObjectURL(reportLink.url); }, [reportLink]);
  useEffect(() => { setReportLink(null); }, [weekStart, reportPeriod]);

  const display = useCallback((data: Awaited<ReturnType<typeof loadFinance>>) => {
    loadedWeek.current = weekStart;
    setEntries(data.entries || []); setHistory(data.history || []); setAllLoans(data.allLoans || []);
    setPlanner(data.planner || emptyPlanner());
    setWeeklyBudgets(data.weeklyBudgets || {});
    setBills(data.bills || []); setGoals(data.goals || []); setGroupSplits(data.groupSplits || []);
    setBudgetCents(data.budgetCents ?? null); setMonthStart(data.monthStart || reportMonthStart(weekStart)); setLoading(false);
  }, [weekStart]);
  // Shows the copy in memory straight away, then checks whether another device has saved something newer.
  const load = useCallback(async (force = false) => {
    const request = ++requestVersion.current;
    const ready = peekFinance(weekStart);
    if (ready) { display(ready); setError(""); }
    // Placeholders only for a week that is not on screen yet.
    else if (loadedWeek.current !== weekStart) setLoading(true);
    try {
      const data = await loadFinance(weekStart, force);
      if (request !== requestVersion.current) return;
      display(data); setError("");
    } catch (cause) {
      if (request === requestVersion.current && (force || !ready)) setError(cause instanceof Error ? cause.message : "Could not load your data.");
    } finally { if (request === requestVersion.current) setLoading(false); }
  }, [weekStart, display]);
  // A change was made, saved, or taken back.
  useEffect(() => onFinanceChange(() => { const data = peekFinance(weekStart); if (data) display(data); }), [weekStart, display]);
  // Coming back to the app is when another device is most likely to have changed something.
  useEffect(() => {
    const look = () => { if (document.visibilityState === "visible" && navigator.onLine) void load(); };
    document.addEventListener("visibilitychange", look);
    return () => document.removeEventListener("visibilitychange", look);
  }, [load]);
  // The screen updates before the server has answered, so warn before closing the page in between.
  useEffect(() => {
    const hold = (event: BeforeUnloadEvent) => { if (financeSaving() || groupsSaving()) event.preventDefault(); };
    window.addEventListener("beforeunload", hold);
    return () => window.removeEventListener("beforeunload", hold);
  }, []);
  useEffect(() => { void load(); }, [load]);
  // main.tsx sends this when a sign-in that could not be refreshed (bad connection) is working again.
  useEffect(() => {
    const retry = () => void load(true);
    window.addEventListener("evenfold-reconnected", retry);
    return () => window.removeEventListener("evenfold-reconnected", retry);
  }, [load]);
  /**
   * The change is on screen at once and is saved in the background. A form passes `close`, and `reopen` to bring back
   * what was typed if the save fails. Resolves once the server has answered.
   */
  async function save(payload: Record<string, unknown>, done?: string, form?: { close: () => void; reopen: () => void }) {
    if (!navigator.onLine) { const message = "You are offline. Reconnect before saving; changes are not queued."; setError(message); notifyError("Not saved", message); return false; }
    setError("");
    const finish = startWork(savingMessage(payload));
    let instant = false;
    try {
      const change = changeFinance(payload);
      instant = change.instant;
      if (instant) form?.close(); else setSaving(true);
      await change.done;
      if (!instant) { form?.close(); await load(); }
      const saved = savedMessage(payload); notify(done || saved.message, { detail: done ? undefined : saved.detail }); return true;
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Could not save."; setError(message);
      notifyError("Not saved", instant ? `${message} ${undone(payload)}` : message);
      // Do not cover a form that was opened in the meantime.
      if (instant && !document.querySelector('.tour, [role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]')) form?.reopen();
      return false;
    }
    finally { finish(); setSaving(false); }
  }
  function retry() { const finish = startWork("Trying again…"); void load(true).finally(finish); }
  useEffect(() => {
    const context = (document as Document & { modelContext?: { registerTool: (tool: object, options: { signal: AbortSignal }) => void | Promise<void> } }).modelContext;
    if (!context?.registerTool) return;
    const lifecycle = new AbortController();
    void Promise.resolve(context.registerTool({
      name: "add_finance_entry", title: "Add finance entry", description: "Save an expense or money lent in a Monday–Sunday week.",
      inputSchema: { type: "object", properties: { weekStart: { type: "string" }, date: { type: "string" }, kind: { type: "string", enum: ["expense", "loan"] }, description: { type: "string" }, amount: { type: "number" }, category: { type: "string" }, borrower: { type: "string" } }, required: ["weekStart", "date", "kind", "description", "amount"], additionalProperties: false },
      annotations: { readOnlyHint: false, untrustedContentHint: false },
      async execute(input: unknown) {
        await saveFinance({ action: "add", category: "Other", ...(input as object) });
        await load(); return { saved: true };
      },
    }, { signal: lifecycle.signal })).catch(() => {});
    return () => lifecycle.abort();
  }, [load]);

  const expenses = entries.filter(e => e.kind === "expense");
  const weeklyLoans = entries.filter(e => e.kind === "loan");
  const spent = sum(expenses);
  const groupToCollect = groupSplits.filter(split => split.payer === "You").flatMap(split => split.shares.filter(share => share.name !== "You" && !share.paid).map(share => ({ split, share })));
  const outstanding = sum(allLoans.filter(e => !e.settled)) + groupToCollect.reduce((total, item) => total + item.share.amountCents, 0);
  const unpaidBills = bills.filter(b => !b.paid);
  const upcomingBills = unpaidBills.filter(b => b.dueDate >= today).slice(0, 3);
  const overdueBills = unpaidBills.filter(b => b.dueDate < today);
  const borrowerTotals = useMemo(() => {
    const map = new Map<string, { total: number; entries: Entry[] }>();
    allLoans.forEach(e => { const name = e.borrower || "Unknown"; const item = map.get(name) || { total: 0, entries: [] }; item.entries.push(e); if (!e.settled) item.total += e.amountCents; map.set(name, item); });
    return [...map].sort((a, b) => b[1].total - a[1].total);
  }, [allLoans]);
  const daily = days.map(d => ({ date: d, spent: sum(expenses.filter(e => e.date === d)) }));
  const maxDaily = Math.max(...daily.map(d => d.spent), 1);
  const prevWeekSpent = sum(history.filter(e => e.kind === "expense" && e.date >= addDays(weekStart, -7) && e.date < weekStart));
  const categories = Object.entries(expenses.reduce<Record<string, number>>((acc, e) => { acc[e.category] = (acc[e.category] || 0) + e.amountCents; return acc; }, {})).sort((a, b) => b[1] - a[1]);
  const monthly = history.filter(e => e.date.startsWith(monthStart.slice(0, 7)));
  const monthSpent = sum(monthly.filter(e => e.kind === "expense"));
  const previousMonthDate = new Date(`${monthStart}T12:00:00Z`); previousMonthDate.setUTCMonth(previousMonthDate.getUTCMonth() - 1);
  const previousMonth = previousMonthDate.toISOString().slice(0, 7);
  const previousSpent = sum(history.filter(e => e.kind === "expense" && e.date.startsWith(previousMonth)));
  const monthCategories = Object.entries(monthly.filter(e => e.kind === "expense").reduce<Record<string, number>>((acc, e) => { acc[e.category] = (acc[e.category] || 0) + e.amountCents; return acc; }, {})).sort((a, b) => b[1] - a[1]);
  const trend = Array.from({ length: 6 }, (_, index) => { const d = new Date(`${monthStart}T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() - 5 + index); const key = d.toISOString().slice(0, 7); return { key, label: dayLabel(`${key}-01`, { month: "short" }), spent: sum(history.filter(e => e.kind === "expense" && e.date.startsWith(key))) }; });
  const maxTrend = Math.max(...trend.map(item => item.spent), 1);
  const reportEntries = reportPeriod === "week" ? entries : reportPeriod === "year" ? history.filter(e => e.date.startsWith(monthStart.slice(0, 4))) : monthly;
  const reportName = reportPeriod === "week" ? weekLabel(weekStart) : reportPeriod === "year" ? monthStart.slice(0, 4) : monthLabel(monthStart);

  // Pesos only, unless this account already has a saved rate or the entry being edited is in another currency.
  const entryCurrencies = ["PHP", ...(["USD", "EUR", "JPY", "SGD", "AUD"] as const).filter(code => planner.exchangeRates[code] || editingEntry?.source?.currency === code)];
  function openEntry(type: EntryKind) { setEditingEntry(null); setKind(type); setDate(days.includes(todayInManila()) ? todayInManila() : days[0]); setDescription(""); setAmount(""); setCurrency("PHP"); setBorrower(""); setCategory("Food"); setNewCategory(""); setPickedIcon(null); setScanFilled([]); setEntryOpen(true); }
  function applyScan(result: ScanResult) {
    const filled: string[] = [], notes: string[] = [];
    if (result.totalCents !== null) { setCurrency("PHP"); setAmount((result.totalCents / 100).toFixed(2)); filled.push("amount"); }
    if (result.store) { setDescription(result.store); filled.push("description"); }
    if (result.category && [...baseCategories, ...planner.customCategories].includes(result.category)) { setCategory(result.category); filled.push("category"); }
    if (result.date && days.includes(result.date)) { setDate(result.date); filled.push("date"); }
    else if (result.date) {
      // Weeks run Monday to Sunday, so move to the receipt's week.
      const receiptWeek = weekStartOf(result.date);
      if (weekDays(receiptWeek).includes(result.date)) { setWeekStart(receiptWeek); setDate(result.date); filled.push("date"); notes.push(`Moved to ${weekLabel(receiptWeek)} to match the receipt date.`); }
      else notes.push(`The receipt is dated ${dayLabel(result.date, { weekday: "long", month: "short", day: "numeric" })}, which no week here includes. Pick the closest day.`);
    }
    if (result.totalSource === "largest") notes.push("No TOTAL line was found, so the largest amount is used. Please double-check it.");
    if (result.totalSource === "cash-change") notes.push("The total was worked out as cash paid minus change.");
    setScanFilled(filled);
    return notes;
  }
  function editEntry(entry: Entry) { setScanFilled([]); setNewCategory(""); const nextKind: EntryKind = entry.kind === "loan" ? "loan" : "expense"; setEditingEntry(entry); setKind(nextKind); setDate(entry.date); setDescription(entry.description); setAmount(String((entry.source?.amountCents ?? entry.amountCents) / 100)); setCurrency(entry.source?.currency || "PHP"); setBorrower(entry.borrower || ""); setCategory(nextKind === "loan" ? "Food" : entry.category || "Food"); setPickedIcon(isIcon(entry.icon) ? entry.icon : null); setEntryOpen(true); }
  async function exportFile(format: "pdf" | "jpg") {
    setReportBusy(format); setError("");
    const finish = startWork(`Creating your ${format.toUpperCase()}…`);
    // Drawing the report blocks the page, so let the question close and the spinner appear first.
    for (let tries = 0; tries === 0 || (tries < 20 && document.querySelector("[role=alertdialog]")); tries++) await new Promise(resolve => setTimeout(resolve, 60));
    try { const { downloadReport } = await import("./report"); const result = await downloadReport({ period: reportPeriod, weekStart, monthStart, entries: reportEntries, allLoans, groupSplits, budgetCents, bills, goals }, format); setReportLink(result); notify(`${format.toUpperCase()} report ready`, { detail: "Use the download link to save it." }); }
    catch (cause) { const message = cause instanceof Error ? cause.message : "Could not generate report."; setError(message); notifyError("Report not created", message); }
    finally { finish(); setReportBusy(null); }
  }
  const go = (next: View) => { setView(next); window.scrollTo({ top: 0 }); };
  const startTour = () => { setView("overview"); window.scrollTo({ top: 0, behavior: "smooth" }); window.setTimeout(() => setTourOpen(true), 180); };
  // Routine, reversible saves run straight away (the user already pressed a submit button); only deletes, sign-out and report generation ask again.
  function confirmChange(target: ConfirmTarget) {
    if (target.tone !== "danger" && /^(Save|Add|Create)\b/.test(target.title)) { void target.onConfirm(); return; }
    setConfirmTarget(target);
  }
  function confirmDelete(label: string, action: "delete" | "delete_bill" | "delete_goal" | "delete_split", id: string) {
    const noun = action === "delete_bill" ? "bill" : action === "delete_goal" ? "goal" : action === "delete_split" ? "group split" : "entry";
    confirmChange({
      title: `Delete this ${noun}?`,
      detail: `${label} will be removed. This cannot be undone.`,
      confirmLabel: "Delete",
      tone: "danger",
      onConfirm: () => save({ action, id }),
    });
  }
  function confirmStatus(title: string, detail: string, confirmLabel: string, payload: Record<string, unknown>, done?: string) {
    confirmChange({ title, detail, confirmLabel, onConfirm: () => save(payload, done) });
  }
  function confirmReport(format: "pdf" | "jpg") {
    confirmChange({
      title: `Generate ${format.toUpperCase()} report?`,
      detail: `This will create a downloadable ${reportPeriod} report for ${reportName}.`,
      confirmLabel: `Generate ${format.toUpperCase()}`,
      onConfirm: () => exportFile(format),
    });
  }

  if (greetingPhase !== "done") return <Loader title={accountName === "there" ? undefined : `Welcome, ${accountName}`} label="Getting your finances ready" done={greetingPhase === "full"}/>;

  return <Tabs value={view} onValueChange={value => go(value as View)} className="app-shell">
    <aside className="sidebar"><div className="app-brand"><img className="logo-img" src={`${import.meta.env.BASE_URL}app-icon.svg`} alt="" width={40} height={40}/><span><b>EvenFold</b><small>FINANCE</small></span></div><button type="button" className="side-add" onClick={() => openEntry("expense")}><span aria-hidden="true"><Plus size={20}/></span>Add entry</button><p className="nav-caption">YOUR SPACE</p><TabsList className="side-nav" aria-label="Main navigation">{navigation.map(({ id, label, icon: Icon }) => <TabsTrigger key={id} value={id}><Icon size={20} active={view === id}/><span>{label}</span></TabsTrigger>)}</TabsList><div className="sidebar-bottom"><button type="button" className="side-account" aria-haspopup="dialog" onClick={() => onAccount ? onAccount() : go("settings")}><span className="side-avatar" aria-hidden="true">{myPhoto ? <img src={myPhoto} alt="" width={40} height={40} decoding="async"/> : accountName.slice(0, 1).toUpperCase()}</span><span><b>{accountName === "there" ? "Your account" : accountName}</b><small>Account</small></span><CircleUser size={20}/></button></div></aside>
    <div className="app-main"><header className="app-top"><div className="mobile-brand"><img className="logo-img" src={`${import.meta.env.BASE_URL}app-icon.svg`} alt="" width={36} height={36}/><span><b>EvenFold</b><small>FINANCE</small></span></div><div className="app-top-left"><span className="top-context">EVENFOLD FINANCE</span><span className="top-divider"/><span className="top-status">{greeting()}, {accountName}</span></div><div className="app-top-actions"><ThemeToggle/><button type="button" onClick={() => go("settings")} className="avatar" title="Open settings" aria-label={accountEmail ? `Signed in as ${accountEmail}` : "Private account"}>{myPhoto ? <img src={myPhoto} alt="" width={40} height={40} decoding="async"/> : accountName.slice(0, 1).toUpperCase()}</button><button type="button" className="top-logout" title="Sign out" aria-label="Sign out" disabled={!onSignOut} onClick={() => confirmChange({ title: "Sign out?", detail: "Your cloud records stay saved. The offline copy for this account will be removed from this browser.", confirmLabel: "Sign out", onConfirm: () => onSignOut?.() })}><LogOut size={18}/></button></div></header>
      <a className="skip-link" href="#main-content">Skip to content</a><main id="main-content" className="content" tabIndex={-1}><div className="page-heading"><div><h1>{pageCopy[view].title}</h1><p className="heading-copy">{pageCopy[view].detail}</p></div><button className="primary-button heading-add" onClick={() => openEntry("expense")}><Plus size={18}/> Add entry</button></div>
        {(["overview", "activity", "insights", "reports"] as View[]).includes(view) && <div className="week-toolbar"><div className="week-label"><CalendarDays size={20}/><div><small>SELECTED WEEK · MONDAY–SUNDAY</small><strong>{weekLabel(weekStart)}</strong>{weekStart !== currentWeek && <button type="button" className="week-today-link" onClick={() => setWeekStart(currentWeek)}>Back to this week</button>}</div></div><div className="week-controls"><button aria-label="Previous week" onClick={() => setWeekStart(w => addDays(w, -7))}><ChevronLeft size={20}/></button><button aria-label="Next week" onClick={() => setWeekStart(w => addDays(w, 7))}><ChevronRight size={20}/></button></div></div>}
        {offline && <p className="offline-notice" role="status">You are offline. Displayed records may be out of date. Reconnect to save changes or create a cloud backup.</p>}
        {error && <div className="error-banner" role="alert">{error}<button onClick={retry}>Retry</button></div>}
        <TabsContent value="overview" className="view-content wallet-overview">
          <Dashboard loading={loading} spent={spent} prevSpent={prevWeekSpent} customCategories={planner.customCategories} daily={daily} today={todayInManila()} outstanding={outstanding} budgetCents={budgetCents} goals={goals} categories={categories} recent={entries} loans={allLoans} groupToCollect={groupToCollect} go={go} onExport={() => go("reports")} onAddExpense={() => openEntry("expense")} onAddLoan={() => openEntry("loan")} onAddGoal={() => openGoal()} onBudget={() => { setBudgetInput(budgetCents === null ? "" : String(budgetCents / 100)); setBudgetOpen(true); }}/>
</TabsContent>
        <TabsContent value="activity" className="view-content"><div className="activity-actions"><span>{loading ? "Loading this week…" : `${entries.length} entries in this week`}</span><div><button className="outline-button" onClick={() => openEntry("loan")}><ArrowDownLeft size={17}/> Money lent</button><button className="primary-button" onClick={() => openEntry("expense")}><Plus size={17}/> Expense</button></div></div><label className="activity-search"><span className="sr-only">Search this week</span><input type="search" placeholder="Search merchant, category or borrower" value={search} onChange={event => setSearch(event.target.value)} /></label><section className="surface activity-surface">{loading ? <SkeletonRows rows={6} label="Loading this week"/> : days.map(day => { const found = entries.filter(e => e.date === day && `${e.description} ${e.category} ${e.borrower || ""}`.toLowerCase().includes(search.trim().toLowerCase())); return <div key={day} className="day-group" data-empty={!found.length || undefined}><div className="day-heading"><h2>{dayLabel(day, { weekday: "long", month: "long", day: "numeric" })}</h2><span>{found.length ? `${money(sum(found.filter(e => e.kind === "expense")))} spent` : search.trim() ? "No matches" : "No entries"}</span></div>{found.length > 0 && <Entries hideDate entries={found} onEdit={editEntry} onDelete={entry => confirmDelete(entry.description, "delete", entry.id)}/>}</div>; })}</section></TabsContent>
        <TabsContent value="collect" className="view-content"><div className="collect-banner"><div className="collect-symbol"><ArrowDownLeft size={25}/></div><div><span>OUTSTANDING ACROSS ALL WEEKS</span><strong className={firstLoad ? "is-loading" : undefined}>{money(outstanding)}</strong><p>Loans and group shares stay here until you mark them settled.</p></div><button className="light-button" onClick={() => openEntry("loan")}><Plus size={17}/> Add money lent</button></div>{firstLoad ? <section className="surface"><SkeletonRows label="Loading what you are owed"/></section> : borrowerTotals.length ? <div className="borrower-grid">{borrowerTotals.map(([name, data]) => <section className="surface borrower-card" key={name} data-settled={data.total === 0 || undefined}><div className="borrower-head"><span className="borrower-avatar">{name.slice(0, 1).toUpperCase()}</span><div><h2>{name}</h2><small>{data.entries.length} {data.entries.length === 1 ? "entry" : "entries"}</small></div><strong>{data.total === 0 ? "All repaid" : money(data.total)}</strong></div><div className="borrower-lines">{data.entries.map(e => <div className="borrower-line" key={e.id}><span className="dash-cat-icon"><PickedIcon icon={entryIcon(e)}/></span><div><b>{e.description}</b><small>{dayLabel(e.date)}{e.settled ? " · Repaid" : ""}</small></div><div><strong>{money(e.amountCents)}</strong><button disabled={saving} onClick={() => editEntry(e)}>Edit</button><button disabled={saving} onClick={() => confirmStatus(e.settled ? "Mark this loan unpaid?" : "Mark this loan repaid?", `${e.description} for ${money(e.amountCents)} will be updated.`, e.settled ? "Mark unpaid" : "Mark repaid", { action: "settle", id: e.id, to: e.settled ? 0 : 1 }, e.settled ? "Marked unpaid" : "Marked repaid")}>{e.settled ? "Mark unpaid" : "Mark repaid"}</button></div></div>)}</div></section>)}</div> : !groupToCollect.length ? <section className="surface"><div className="empty-state"><span className="empty-icon"><Users size={22}/></span><strong>No loans recorded</strong><p>Add a borrower whenever you lend money.</p><button className="primary-button" onClick={() => openEntry("loan")}>Add money lent</button></div></section> : null}{groupToCollect.length > 0 && <section className="surface group-collect"><div className="surface-heading"><div><h2>Shares to collect</h2></div><button className="link-button" onClick={() => go("splits")}>See splits</button></div>{groupToCollect.map(({ split, share }) => <div className="preview-row" key={share.id}><div><strong>{share.name}</strong><small>{split.title} · {dayLabel(split.date)}</small></div><b>{money(share.amountCents)}</b></div>)}</section>}</TabsContent>
        <TabsContent value="splits" className="view-content"><SplitBills splits={groupSplits} saving={saving} loading={loading} error={error} onSave={save} onConfirm={confirmChange}/></TabsContent>
        <TabsContent value="goals" className="view-content"><div className="section-toolbar"><div>{firstLoad ? <LoadingNote text="Loading your goals…"/> : <p className="goal-summary"><b>{money(goals.reduce((total, goal) => total + goal.savedCents, 0))}</b> saved across {goals.length} {goals.length === 1 ? "goal" : "goals"}</p>}<p className="goal-note">Tracked separately from your spending.</p></div><button className="primary-button" onClick={() => openGoal()}><Plus size={17}/> New goal</button></div>{firstLoad ? <section className="surface"><SkeletonRows label="Loading your goals"/></section> : goals.length ? <div className="goal-grid">{goals.map(goal => { const progress = Math.min(100, Math.round(goal.savedCents / goal.targetCents * 100)), due = goalDue(goal); return <section className="surface goal-card" key={goal.id}><div className="goal-card-head"><span className="goal-icon" aria-hidden="true"><PickedIcon icon={goalIcon(goal)}/></span><h2>{goal.name}</h2><button type="button" aria-label={`Edit ${goal.name}`} className="delete-button" onClick={() => openGoal(goal)}><Pencil size={16}/></button><button aria-label={`Delete ${goal.name}`} className="delete-button" onClick={() => confirmDelete(goal.name, "delete_goal", goal.id)}><Trash2 size={16}/></button></div><strong>{money(goal.savedCents)}</strong><p>of {money(goal.targetCents)} target</p><p className="goal-due"><CalendarDays size={16}/>{due ? <span>{due.date}{due.left && <> · <b data-late={due.late || undefined}>{due.left}</b></>}</span> : <span>No due date</span>}</p><div className="goal-progress-label"><span>Progress</span><b>{progress}%</b></div><div className="goal-track"><i style={{ width: `${progress}%` }}/></div><div className="goal-actions"><button className="primary-button" onClick={() => { setAdjustGoal(goal); setAdjustMode("add"); setAdjustAmount(""); }}>Add savings</button><button className="outline-button" onClick={() => { setAdjustGoal(goal); setAdjustMode("withdraw"); setAdjustAmount(""); }}>Withdraw</button></div></section>; })}</div> : <section className="surface"><div className="empty-state"><span className="empty-icon"><Target size={22}/></span><strong>No savings goals yet</strong><p>Set a target and track your progress.</p><button className="primary-button" onClick={() => openGoal()}>Create goal</button></div></section>}</TabsContent>
        <TabsContent value="circles" className="view-content">{friendsComingSoon ? <CirclesComingSoon/> : <Circles userId={window.EVENFOLD_USER} displayName={accountName === "there" ? "" : accountName} inviteCode={inviteCode} friendInvite={friendInvite} active={view === "circles"} onConfirm={confirmChange} onNotice={notify} mine={{ budgetPct: budgetCents ? Math.round(spent / budgetCents * 100) : null, goal: goals[0] && goals[0].targetCents ? { name: goals[0].name, pct: Math.min(100, Math.round(goals[0].savedCents / goals[0].targetCents * 100)) } : null, daysLogged: new Set(expenses.map(e => e.date)).size }}/>}</TabsContent>
        <TabsContent value="reports" className="view-content"><section className="report-card"><div className="report-visual"><div className="paper"><span className="paper-brand">EVENFOLD / FINANCE</span><div className="paper-line big"/><div className="paper-line"/><div className="paper-boxes"><i/><i/><i/></div><div className="paper-line"/><div className="paper-line short"/><div className="paper-line"/></div></div><div className="report-info"><h2>Download a report</h2><p>Spending, categories, transactions, loans, group shares, bills and goals for the period you pick.</p><div className="kind-switch report-switch"><button className={reportPeriod === "week" ? "active" : ""} aria-label="Selected week" aria-pressed={reportPeriod === "week"} onClick={() => setReportPeriod("week")}>Week</button><button className={reportPeriod === "month" ? "active" : ""} aria-label="Selected month" aria-pressed={reportPeriod === "month"} onClick={() => setReportPeriod("month")}>Month</button><button className={reportPeriod === "year" ? "active" : ""} aria-label="Selected year" aria-pressed={reportPeriod === "year"} onClick={() => setReportPeriod("year")}>Year</button></div><div className="report-selection"><strong>{reportName}</strong><span>{loading ? "Loading entries…" : <>{reportEntries.length} entries · {money(sum(reportEntries.filter(e => e.kind === "expense")))} spent</>}</span></div><div className="report-buttons"><button className="primary-button" disabled={loading || !!reportBusy} onClick={() => confirmReport("pdf")}><BusyLabel busy={reportBusy === "pdf"} text="Creating PDF…"><FileText size={18}/>Generate PDF</BusyLabel></button><button className="outline-button" disabled={loading || !!reportBusy} onClick={() => confirmReport("jpg")}><BusyLabel busy={reportBusy === "jpg"} text="Creating JPG…"><FileImage size={18}/>Generate JPG</BusyLabel></button></div><small className="report-note"><Download size={14}/> Generated in your browser. Use the ready link to save it.</small>{reportLink && <a className="report-ready" href={reportLink.url} download={reportLink.filename}>Report ready: download {reportLink.filename} <ArrowRight size={15}/></a>}</div></section><CsvPanel entries={history} save={save}/></TabsContent>
        <TabsContent value="feedback" className="view-content"><Feedback/></TabsContent>
        <TabsContent value="settings" className="view-content"><Settings reload={() => load(true)} onAccount={onAccount} onFeedback={() => go("feedback")} onLegal={setLegalTopic} onTour={startTour} onSignOut={() => confirmChange({ title: "Sign out?", detail: "Your cloud records stay saved. The offline copy for this account will be removed from this browser.", confirmLabel: "Sign out", onConfirm: () => onSignOut?.() })}/></TabsContent>
        <footer className="app-footer"><span className="footer-brand"><span className="app-brand footer-logo" role="img" aria-label="EvenFold Finance"><img className="logo-img" src={`${import.meta.env.BASE_URL}app-icon.svg`} alt="" width={32} height={32} loading="lazy" decoding="async"/><span aria-hidden="true"><b>EvenFold</b><small>FINANCE</small></span></span></span><div className="footer-links"><button type="button" onClick={startTour}>How to use</button><button type="button" onClick={() => go("feedback")}>Send feedback</button><button type="button" onClick={() => setLegalTopic("privacy")}>Privacy · RA 10173</button><button type="button" onClick={() => setLegalTopic("terms")}>Terms &amp; conditions</button></div></footer>
      </main></div>
    {/* Only keyboard focus re-opens the shrunken bar. A tap also focuses, and growing the bar mid-tap moved the button away and lost the tap. */}
    <nav className="bottom-nav" aria-label="Main navigation" data-collapsed={navCollapsed ? "true" : undefined} onFocus={event => { if (event.target.matches(":focus-visible")) setNavCollapsed(false); }}>{[...mobileViews.map(id => { const item = navigation.find(link => link.id === id)!; return { key: id, label: id === "overview" ? "Home" : item.label, Icon: navIcons[id] ?? item.icon, active: view === id, onClick: () => go(id) }; }), { key: "account", label: "Account", Icon: CircleUser, active: false, onClick: () => onAccount ? onAccount() : go("settings") }].map(({ key, label, Icon, active, onClick }, index) => <div className="bottom-nav-slot" key={key}>{index === 2 && <button type="button" className="nav-add" aria-label="Add entry" onClick={() => openEntry("expense")}><span><img src={`${import.meta.env.BASE_URL}add-icon.svg`} alt="" width={56} height={56}/></span><small>Add</small></button>}<button type="button" className={active ? "active" : ""} aria-current={active ? "page" : undefined} aria-haspopup={key === "account" ? "dialog" : undefined} onClick={onClick}><Icon size={24} active={active}/><span>{label}</span></button></div>)}</nav>
    <Onboarding open={tourOpen} onClose={closeTour}/><LegalDialog topic={legalTopic} onClose={() => setLegalTopic(null)}/>
    <Dialog open={entryOpen} onOpenChange={open => { setEntryOpen(open); if (!open) setEditingEntry(null); }}><DialogContent className="entry-dialog"><DialogHeader><DialogTitle>{editingEntry ? "Edit entry" : "Add an entry"}</DialogTitle><DialogDescription>{editingEntry ? "Update this expense or lent-money record." : `For the week of ${weekLabel(weekStartOf(date))}.`}</DialogDescription></DialogHeader><div className="kind-switch"><button className={kind === "expense" ? "active" : ""} onClick={() => { setKind("expense"); setCategory(category === "Lent money" ? "Food" : category); }} type="button"><ArrowUpRight size={17}/> Expense</button><button className={kind === "loan" ? "active" : ""} onClick={() => setKind("loan")} type="button"><ArrowDownLeft size={17}/> Lent</button></div>{!editingEntry && kind === "expense" && <ReceiptScan today={today} onResult={applyScan}/>}<form className="form-grid" onSubmit={event => { event.preventDefault(); if (!entryOpen) return; const action = editingEntry ? "edit" : "add"; confirmChange({ title: editingEntry ? "Save changes?" : "Save entry?", detail: `${description}: ${currency === "PHP" ? money(Math.round(Number(amount) * 100)) : `${currency} ${amount} at PHP ${planner.exchangeRates[currency as keyof Planner["exchangeRates"]] || "rate not set"} per unit`}.`, confirmLabel: editingEntry ? "Save changes" : "Save entry", onConfirm: () => { const entryWeek = weekStartOf(date), typed = { editingEntry, kind, date, description, amount, currency, category, newCategory, borrower, pickedIcon }; return save({ action, id: editingEntry?.id, weekStart: entryWeek, date, kind, description, amount, currency, category, newCategory: kind === "expense" && category === "Other" ? newCategory : "", borrower, icon: pickedIcon }, undefined, { close: () => { if (!editingEntry) setWeekStart(entryWeek); setEntryOpen(false); setEditingEntry(null); setDescription(""); setAmount(""); setBorrower(""); }, reopen: () => { setEditingEntry(typed.editingEntry); setKind(typed.kind); setDate(typed.date); setDescription(typed.description); setAmount(typed.amount); setCurrency(typed.currency); setCategory(typed.category); setNewCategory(typed.newCategory); setBorrower(typed.borrower); setPickedIcon(typed.pickedIcon); setEntryOpen(true); } }); } }); }}><div className={`form-pair form-pair-amount${entryCurrencies.length > 1 ? "" : " amount-only"}`}><label className={scanFilled.includes("amount") ? "scan-filled" : undefined}>Amount ({currency})<input required type="number" inputMode="decimal" min="0.01" max="10000000" step="0.01" placeholder="0.00" value={amount} onChange={event => setAmount(event.target.value)}/></label>{entryCurrencies.length > 1 && <label>Currency<select value={currency} onChange={event => setCurrency(event.target.value)}>{entryCurrencies.map(code => <option key={code}>{code}</option>)}</select></label>}</div><label className={scanFilled.includes("description") ? "scan-filled" : undefined}>{kind === "loan" ? "What was it for?" : "Merchant or item"}<input required maxLength={100} placeholder={kind === "loan" ? "e.g. Lunch with friends" : "e.g. Coffee"} value={description} onChange={event => setDescription(event.target.value)}/></label><div className="form-pair">{kind === "loan" ? <label>Who owes you?<input required maxLength={100} placeholder="Enter their name" value={borrower} onChange={event => setBorrower(event.target.value)}/></label> : <label className={scanFilled.includes("category") ? "scan-filled" : undefined}>Category<select value={category} onChange={event => setCategory(event.target.value)}>{[...new Set([...baseCategories, ...planner.customCategories, category])].map(option => <option key={option}>{option}</option>)}</select></label>}<label className={scanFilled.includes("date") ? "scan-filled" : undefined}>Date<DateField label="Date" value={date} onChange={setDate}/></label></div>{kind === "expense" && category === "Other" && <label className="new-category">New category name (optional)<input maxLength={100} placeholder="e.g. Health" value={newCategory} onChange={event => setNewCategory(event.target.value)}/><small>Saved to your categories for next time. Leave blank to keep “Other”.</small></label>}<EntryIconField kind={kind} category={category} value={pickedIcon} onChange={setPickedIcon}/>{error && <p className="form-error">{error}</p>}<button className="primary-button submit-button" disabled={saving}><BusyLabel busy={saving} text="Saving…">{editingEntry ? "Save changes" : "Save entry"}<ArrowRight size={17}/></BusyLabel></button></form></DialogContent></Dialog>
    <Dialog open={budgetOpen} onOpenChange={setBudgetOpen}><DialogContent className="budget-dialog"><DialogHeader><DialogTitle>Weekly budget</DialogTitle><DialogDescription>Set a spending limit for {weekLabel(weekStart)}. Each week has its own budget.</DialogDescription></DialogHeader><form className="form-grid" onSubmit={event => { event.preventDefault(); if (!budgetOpen) return; confirmChange({ title: "Save weekly budget?", detail: `${weekLabel(weekStart)}: ${money(Math.round(Number(budgetInput) * 100))}.`, confirmLabel: "Save budget", onConfirm: () => save({ action: "budget", weekStart, amount: budgetInput }, undefined, { close: () => setBudgetOpen(false), reopen: () => { setWeekStart(weekStart); setBudgetInput(budgetInput); setBudgetOpen(true); } }) }); }}><label>Budget (₱)<input autoFocus required type="number" min="0" max="10000000" step="0.01" placeholder="0.00" value={budgetInput} onChange={event => setBudgetInput(event.target.value)}/></label>{error && <p className="form-error">{error}</p>}<button className="primary-button submit-button" disabled={saving}><BusyLabel busy={saving} text="Saving…">Save budget<Check size={17}/></BusyLabel></button></form></DialogContent></Dialog>
    <Dialog open={goalOpen} onOpenChange={setGoalOpen}><DialogContent className="budget-dialog"><DialogHeader><DialogTitle>{editingGoal ? "Edit goal" : "New savings goal"}</DialogTitle><DialogDescription>{editingGoal ? "Change the name, icon, target or due date. Your savings stay as they are." : "Choose a name, a target amount and when you want to reach it."}</DialogDescription></DialogHeader><form className="form-grid" onSubmit={event => { event.preventDefault(); if (!goalOpen) return; confirmChange({ title: editingGoal ? "Save changes?" : "Create savings goal?", detail: `${goalName}: ${money(Math.round(Number(goalTarget) * 100))}.`, confirmLabel: editingGoal ? "Save changes" : "Create goal", onConfirm: () => save({ action: editingGoal ? "edit_goal" : "add_goal", id: editingGoal?.id, name: goalName, target: goalTarget, dueDate: goalDate, icon: goalGlyph ?? undefined }, undefined, { close: () => setGoalOpen(false), reopen: () => { setEditingGoal(editingGoal); setGoalName(goalName); setGoalTarget(goalTarget); setGoalDate(goalDate); setGoalGlyph(goalGlyph); setGoalOpen(true); } }) }); }}><label>Goal name<input autoFocus required maxLength={100} placeholder="e.g. Emergency fund" value={goalName} onChange={event => setGoalName(event.target.value)}/></label><GoalIconField name={goalName} value={goalGlyph} onChange={setGoalGlyph}/><label>Target (₱)<input required type="number" min="0.01" max="10000000" step="0.01" placeholder="0.00" value={goalTarget} onChange={event => setGoalTarget(event.target.value)}/></label><label>Target due date (optional)<DateField label="Target due date" optional min={today} value={goalDate} onChange={setGoalDate}/></label>{error && <p className="form-error">{error}</p>}<button className="primary-button submit-button" disabled={saving}><BusyLabel busy={saving} text="Saving…">{editingGoal ? "Save changes" : "Create goal"}<Target size={17}/></BusyLabel></button></form></DialogContent></Dialog>
    <Dialog open={!!adjustGoal} onOpenChange={open => { if (!open) setAdjustGoal(null); }}><DialogContent className="budget-dialog"><DialogHeader><DialogTitle>{adjustMode === "add" ? "Add to" : "Withdraw from"} {adjustGoal?.name}</DialogTitle><DialogDescription>Currently saved: {money(adjustGoal?.savedCents || 0)}. Savings are tracked separately from spending.</DialogDescription></DialogHeader><form className="form-grid" onSubmit={event => { event.preventDefault(); if (!adjustGoal) return; confirmChange({ title: adjustMode === "add" ? "Add savings?" : "Withdraw savings?", detail: `${money(Math.round(Number(adjustAmount || 0) * 100))} will be ${adjustMode === "add" ? "added to" : "withdrawn from"} ${adjustGoal.name}.`, confirmLabel: adjustMode === "add" ? "Add savings" : "Withdraw", onConfirm: () => save({ action: "adjust_goal", id: adjustGoal.id, mode: adjustMode, amount: adjustAmount }, undefined, { close: () => { setAdjustGoal(null); setAdjustAmount(""); }, reopen: () => { setAdjustGoal(adjustGoal); setAdjustMode(adjustMode); setAdjustAmount(adjustAmount); } }) }); }}><label>Amount (₱)<input autoFocus required type="number" min="0.01" max="10000000" step="0.01" placeholder="0.00" value={adjustAmount} onChange={event => setAdjustAmount(event.target.value)}/></label>{error && <p className="form-error">{error}</p>}<button className="primary-button submit-button" disabled={saving}><BusyLabel busy={saving} text="Saving…">{adjustMode === "add" ? "Add savings" : "Withdraw"}<Check size={17}/></BusyLabel></button></form></DialogContent></Dialog>
    <ConfirmDialog target={confirmTarget} busy={saving || !!reportBusy} onClose={() => setConfirmTarget(null)}/>
  </Tabs>;
}
