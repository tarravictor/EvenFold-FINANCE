import { useEffect, useMemo, type CSSProperties } from "react";
import { money } from "./finance-utils";
import { Bus, Coffee, Gift, Home, Plane, Plus, Receipt, ShoppingBasket, Tag, Utensils, type AppIcon } from "@/components/icons";
import { SkeletonRows } from "./progress";
import type { Photos } from "./profile-photos";
import { type Member, type Transfer } from "./circles-client";

// People around a table: who owes you and who you owe, readable without tapping anything.
// Everything here is drawn from data the group already has. Nothing extra is saved or sent.

export type Person = { name: string; photo?: string };
export const memberPeople = (members: Member[], photos: Photos = {}): Record<string, Person> =>
  Object.fromEntries(members.map(m => [m.user_id, { name: m.display_name, photo: photos[m.user_id] }]));

/** The photo someone set in Account settings, or their initial. Always shown next to their name, so it is hidden from screen readers. */
export function Avatar({ person, size = 40 }: { person?: Person; size?: number }) {
  return <span className="who" aria-hidden="true" style={{ "--who": `${size}px` } as CSSProperties}>{person?.photo ? <img src={person.photo} alt="" width={size} height={size} loading="lazy" decoding="async"/> : (person?.name.trim() || "?").slice(0, 1).toUpperCase()}</span>;
}

// The same line icons as the rest of the app, guessed from what the expense is called.
const guesses: [RegExp, AppIcon][] = [
  [/coffee|kape|cafe|café|latte|starbucks|milk ?tea|boba|drink|inom|beer|juice|smoothie|alak|softdrink/i, Coffee],
  [/strawberr|fruit|prutas|mango|grocer|palengke|market|supermarket|snack|7-?eleven/i, ShoppingBasket],
  [/hotel|house|transient|airbnb|\brent\b|room|resort|villa|upa/i, Home],
  [/flight|plane|airfare|airport/i, Plane],
  [/\bgas\b|bus\b|van\b|grab|taxi|jeep|\bfare|toll|parking|fuel|transport|\bride|pamasahe/i, Bus],
  [/gift|regalo|present/i, Gift],
  [/ticket|movie|sine|concert|entrance|museum|park\b/i, Tag],
  [/samgyup|bbq|barbe[cq]ue|grill|ihaw|inasal|korean|steak|pizza|chicken|manok|jollibee|wings|cake|dessert|birthday|ice ?cream|donut|pastry|food|dinner|lunch|breakfast|brunch|merienda|sisig|adobo|silog|buffet|pulutan|meal|\beat|ulam|hapunan|restaurant|resto|carinderia/i, Utensils],
];
export function ExpenseIcon({ title, size = 18 }: { title: string; size?: number }) {
  const Glyph = guesses.find(([words]) => words.test(title))?.[1] ?? Receipt;
  return <Glyph size={size}/>;
}

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const seatsMax = 6, tableR = 72, blockH = 116;

/** Your side of the group at a glance: the total in the middle, and under each person what is between you and them. */
export function GroupTable({ members, people, transfers, balance, userId, name, onSettle, onInvite }: {
  members: Member[]; people: Record<string, Person>; transfers: Transfer[] | null; balance: number; userId?: string; name: (id: string) => string;
  onSettle: (transfer: Transfer) => void; onInvite: () => void;
}) {
  const withYou = (id: string) => (transfers ?? []).find(t => (t.from === id && t.to === userId) || (t.from === userId && t.to === id));
  // You sit at the bottom. In a big group, the people you have something to settle with get the seats.
  const others = members.filter(m => m.user_id !== userId).sort((a, b) => Number(!!withYou(b.user_id)) - Number(!!withYou(a.user_id)));
  const seated = [...members.filter(m => m.user_id === userId), ...others].slice(0, seatsMax);
  const empty = seated.length === 1 ? 2 : 0, count = seated.length + empty;
  const at = (i: number) => { const a = Math.PI / 2 + i / count * Math.PI * 2; return { x: 180 + 133 * Math.cos(a), y: 166 * Math.sin(a) }; };
  const top = Math.min(...Array.from({ length: count }, (_, i) => at(i).y)) - blockH / 2, height = 166 + 26 - top;
  const place = (x: number, y: number) => ({ left: `${x / 3.6}%`, top: `${(y - top) / height * 100}%` });
  const seat = (i: number) => { const p = at(i); return { ...place(p.x, p.y - blockH / 2), "--i": i } as CSSProperties; };
  return <div className="group-table">
    <div className="table-stage" style={{ aspectRatio: `360/${height.toFixed(0)}` }}>
      <div className="table-top fg-balance" style={{ ...place(180, 0), width: `${tableR * 2 / 3.6}%` }}>
        {!transfers ? <SkeletonRows rows={1} label="Loading your balance"/> : balance === 0 ? <p className="fg-big">All settled</p> : <p className={`fg-big ${balance > 0 ? "fg-pos" : "fg-neg"}`}><span>{balance > 0 ? "You are owed" : "You owe"}</span> <strong data-long={money(Math.abs(balance)).length > 10 || undefined}>{money(Math.abs(balance))}</strong></p>}
      </div>
      {seated.map((m, i) => {
        const t = m.user_id === userId ? undefined : withYou(m.user_id), owes = t?.to === userId;
        const inside = <><Avatar person={people[m.user_id]} size={56}/><strong>{name(m.user_id)}</strong>{t ? <><small>{owes ? "owes you" : "you owe"}</small> <b className={owes ? "fg-pos" : "fg-neg"}>{money(t.amount)}</b></> : m.user_id !== userId && transfers && <small>even with you</small>}</>;
        return t ? <button type="button" key={m.user_id} className="seat" style={seat(i)} onClick={() => onSettle(t)}>{inside}</button> : <div key={m.user_id} className="seat" style={seat(i)}>{inside}</div>;
      })}
      {Array.from({ length: empty }, (_, i) => <button type="button" key={i} className="seat seat-empty" style={seat(i + 1)} onClick={onInvite}><i><Plus size={20}/></i><strong>Invite</strong></button>)}
    </div>
    {members.length > seatsMax && <p className="fg-note">Showing {seatsMax} of {members.length} people. Everyone is listed under Members.</p>}
  </div>;
}

// The app's own green, with quiet greys.
const paper = ["#2df29f", "#0f7f6c", "#a0a6b0", "#2df29f", "#e5e7eb"];
/** Shown once when a group gets even or fills a goal. */
export function Confetti({ onDone }: { onDone: () => void }) {
  const bits = useMemo(() => Array.from({ length: 44 }, (_, i) => ({ left: Math.random() * 100, delay: Math.random() * .35, turn: 200 + Math.random() * 700, drift: Math.random() * 160 - 80, color: paper[i % paper.length], round: i % 3 === 0 })), []);
  useEffect(() => { const timer = setTimeout(onDone, calm() ? 0 : 2600); return () => clearTimeout(timer); }, [onDone]);
  return <div className="confetti" aria-hidden="true">{bits.map((b, i) => <i key={i} data-round={b.round || undefined} style={{ left: `${b.left}%`, background: b.color, animationDelay: `${b.delay}s`, "--turn": `${b.turn}deg`, "--drift": `${b.drift}px` } as CSSProperties}/>)}</div>;
}

/** One real text field drawn as eight boxes, so typing, pasting and autofill work as usual. */
export function CodeField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const at = Math.min(value.length, 7);
  return <span className="code-field"><input required maxLength={8} autoCapitalize="characters" autoComplete="off" spellCheck={false} aria-label="Group invite code" value={value} onChange={event => onChange(event.target.value.toUpperCase())} onSelect={event => { const el = event.currentTarget; if (el.selectionStart === el.selectionEnd && el.selectionEnd !== el.value.length) el.setSelectionRange(el.value.length, el.value.length); }}/>
    <span aria-hidden="true">{Array.from({ length: 8 }, (_, i) => <i key={i} data-on={!!value[i] || undefined} data-at={i === at || undefined}>{value[i] ?? ""}</i>)}</span></span>;
}
