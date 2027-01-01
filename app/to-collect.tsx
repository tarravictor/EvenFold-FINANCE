"use client";

import { useState } from "react";
import { CalendarDays, Check, ChevronDown, CircleCheck, Pencil, Plus, Share2, Users } from "@/components/icons";
import { DateField } from "./date-field";
import { nextOccurrence } from "./planner-model";
import { SkeletonRows } from "./progress";
import { notify, notifyError } from "./toast";
import { addDays, daysUntil, Entry, GroupShare, GroupSplit, money, shortDate, timeLeft } from "./finance-utils";

type Share = { split: GroupSplit; share: GroupShare };
type Item = { id: string; title: string; date: string; amountCents: number; dueDate?: string; loan?: Entry };
type Person = { name: string; total: number; items: Item[]; nextDue?: string };
type Props = {
  loading: boolean; saving: boolean; today: string;
  loans: Entry[];
  /** Unpaid shares of bills you paid for. */
  shares: Share[];
  onAdd: () => void; onEdit: (entry: Entry) => void; onSplits: () => void;
  /** Asks first, then saves. */
  onSettle: (title: string, detail: string, confirmLabel: string, payload: Record<string, unknown>, done?: string) => void;
};

/** Undated items go last. */
const byDue = (a?: string, b?: string) => (a ?? "9999").localeCompare(b ?? "9999");
const total = (items: { amountCents: number }[]) => items.reduce((sum, item) => sum + item.amountCents, 0);
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** One card per person, whoever is due first at the top. "Ana" and "ana " are the same person. */
function groupByPerson(loans: Entry[], shares: Share[]): Person[] {
  const people = new Map<string, Person>();
  const put = (name: string, item: Item) => {
    const key = name.trim().toLocaleLowerCase(), person = people.get(key) ?? { name: name.trim(), total: 0, items: [] };
    person.items.push(item); people.set(key, person);
  };
  loans.forEach(loan => put(loan.borrower || "Unknown", { id: loan.id, title: loan.description, date: loan.date, amountCents: loan.amountCents, dueDate: loan.dueDate, loan }));
  shares.forEach(({ split, share }) => put(share.name, { id: share.id, title: split.title, date: split.date, amountCents: share.amountCents }));
  return [...people.values()].map(person => {
    const items = person.items.sort((a, b) => byDue(a.dueDate, b.dueDate) || a.date.localeCompare(b.date));
    return { ...person, items, total: total(items), nextDue: items[0].dueDate };
  }).sort((a, b) => byDue(a.nextDue, b.nextDue) || b.total - a.total);
}

/** Opens the phone's share sheet with a ready message, or copies it where there is none. Nothing is sent from here. */
async function remind(name: string, item: Item, today: string) {
  const due = !item.dueDate ? "" : item.dueDate < today ? `, which was due ${shortDate(item.dueDate, today)}` : item.dueDate === today ? ", due today" : `, due ${shortDate(item.dueDate, today)}`;
  const text = `Hi ${name}! Friendly reminder about the ${money(item.amountCents)} for ${item.title}${due}. Thank you!`;
  try {
    if (navigator.share) await navigator.share({ text });
    else { await navigator.clipboard.writeText(text); notify("Reminder copied", { detail: `Paste it in a chat with ${name}.` }); }
  } catch (cause) {
    // Closing the share sheet is not a failure.
    if (!(cause instanceof DOMException && cause.name === "AbortError")) notifyError("Could not share the reminder", "Try again.");
  }
}

function DueTag({ date, today }: { date: string; today: string }) {
  const days = daysUntil(date, today);
  return <span className="tc-due" data-tone={days < 0 ? "late" : days <= 3 ? "soon" : undefined}><CalendarDays size={16}/>Due {shortDate(date, today)} · {timeLeft(date, today)}</span>;
}

export function ToCollect({ loading, saving, today, loans, shares, onAdd, onEdit, onSplits, onSettle }: Props) {
  const [showRepaid, setShowRepaid] = useState(false);
  const open = loans.filter(loan => !loan.settled), repaid = loans.filter(loan => loan.settled).sort((a, b) => b.date.localeCompare(a.date));
  const people = groupByPerson(open, shares);
  const late = open.filter(loan => loan.dueDate && loan.dueDate < today);
  const week = open.filter(loan => loan.dueDate && loan.dueDate >= today && loan.dueDate <= addDays(today, 7));
  const owed = total(open) + total(shares.map(item => item.share));
  const settle = (loan: Entry) => onSettle(loan.settled ? "Mark this loan unpaid?" : "Mark this loan repaid?", `${loan.description} for ${money(loan.amountCents)} will be updated.`, loan.settled ? "Mark unpaid" : "Mark repaid", { action: "settle", id: loan.id, to: loan.settled ? 0 : 1 }, loan.settled ? "Marked unpaid" : "Marked repaid");
  const receive = (item: Item, name: string) => onSettle("Mark this share received?", `${name} · ${money(item.amountCents)} for ${item.title}.`, "Mark received", { action: "toggle_split_share", id: item.id, to: 1 }, "Marked received");

  return <>
    <section className="surface tc-summary" aria-label="Summary">
      <div className="tc-total">
        <span>Still to collect</span>
        <strong className={loading ? "is-loading" : undefined}>{money(owed)}</strong>
        {!loading && people.length > 0 && <small>From {count(people.length, "person", "people")}</small>}
      </div>
      {(late.length > 0 || week.length > 0) && <dl className="tc-stats">
        {late.length > 0 && <div data-tone="late"><dt>Overdue</dt><dd>{money(total(late))}</dd></div>}
        {week.length > 0 && <div><dt>Due in 7 days</dt><dd>{money(total(week))}</dd></div>}
      </dl>}
      {(loading || loans.length > 0 || shares.length > 0) && <button type="button" className="primary-button" onClick={onAdd}><Plus size={17}/> Add money lent</button>}
    </section>

    {loading ? <section className="surface"><SkeletonRows label="Loading what you are owed"/></section>
      : people.length ? <div className="tc-people">{people.map(person => <section className="surface tc-person" key={person.name.toLocaleLowerCase()}>
        <header>
          <span className="tc-avatar" aria-hidden="true">{person.name.slice(0, 1).toUpperCase()}</span>
          <div><h2>{person.name}</h2>{person.items.length > 1 && <small>{person.items.length} to collect</small>}</div>
          <strong>{money(person.total)}</strong>
        </header>
        <ul>{person.items.map(item => <li key={item.id}>
          <div className="tc-line"><b>{item.title}</b>{person.items.length > 1 && <span>{money(item.amountCents)}</span>}</div>
          <p>{item.loan ? "Lent" : "Split bill,"} {shortDate(item.date, today)}</p>
          {item.dueDate ? <DueTag date={item.dueDate} today={today}/> : item.loan && <button type="button" className="tc-add-due" disabled={saving} aria-label={`Add a due date: ${item.title}`} onClick={() => onEdit(item.loan!)}><CalendarDays size={16}/>Add a due date</button>}
          <div className="tc-actions">
            {item.loan ? <button type="button" className="outline-button" disabled={saving} aria-label={`Mark repaid: ${item.title}`} onClick={() => settle(item.loan!)}><Check size={17}/>Mark repaid</button>
              : <button type="button" className="outline-button" disabled={saving} aria-label={`Mark received: ${item.title}`} onClick={() => receive(item, person.name)}><Check size={17}/>Mark received</button>}
            <button type="button" className="outline-button" aria-label={`Remind ${person.name}: ${item.title}`} onClick={() => void remind(person.name, item, today)}><Share2 size={17}/>Remind</button>
            {item.loan ? <button type="button" className="outline-button tc-icon" disabled={saving} aria-label={`Edit ${item.title}`} onClick={() => onEdit(item.loan!)}><Pencil size={17}/></button>
              : <button type="button" className="outline-button tc-icon" aria-label={`See split: ${item.title}`} onClick={onSplits}><Users size={17}/></button>}
          </div>
        </li>)}</ul>
      </section>)}</div>
      : <section className="surface"><div className="empty-state"><span className="empty-icon">{repaid.length ? <CircleCheck size={22}/> : <Users size={22}/>}</span><strong>{repaid.length ? "All paid back" : "No loans recorded"}</strong><p>{repaid.length ? "Nobody owes you money right now." : "Record money you lend and when it should be repaid."}</p>{!repaid.length && <button type="button" className="primary-button" onClick={onAdd}><Plus size={17}/> Add money lent</button>}</div></section>}

    {!loading && repaid.length > 0 && <section className="surface tc-repaid">
      <h2><button type="button" aria-expanded={showRepaid} aria-controls="tc-repaid-list" onClick={() => setShowRepaid(shown => !shown)}><span>Repaid</span><small>{count(repaid.length, "loan", "loans")} · {money(total(repaid))}</small><ChevronDown size={18}/></button></h2>
      <ul id="tc-repaid-list" hidden={!showRepaid}>{showRepaid && repaid.map(loan => <li key={loan.id}>
        <div className="tc-line"><b>{loan.description}</b><span>{money(loan.amountCents)}</span></div>
        <div className="tc-foot"><p>{loan.borrower} · Lent {shortDate(loan.date, today)}</p><div>
          <button type="button" disabled={saving} aria-label={`Mark unpaid: ${loan.description}`} onClick={() => settle(loan)}>Mark unpaid</button>
          <button type="button" disabled={saving} aria-label={`Edit ${loan.description}`} onClick={() => onEdit(loan)}>Edit</button>
        </div></div>
      </li>)}</ul>
    </section>}
  </>;
}

/** The optional repay by date in the entry form, with shortcuts counted from the day the money was lent. */
export function RepayBy({ lent, value, onChange }: { lent: string; value: string; onChange: (day: string) => void }) {
  const shortcuts: [string, string][] = [["1 week", addDays(lent, 7)], ["2 weeks", addDays(lent, 14)], ["1 month", nextOccurrence(lent, "monthly")]];
  return <div className="tc-repay">
    <label>Repay by (optional)<DateField label="Repay by" value={value} onChange={onChange} min={lent} optional/></label>
    <div role="group" aria-label="Repay by shortcuts">{shortcuts.map(([label, day]) => <button type="button" key={label} aria-pressed={value === day} onClick={() => onChange(value === day ? "" : day)}>{label}</button>)}</div>
  </div>;
}
