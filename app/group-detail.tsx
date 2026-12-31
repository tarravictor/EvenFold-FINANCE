"use client";

import { DateField } from "./date-field";
import { PaymentDialog, ProofDialog, type Payment } from "./payment-dialog";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePhotos } from "./profile-photos";
import { Avatar, Confetti, ExpenseIcon, GroupTable, memberPeople, type Person } from "./group-fun";
import { notifyError, startWork } from "./toast";
import { BusyLabel, SkeletonRows } from "./progress";
import { GoalIconField, goalIcon, goalIcons, IconDialog, iconName, isIcon, payIcons, PickedIcon, type IconKey } from "./pick-icon";
import { ArrowLeft, Briefcase, ChevronDown, QrCode, Copy, Crown, FileImage, Gift, HandCoins, Heart, Home, LogOut, Pencil, PiggyBank, Plane, Plus, RefreshCw, Settings2, Share2, Shield, Target, Trash2, Users, Utensils } from "@/components/icons";
import QRCode from "qrcode";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { dayLabel, money, todayInManila } from "./finance-utils";
import {
  addGroupExpense, addGroupGoal, dateTime, contributeGroupGoal, deleteGroupExpense, deleteGroupGoal, evenSplit, groupIcons, healthFromBudget, healthLabel, inviteLink, leaveCircle,
  loadGroup, netBalances, recordPayment, removeMember, rotateCode, setGoalIcon, setMemberRole, setSettleIcon, simplifyDebts, updateGroup,
  type Circle, type GroupDetail as Detail, type GroupIcon, type GroupSettlement, type Member, type Role,
} from "./circles-client";

type Confirm = (target: { title: string; detail: string; confirmLabel: string; tone?: "danger" | "default"; onConfirm: () => unknown | Promise<unknown> }) => void;
const iconFor: Record<GroupIcon, typeof Users> = { users: Users, home: Home, plane: Plane, utensils: Utensils, heart: Heart, briefcase: Briefcase, gift: Gift, "piggy-bank": PiggyBank };
const iconLabel: Record<GroupIcon, string> = { users: "Friends", home: "Home", plane: "Travel", utensils: "Food", heart: "Family", briefcase: "Work", gift: "Gifts", "piggy-bank": "Savings" };
const roleLabel: Record<Role, string> = { owner: "Owner", admin: "Admin", member: "Member" };
const toCents = (value: string) => Math.round(Number(value) * 100);

export function GroupIcon({ icon, size = 20 }: { icon: GroupIcon; size?: number }) {
  const Glyph = iconFor[icon] ?? Users;
  return <span className="fg-ring" aria-hidden="true"><Glyph size={size}/></span>;
}

export function GroupDetail({ circle, userId, onBack, onChanged, onConfirm, onNotice }: { circle: Circle; userId?: string; onBack: () => void; onChanged: () => Promise<void>; onConfirm: Confirm; onNotice: (message: string) => void }) {
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState<null | "expense" | "settle" | "goal" | "manage">(null);
  const [settle, setSettle] = useState<Payment>({ from: "", to: "", amount: "" });
  const [proof, setProof] = useState<GroupSettlement | null>(null);
  const [qr, setQr] = useState("");
  const [goalMove, setGoalMove] = useState<{ id: string; name: string; sign: 1 | -1 } | null>(null);
  const [picking, setPicking] = useState<null | { title: string; note: string; options: IconKey[]; value: IconKey | null; save: (icon: IconKey) => Promise<unknown> }>(null);
  const [openExpense, setOpenExpense] = useState("");
  const [party, setParty] = useState(0);
  const members = circle.circle_members;
  const photos = usePhotos();
  const people = useMemo(() => memberPeople(members, photos), [members, photos]);
  const me = members.find(m => m.user_id === userId);
  const myRole: Role = me?.role ?? "member";
  const canManage = myRole === "owner" || myRole === "admin";
  const name = useCallback((id: string) => id === userId ? "You" : members.find(m => m.user_id === id)?.display_name ?? "A former member", [members, userId]);

  const reload = useCallback(async () => {
    try { setDetail(await loadGroup(circle.id)); setError(""); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not load this group."); }
  }, [circle.id]);
  useEffect(() => { void reload(); }, [reload]);

  async function run(task: () => Promise<unknown>, done: string, doing = "Saving…") {
    setBusy(true); setError("");
    const finish = startWork(doing);
    try { await task(); await Promise.all([reload(), onChanged()]); onNotice(done); return true; }
    catch (cause) { const message = cause instanceof Error ? cause.message : "Something went wrong."; setError(message); notifyError("That did not work", message); return false; }
    finally { finish(); setBusy(false); }
  }

  const net = useMemo(() => detail ? netBalances(detail) : {}, [detail]);
  const transfers = useMemo(() => simplifyDebts(net), [net]);
  const mine = userId ? net[userId] ?? 0 : 0;

  // Celebrate the moment the last debt clears or a goal fills up, not every time the page opens.
  const before = useRef<{ debts: number; full: Set<string>; goals: Set<string> } | null>(null);
  useEffect(() => {
    if (!detail) return;
    const full = new Set(detail.goals.filter(g => g.saved_cents >= g.target_cents).map(g => g.id));
    const was = before.current;
    if (was && ((was.debts > 0 && transfers.length === 0) || [...full].some(id => was.goals.has(id) && !was.full.has(id)))) setParty(n => n + 1);
    before.current = { debts: transfers.length, full, goals: new Set(detail.goals.map(g => g.id)) };
  }, [detail, transfers]);
  const endParty = useCallback(() => setParty(0), []);

  const paidLine = (p: GroupSettlement) => `${name(p.from_user)} paid ${p.to_user === userId ? "you" : name(p.to_user)}`;

  async function share() {
    const url = inviteLink(circle.code);
    try {
      if (navigator.share) await navigator.share({ title: `Join ${circle.name} on EvenFold`, text: `Join "${circle.name}" on EvenFold. Code: ${circle.code}`, url });
      else { await navigator.clipboard.writeText(url); onNotice("Invite link copied"); }
    } catch (cause) { if ((cause as Error).name !== "AbortError") setError("Could not share. Copy the code instead."); }
  }
  function openSettle(from = userId ?? "", to = "", amount = 0) {
    setSettle({ from, to, amount: amount ? (amount / 100).toFixed(2) : "" });
    setDialog("settle");
  }

  /** What a settle-up line is for. The two people involved can choose it; everyone in the group sees it. */
  function payReason(from: string, to: string) {
    if (!detail?.settleIcons) return null;
    const saved = detail.settleIcons.find(x => x.from_user === from && x.to_user === to)?.icon, icon = isIcon(saved) ? saved : null;
    if (from !== userId && to !== userId) return icon && <span className="pay-for"><PickedIcon icon={icon} size={16}/> {iconName(icon)}</span>;
    const other = name(from === userId ? to : from);
    return <button type="button" className="pay-for" aria-label={icon ? `Paying for: ${iconName(icon)}. Change icon for ${other}` : `Choose icon for ${other}`} onClick={() => setPicking({ title: "What is this payment for?", note: `Everyone in ${circle.name} sees the icon.`, options: payIcons, value: icon, save: next => setSettleIcon(circle.id, from, to, next) })}>{icon ? <><PickedIcon icon={icon} size={16}/> {iconName(icon)}</> : <><Plus size={16}/> Choose icon</>}</button>;
  }

  return <div className="fg-detail">
    <button type="button" className="fg-back" onClick={onBack}><ArrowLeft size={18}/> All groups</button>
    <header className="fg-detail-head">
      <GroupIcon icon={circle.icon}/>
      <div className="fg-detail-title"><h2>{circle.name}</h2><p>{members.length} {members.length === 1 ? "person" : "people"} · You are {roleLabel[myRole].toLowerCase()}</p></div>
      <div className="fg-head-actions">
        <button type="button" className="primary-button" onClick={() => setDialog("expense")} disabled={!userId}><Plus size={17}/> Add expense</button>
        <button type="button" className="outline-button" onClick={() => openSettle()}><HandCoins size={17}/> Settle up</button>
        <button type="button" className="outline-button" onClick={() => void share()}><Share2 size={17}/> Invite</button>
        {canManage && <button type="button" className="outline-button" onClick={() => setDialog("manage")}><Settings2 size={17}/> Manage</button>}
      </div>
    </header>
    {error && <div className="error-banner" role="alert">{error}</div>}

    <section className="dash-card fg-money" aria-label="Balances in this group">
      <div className="fg-money-side">
        <h3>You and the group</h3>
        {transfers.some(t => (t.from === userId && people[t.to]) || (t.to === userId && people[t.from])) && <p className="fg-note">Tap a person to record a payment.</p>}
        <GroupTable members={members} people={people} transfers={detail ? transfers : null} balance={mine} userId={userId} name={name} onSettle={t => openSettle(t.from, t.to, t.amount)} onInvite={() => void share()}/>
      </div>
      <div className="fg-money-side">
        <h3 id="fg-owes">How to settle up</h3>
        {!detail ? <SkeletonRows rows={2} label="Loading balances"/> : transfers.length === 0 ? <p className="circle-quiet">Everyone is even.</p> : <><p className="fg-note">These payments make everyone even.</p><ul className="fg-list" aria-labelledby="fg-owes">{[...transfers].sort((a, b) => Number(b.from === userId || b.to === userId) - Number(a.from === userId || a.to === userId)).map(t => <li key={`${t.from}-${t.to}`} className="fg-row fg-owe">
          <Avatar person={people[t.from]} size={36}/>
          <span className="fg-grow"><span><strong>{name(t.from)}</strong> {t.from === userId ? "pay" : "pays"} <strong>{t.to === userId ? "you" : name(t.to)}</strong></span>{payReason(t.from, t.to)}</span>
          <span className="fg-amount">{money(t.amount)}</span>
          {userId && (t.from === userId || t.to === userId) && <button type="button" className="outline-button fg-small" onClick={() => openSettle(t.from, t.to, t.amount)}>Record payment</button>}
        </li>)}</ul></>}
      </div>
    </section>

    <section className="dash-card" aria-labelledby="fg-goals">
      <div className="fg-section-head"><h3 id="fg-goals">Group goals</h3><button type="button" className="outline-button fg-small" onClick={() => setDialog("goal")}><Target size={16}/> New goal</button></div>
      {!detail ? <SkeletonRows rows={2}/> : detail.goals.length === 0 ? <p className="circle-quiet">Save up together for a trip, a gift or anything else.</p> : <ul className="fg-list fg-tubs">{detail.goals.map(g => {
          const pct = Math.min(100, Math.round(g.saved_cents / g.target_cents * 100));
          const canDelete = canManage || g.created_by === userId;
          return <li key={g.id} className="fg-goal">
            <div className="fg-goal-head"><span className="fg-goal-icon" aria-hidden="true" data-full={pct >= 100 || undefined}><PickedIcon icon={goalIcon(g)} size={20}/></span><strong>{g.name}</strong><span className="fg-amount">{pct}%</span></div>
            <span className="dash-meter" role="progressbar" aria-label={`${g.name} progress`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}><i style={{ width: `${pct}%` }}/></span>
            <p className="fg-note">{money(g.saved_cents)} of {money(g.target_cents)}{g.due ? ` · by ${dayLabel(g.due, { month: "short", day: "numeric", year: "numeric" })}` : ""}</p>
            <div className="fg-inline">
              <button type="button" className="outline-button fg-small" onClick={() => setGoalMove({ id: g.id, name: g.name, sign: 1 })}>Add</button>
              <button type="button" className="outline-button fg-small" disabled={!g.saved_cents} onClick={() => setGoalMove({ id: g.id, name: g.name, sign: -1 })}>Withdraw</button>
              {canDelete && detail.settleIcons && <button type="button" className="icon-control" aria-label={`Change icon for ${g.name}`} onClick={() => setPicking({ title: `Icon for ${g.name}`, note: "Everyone in the group sees it.", options: goalIcons, value: goalIcon(g), save: next => setGoalIcon(g.id, next) })}><Pencil size={16}/></button>}
              {canDelete && <button type="button" className="icon-control" aria-label={`Delete goal ${g.name}`} onClick={() => onConfirm({ title: `Delete ${g.name}?`, detail: "The goal and its saved total are removed for everyone in the group.", confirmLabel: "Delete goal", tone: "danger", onConfirm: () => run(() => deleteGroupGoal(g.id), "Goal deleted", "Deleting goal…") })}><Trash2 size={16}/></button>}
            </div>
          </li>;
        })}</ul>}
    </section>

    <section className="dash-card" aria-labelledby="fg-expenses">
      <h3 id="fg-expenses">Expenses</h3>
      {!detail ? <SkeletonRows rows={2}/> : detail.expenses.length === 0 ? <p className="circle-quiet">No shared expenses yet. Add the first one.</p> : <ul className="fg-list">{detail.expenses.map(e => {
        const idx = userId ? e.split_among.indexOf(userId) : -1;
        const share = idx >= 0 ? evenSplit(e.amount_cents, e.split_among.length)[idx] : 0;
        const canDelete = canManage || e.created_by === userId;
        const open = openExpense === e.id;
        return <li key={e.id} className="fg-bill">
          <button type="button" className="fg-more" aria-expanded={open} onClick={() => setOpenExpense(open ? "" : e.id)}>
            <span className="dash-cat-icon" aria-hidden="true"><ExpenseIcon title={e.title}/></span>
            <span className="fg-more-text"><strong>{e.title}</strong> <small>{name(e.paid_by)} paid · {dayLabel(e.spent_on, { month: "short", day: "numeric" })}</small></span>
            <span className="fg-more-cost"><strong>{money(e.amount_cents)}</strong> <small>{share ? `your share ${money(share)}` : "not shared with you"}</small></span>
            <ChevronDown size={18}/>
          </button>
          {open && <div className="fg-shares"><p>{e.split_among.length === 1 ? "Only for" : `Split equally between ${e.split_among.length} people`}</p><ul>{evenSplit(e.amount_cents, e.split_among.length).map((cents, i) => <li key={e.split_among[i]}><Avatar person={people[e.split_among[i]]} size={28}/><span>{name(e.split_among[i])}</span><strong>{money(cents)}</strong></li>)}</ul>
            {canDelete && <button type="button" className="outline-button fg-small" onClick={() => onConfirm({ title: `Remove ${e.title}?`, detail: "Balances update for everyone in the group.", confirmLabel: "Remove", tone: "danger", onConfirm: () => run(() => deleteGroupExpense(e.id), "Expense removed", "Removing expense…") })}><Trash2 size={16}/> Remove {e.title}</button>}
          </div>}
        </li>;
      })}</ul>}
    </section>

    <section className="dash-card" aria-labelledby="fg-payments">
      <h3 id="fg-payments">Payments</h3>
      {!detail ? <SkeletonRows rows={2}/> : detail.settlements.length === 0 ? <p className="circle-quiet">No payments recorded yet.</p> : <ul className="fg-list">{detail.settlements.map(p => <li key={p.id} className="fg-row fg-expense fg-payment">
        <Avatar person={people[p.from_user]} size={40}/>
        <span className="fg-grow"><strong>{paidLine(p)}</strong><small>{isIcon(p.icon) && <span className="pay-for"><PickedIcon icon={p.icon} size={16}/> {iconName(p.icon)} · </span>}{p.method ? `${p.method === "cash" ? "Cash" : "Online"} · ` : ""}{dateTime(p.created_at)}</small></span>
        <span className="fg-amount">{money(p.amount_cents)}</span>
        {detail.proofs.includes(p.id) && <button type="button" className="outline-button fg-small" aria-label={`View proof: ${paidLine(p)} ${money(p.amount_cents)}`} onClick={() => setProof(p)}><FileImage size={16}/> View proof</button>}
      </li>)}</ul>}
    </section>

    <div className="fg-columns">
      <section className="dash-card" aria-labelledby="fg-members">
        <h3 id="fg-members">Members</h3>
        <ul className="fg-list">{[...members].sort((a, b) => rank(a) - rank(b) || a.display_name.localeCompare(b.display_name)).map(m => <MemberLine key={m.user_id} member={m} person={people[m.user_id]} you={m.user_id === userId} balance={net[m.user_id] ?? 0}/>)}</ul>
        <p className="fg-note">Budget status shows only for people who switched it on. Amounts are never shared.</p>
      </section>
      <section className="dash-card" aria-labelledby="fg-activity">
        <h3 id="fg-activity">Activity</h3>
        {!detail ? <SkeletonRows rows={2}/> : detail.activity.length === 0 ? <p className="circle-quiet">Nothing yet.</p> : <ul className="fg-list fg-activity">{detail.activity.map(a => <li key={a.id} className="fg-row"><Avatar person={a.actor ? people[a.actor] : undefined} size={32}/><span className="fg-grow">{a.text}<small>{dateTime(a.created_at)}</small></span>{a.amount_cents ? <span className="fg-amount">{money(a.amount_cents)}</span> : null}</li>)}</ul>}
      </section>
    </div>

    <section className="dash-card fg-footer-card">
      <div className="circle-code"><span>Invite code</span><code>{circle.code}</code>
        <button type="button" className="icon-control" aria-label="Copy invite code" onClick={async () => { try { await navigator.clipboard.writeText(circle.code); onNotice("Code copied"); } catch { setError("Could not copy. Select the code and copy it by hand."); } }}><Copy size={16}/></button>
        <button type="button" className="icon-control" aria-label="Show invite QR code" onClick={() => QRCode.toString(inviteLink(circle.code), { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#0e0f13", light: "#ffffff" } }).then(setQr).catch(() => setError("Could not make a QR code. Share the link instead."))}><QrCode size={16}/></button>
        {canManage && <button type="button" className="icon-control" aria-label="Replace invite code" onClick={() => onConfirm({ title: "Replace the invite code?", detail: "The old code and link stop working. People already in the group stay.", confirmLabel: "Replace code", onConfirm: () => run(() => rotateCode(circle.id), "New invite code ready", "Making a new code…") })}><RefreshCw size={16}/></button>}
      </div>
      <button type="button" className="outline-button" onClick={() => onConfirm({ title: `Leave ${circle.name}?`, detail: mine !== 0 ? "Settle your balance first. You can leave once it is zero." : myRole === "owner" ? "An admin, or the longest-standing member, becomes the owner." : "You will stop seeing this group.", confirmLabel: "Leave", tone: "danger", onConfirm: async () => { if (await run(() => leaveCircle(circle.id), "You left the group", "Leaving the group…")) onBack(); } })}><LogOut size={16}/> Leave group</button>
    </section>

    {party > 0 && <Confetti key={party} onDone={endParty}/>}
    {qr && <Dialog open onOpenChange={open => { if (!open) setQr(""); }}><DialogContent className="fg-qr-dialog"><DialogHeader><DialogTitle>Scan to join {circle.name}</DialogTitle><DialogDescription>Or enter the code {circle.code}.</DialogDescription></DialogHeader><img className="fg-qr" src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(qr)}`} alt={`QR code to join ${circle.name}`} width={220} height={220}/></DialogContent></Dialog>}
    {dialog === "expense" && userId && <ExpenseDialog circle={circle} people={people} userId={userId} busy={busy} onClose={() => setDialog(null)} onSave={(title, cents, paidBy, split, date) => run(() => addGroupExpense(circle.id, title, cents, paidBy, split, date), "Expense added").then(ok => { if (ok) setDialog(null); })}/>}
    {dialog === "settle" && <PaymentDialog circle={circle.id} start={settle} members={members} userId={userId} busy={busy} name={name} onClose={() => setDialog(null)} onSave={(pay, method, proof) => void run(() => recordPayment(circle.id, pay.from, pay.to, toCents(pay.amount), method, proof), "Payment recorded").then(ok => { if (ok) setDialog(null); })}/>}
    {proof && <ProofDialog payment={proof} title={`${paidLine(proof)} · ${money(proof.amount_cents)} · ${dateTime(proof.created_at)}`} onClose={() => setProof(null)}/>}
    {dialog === "goal" && <GoalDialog icons={!!detail?.settleIcons} busy={busy} onClose={() => setDialog(null)} onSave={(goalName, cents, due, icon) => run(async () => { const id = await addGroupGoal(circle.id, goalName, cents, due); if (icon) await setGoalIcon(id, icon).catch(() => notifyError("Icon not saved", "The goal was added. Choose its icon again from the goal.")); }, "Goal added").then(ok => { if (ok) setDialog(null); })}/>}
    {picking && <IconDialog {...picking} busy={busy} onClose={() => setPicking(null)} onSave={icon => void run(() => picking.save(icon), "Icon saved").then(ok => { if (ok) setPicking(null); })}/>}
    {goalMove && <AmountDialog title={`${goalMove.sign > 0 ? "Add to" : "Withdraw from"} ${goalMove.name}`} busy={busy} onClose={() => setGoalMove(null)} onSave={cents => run(() => contributeGroupGoal(goalMove.id, cents * goalMove.sign), goalMove.sign > 0 ? "Added to goal" : "Withdrawn").then(ok => { if (ok) setGoalMove(null); })}/>}
    {dialog === "manage" && <ManageDialog circle={circle} userId={userId} myRole={myRole} busy={busy} onClose={() => setDialog(null)} run={run} onConfirm={onConfirm} balance={id => net[id] ?? 0}/>}
  </div>;
}

const rank = (m: Member) => ({ owner: 0, admin: 1, member: 2 })[m.role] ?? 2;

function MemberLine({ member, person, you, balance }: { member: Member; person?: Person; you: boolean; balance: number }) {
  const s = member.status || {};
  const health = s.health ?? (s.budgetPct !== undefined ? healthFromBudget(s.budgetPct) : null);
  return <li className="fg-row">
    <Avatar person={person}/>
    <span className="fg-grow"><strong>{member.display_name}{you && <small className="fg-you"> (you)</small>}</strong>
      <small>{member.role !== "member" && <span className="fg-role">{member.role === "owner" ? <Crown size={12}/> : <Shield size={12}/>} {roleLabel[member.role]}</span>}{health ? ` ${healthLabel[health]}` : ""}{s.goal ? ` · ${s.goal.name} ${s.goal.pct}%` : ""}{s.daysLogged !== undefined ? ` · ${s.daysLogged} ${s.daysLogged === 1 ? "day" : "days"} logged` : ""}</small></span>
    <span className={`fg-amount ${balance > 0 ? "fg-pos" : balance < 0 ? "fg-neg" : ""}`}>{balance === 0 ? "Even" : balance > 0 ? `+${money(balance)}` : `−${money(-balance)}`}</span>
  </li>;
}

function ExpenseDialog({ circle, people, userId, busy, onClose, onSave }: { circle: Circle; people: Record<string, Person>; userId: string; busy: boolean; onClose: () => void; onSave: (title: string, cents: number, paidBy: string, split: string[], date: string) => void }) {
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [paidBy, setPaidBy] = useState(userId);
  const [date, setDate] = useState(todayInManila());
  const [split, setSplit] = useState<string[]>(circle.circle_members.map(m => m.user_id));
  const cents = toCents(amount) || 0;
  const shares = evenSplit(cents, split.length);
  return <Dialog open onOpenChange={open => { if (!open) onClose(); }}><DialogContent><DialogHeader><DialogTitle>Add a group expense</DialogTitle><DialogDescription>Split evenly, down to the centavo. This does not change your personal budget.</DialogDescription></DialogHeader>
    <form className="form-grid" onSubmit={event => { event.preventDefault(); if (split.length) onSave(title, cents, paidBy, split, date); }}>
      <label>What was it for?<input required maxLength={80} placeholder="e.g. Groceries" value={title} onChange={e => setTitle(e.target.value)}/></label>
      <label>Amount (₱)<input required type="number" min="0.01" max="1000000" step="0.01" placeholder="0.00" value={amount} onChange={e => setAmount(e.target.value)}/></label>
      <label>Paid by<select value={paidBy} onChange={e => setPaidBy(e.target.value)}>{circle.circle_members.map(m => <option key={m.user_id} value={m.user_id}>{m.user_id === userId ? "You" : m.display_name}</option>)}</select></label>
      <label>Date<DateField label="Date" max={todayInManila()} value={date} onChange={setDate}/></label>
      <fieldset className="fg-split"><legend>Split between</legend>{circle.circle_members.map(m => {
        const i = split.indexOf(m.user_id);
        return <label key={m.user_id}><input type="checkbox" checked={i >= 0} onChange={() => setSplit(i >= 0 ? split.filter(id => id !== m.user_id) : circle.circle_members.map(x => x.user_id).filter(id => id === m.user_id || split.includes(id)))}/><Avatar person={people[m.user_id]} size={32}/> {m.user_id === userId ? "You" : m.display_name}{i >= 0 && cents ? <span className="fg-amount">{money(shares[i])}</span> : null}</label>;
      })}</fieldset>
      {!split.length && <p className="form-error">Pick at least one person.</p>}
      <button className="primary-button" disabled={busy || !split.length}><BusyLabel busy={busy} text="Saving…">Add expense</BusyLabel></button>
    </form></DialogContent></Dialog>;
}

function GoalDialog({ icons, busy, onClose, onSave }: { icons: boolean; busy: boolean; onClose: () => void; onSave: (name: string, cents: number, due: string | null, icon: IconKey | null) => void }) {
  const [icon, setIcon] = useState<IconKey | null>(null);
  const [name, setName] = useState(""); const [target, setTarget] = useState(""); const [due, setDue] = useState("");
  return <Dialog open onOpenChange={open => { if (!open) onClose(); }}><DialogContent><DialogHeader><DialogTitle>New group goal</DialogTitle><DialogDescription>Everyone in the group can add to it.</DialogDescription></DialogHeader>
    <form className="form-grid" onSubmit={event => { event.preventDefault(); onSave(name, toCents(target), due || null, icon); }}>
      <label>Goal name<input required maxLength={60} placeholder="e.g. Boracay trip" value={name} onChange={e => setName(e.target.value)}/></label>
      {icons && <GoalIconField name={name} value={icon} onChange={setIcon}/>}
      <label>Target (₱)<input required type="number" min="1" max="10000000" step="0.01" value={target} onChange={e => setTarget(e.target.value)}/></label>
      <label>Target date (optional)<DateField label="Target date" optional min={todayInManila()} value={due} onChange={setDue}/></label>
      <button className="primary-button" disabled={busy}><BusyLabel busy={busy} text="Creating…">Create goal</BusyLabel></button>
    </form></DialogContent></Dialog>;
}

function AmountDialog({ title, busy, onClose, onSave }: { title: string; busy: boolean; onClose: () => void; onSave: (cents: number) => void }) {
  const [amount, setAmount] = useState("");
  return <Dialog open onOpenChange={open => { if (!open) onClose(); }}><DialogContent><DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>Group goals are tracked separately from your personal spending.</DialogDescription></DialogHeader>
    <form className="form-grid" onSubmit={event => { event.preventDefault(); onSave(toCents(amount)); }}>
      <label>Amount (₱)<input required autoFocus type="number" min="0.01" max="1000000" step="0.01" value={amount} onChange={e => setAmount(e.target.value)}/></label>
      <div className="fg-chips" role="group" aria-label="Quick amounts">{[100, 500, 1000].map(n => <button type="button" key={n} onClick={() => setAmount(value => String(Math.min(1000000, Math.round(((Number(value) || 0) + n) * 100) / 100)))}>+₱{n.toLocaleString("en-PH")}</button>)}</div>
      <button className="primary-button" disabled={busy}><BusyLabel busy={busy} text="Saving…">Save</BusyLabel></button>
    </form></DialogContent></Dialog>;
}

function ManageDialog({ circle, userId, myRole, busy, onClose, run, onConfirm, balance }: { circle: Circle; userId?: string; myRole: Role; busy: boolean; onClose: () => void; run: (task: () => Promise<unknown>, done: string, doing?: string) => Promise<boolean>; onConfirm: Confirm; balance: (id: string) => number }) {
  const [name, setName] = useState(circle.name);
  const [icon, setIcon] = useState<GroupIcon>(circle.icon ?? "users");
  return <Dialog open onOpenChange={open => { if (!open) onClose(); }}><DialogContent className="fg-manage"><DialogHeader><DialogTitle>Manage group</DialogTitle><DialogDescription>Owners can change roles. Owners and admins can edit the group and remove members.</DialogDescription></DialogHeader>
    <form className="form-grid" onSubmit={event => { event.preventDefault(); void run(() => updateGroup(circle.id, name, icon), "Group updated"); }}>
      <label>Group name<input required maxLength={40} value={name} onChange={e => setName(e.target.value)}/></label>
      <fieldset className="fg-icons"><legend>Cover icon</legend>{groupIcons.map(i => <label key={i} className={icon === i ? "active" : ""}><input type="radio" name="fg-icon" value={i} checked={icon === i} onChange={() => setIcon(i)}/><GroupIcon icon={i} size={18}/><span>{iconLabel[i]}</span></label>)}</fieldset>
      <button className="primary-button" disabled={busy}><BusyLabel busy={busy} text="Saving…">Save changes</BusyLabel></button>
    </form>
    <h3 className="fg-manage-h">People</h3>
    <ul className="fg-list">{circle.circle_members.filter(m => m.user_id !== userId).map(m => <li key={m.user_id} className="fg-row">
      <span className="fg-grow"><strong>{m.display_name}</strong><small>{roleLabel[m.role]}</small></span>
      {myRole === "owner" && <select aria-label={`Role for ${m.display_name}`} value={m.role} disabled={busy} onChange={e => {
        const role = e.target.value as Role;
        if (role === "owner") onConfirm({ title: `Make ${m.display_name} the owner?`, detail: "You become an admin. Only the new owner can change roles.", confirmLabel: "Hand over", onConfirm: () => run(() => setMemberRole(circle.id, m.user_id, "owner"), "Ownership handed over").then(onClose) });
        else void run(() => setMemberRole(circle.id, m.user_id, role), "Role updated");
      }}><option value="member">Member</option><option value="admin">Admin</option><option value="owner">Owner</option></select>}
      {(myRole === "owner" || (myRole === "admin" && m.role === "member")) && <button type="button" className="icon-control" aria-label={`Remove ${m.display_name}`} disabled={busy} onClick={() => onConfirm({ title: `Remove ${m.display_name}?`, detail: balance(m.user_id) !== 0 ? "Their balance must be settled first." : "They stop seeing this group. Their past expenses stay.", confirmLabel: "Remove", tone: "danger", onConfirm: () => run(() => removeMember(circle.id, m.user_id), "Member removed", "Removing member…") })}><Trash2 size={16}/></button>}
    </li>)}</ul>
  </DialogContent></Dialog>;
}
