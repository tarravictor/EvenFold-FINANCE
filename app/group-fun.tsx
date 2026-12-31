import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { money } from "./finance-utils";
import { Bus, Coffee, Gift, Home, Plane, Plus, Receipt, RefreshCw, ShoppingBasket, Tag, Utensils, type AppIcon } from "@/components/icons";
import type { Photos } from "./profile-photos";
import { evenSplit, type GroupExpense, type Member, type Transfer } from "./circles-client";

// The interactive side of Groups: people around a table with the latest shared expenses on it.
// Everything here is drawn from data the group already has. Nothing extra is saved or sent.

export type Person = { name: string; photo?: string };
export const memberPeople = (members: Member[], photos: Photos = {}): Record<string, Person> =>
  Object.fromEntries(members.map(m => [m.user_id, { name: m.display_name, photo: photos[m.user_id] }]));

/** The photo someone set in Account settings, or their initial. Always shown next to their name, so it is hidden from screen readers. */
export function Avatar({ person, size = 40 }: { person?: Person; size?: number }) {
  return <span className="who" aria-hidden="true" style={{ "--who": `${size}px` } as CSSProperties}>{person?.photo ? <img src={person.photo} alt=""/> : (person?.name.trim() || "?").slice(0, 1).toUpperCase()}</span>;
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
const W = 360, H = 396, CX = 180, CY = 178, tableR = 100, seatR = 150, seatsMax = 10, tokensMax = 6;

const tokenSpot = (i: number, n: number) => {
  const a = -Math.PI / 2 + (n === 2 ? Math.PI / 2 : 0) + i / n * Math.PI * 2;
  return { x: CX + 62 * Math.cos(a), y: CY + 62 * Math.sin(a) };
};
const place = (p: { x: number; y: number }) => ({ left: `${p.x / W * 100}%`, top: `${p.y / H * 100}%` });

/** Everyone sits at a table with the latest expenses on it. Tap an expense to see who shared it, or a person to see who they pay. */
export function GroupTable({ icon, members, people, expenses, transfers, userId, name, picked, onPick, onInvite, onAddFor }: {
  icon: ReactNode; members: Member[]; people: Record<string, Person>; expenses: GroupExpense[] | null; transfers: Transfer[] | null; userId?: string; name: (id: string) => string;
  picked: string | null; onPick: (id: string | null) => void; onInvite: () => void; onAddFor: (id: string) => void;
}) {
  const [spinning, setSpinning] = useState<string | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [dish, setDish] = useState<string | null>(null);
  const [still] = useState(calm);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // You sit at the bottom. In a big group, people with something to settle get a seat first.
  const seated = useMemo(() => {
    const busy = new Set((transfers ?? []).flatMap(t => [t.from, t.to]));
    const others = members.filter(m => m.user_id !== userId).sort((a, b) => Number(busy.has(b.user_id)) - Number(busy.has(a.user_id)));
    return [...members.filter(m => m.user_id === userId), ...others].slice(0, seatsMax);
  }, [members, transfers, userId]);
  const empty = seated.length === 1 ? 2 : 0, count = seated.length + empty;
  const size = count <= 6 ? 56 : count <= 8 ? 50 : 44;
  const at = (i: number) => { const a = Math.PI / 2 + i / count * Math.PI * 2; return { x: CX + seatR * Math.cos(a), y: CY + seatR * Math.sin(a) }; };
  const seatOf = (id: string) => seated.findIndex(m => m.user_id === id);
  const mine = picked ? (transfers ?? []).filter(t => t.from === picked || t.to === picked) : [];
  const lines = mine.flatMap(t => {
    const i = seatOf(t.from), j = seatOf(t.to);
    if (i < 0 || j < 0) return [];
    // Across the table, bending towards the middle and stopping at its edge.
    const a = at(i), b = at(j), c = { x: (a.x + b.x) / 2 * .5 + CX * .5, y: (a.y + b.y) / 2 * .5 + CY * .5 };
    const trim = (p: { x: number; y: number }, gap: number) => { const d = Math.hypot(c.x - p.x, c.y - p.y) || 1; return { x: p.x + (c.x - p.x) / d * gap, y: p.y + (c.y - p.y) / d * gap }; };
    const s = trim(a, 50), e = trim(b, 56);
    return [{ ...t, d: `M${s.x.toFixed(1)} ${s.y.toFixed(1)}Q${c.x.toFixed(1)} ${c.y.toFixed(1)} ${e.x.toFixed(1)} ${e.y.toFixed(1)}`, end: e, turn: Math.atan2(e.y - c.y, e.x - c.x) * 180 / Math.PI }];
  });
  const tokens = (expenses ?? []).slice(0, tokensMax);
  const open = tokens.find(e => e.id === dish);

  /** Picks one person at random, everyone with the same chance, then walks the light round to them. */
  function spin() {
    timers.current.forEach(clearTimeout); timers.current = [];
    const stop = crypto.getRandomValues(new Uint32Array(1))[0] % seated.length;
    onPick(null); setDish(null); setNext(null);
    if (still) { setNext(seated[stop].user_id); return; }
    const steps = seated.length * Math.ceil(14 / seated.length) + stop;
    let wait = 0;
    for (let i = 0; i <= steps; i++) {
      timers.current.push(setTimeout(() => setSpinning(seated[i % seated.length].user_id), wait));
      wait += 60 + 200 * (i / steps) ** 3;
    }
    timers.current.push(setTimeout(() => { setSpinning(null); setNext(seated[stop].user_id); }, wait + 80));
  }

  const lit = new Set(spinning ? [spinning] : next ? [next] : open ? open.split_among : picked ? [picked, ...mine.flatMap(t => [t.from, t.to])] : []);
  const lower = (id: string) => id === userId ? "you" : name(id);
  const shares = open ? evenSplit(open.amount_cents, open.split_among.length) : [];
  const everyone = !!open && open.split_among.length === members.length && members.every(m => open.split_among.includes(m.user_id));
  const list = (ids: string[]) => { const all = ids.map(lower); return all.length < 2 ? all.join("") : `${all.slice(0, -1).join(", ")} and ${all[all.length - 1]}`; };
  return <div className="group-table">
    <div className="table-caption" aria-live="polite">
      {spinning ? <strong>Who is it going to be…</strong>
      : next ? <strong>{name(next)} {next === userId ? "pay" : "pays"} next!</strong>
      : open ? <><strong>{open.title} · {money(open.amount_cents)}</strong><span>{name(open.paid_by)} paid. {open.split_among.length === 1 ? `Only for ${lower(open.split_among[0])}.` : `${everyone ? "Everyone shares it" : `Shared by ${list(open.split_among)}`}, ${shares[0] === shares[shares.length - 1] ? "" : "about "}${money(Math.round(open.amount_cents / shares.length))} each.`}</span></>
      : picked ? mine.length ? mine.map(t => <strong key={`${t.from}-${t.to}`}>{name(t.from)} {t.from === userId ? "pay" : "pays"} {lower(t.to)} {money(t.amount)}</strong>) : <strong>{name(picked)} {picked === userId ? "are" : "is"} all even</strong>
      : seated.length === 1 ? <><strong>Save them a seat</strong><span>Invite someone to start splitting.</span></>
      : tokens.length ? <><strong>Who shared what?</strong><span>Tap an expense, or tap a person.</span></>
      : <><strong>The table is set</strong><span>Add an expense and it lands here.</span></>}
    </div>
    <div className="table-stage" style={{ "--seat": `${size}px` } as CSSProperties}>
      <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        <circle className="table-top" cx={CX} cy={CY} r={tableR}/><circle className="table-line" cx={CX} cy={CY} r={tableR - 7}/>
        {lines.map(t => <g key={`${t.from}-${t.to}`}>
          <path className="pay-rail" d={t.d}/><path className="pay-tip" d="M-7 -7L4 0L-7 7" transform={`translate(${t.end.x.toFixed(1)} ${t.end.y.toFixed(1)}) rotate(${t.turn.toFixed(1)})`}/>
          {!still && <circle className="pay-dot" r="6"><animateMotion dur="1.9s" repeatCount="indefinite" path={t.d} keyPoints="0;1;1" keyTimes="0;.8;1" calcMode="spline" keySplines=".45 0 .4 1;0 0 1 1"/><animate attributeName="opacity" dur="1.9s" repeatCount="indefinite" values="0;1;1;0;0" keyTimes="0;.1;.68;.8;1"/></circle>}
        </g>)}
      </svg>
      <span className="table-icon" aria-hidden="true" data-away={!!picked || undefined}>{icon}</span>
      {tokens.map((e, i) => <button type="button" key={e.id} className="token" aria-label={`${e.title}, ${money(e.amount_cents)}`} aria-pressed={dish === e.id} disabled={!!spinning} data-away={!!picked || undefined}
        style={{ ...place(tokenSpot(i, tokens.length)), "--i": i } as CSSProperties}
        onClick={() => { onPick(null); setNext(null); setDish(dish === e.id ? null : e.id); }}><ExpenseIcon title={e.title} size={22}/><Avatar person={people[e.paid_by]} size={20}/></button>)}
      {seated.map((m, i) => <button type="button" key={m.user_id} className="seat" style={{ ...place(at(i)), "--i": i } as CSSProperties} aria-pressed={picked === m.user_id} disabled={!!spinning} data-lit={lit.has(m.user_id) || undefined} data-dim={(lit.size > 0 && !lit.has(m.user_id)) || undefined}
        onClick={() => { setNext(null); setDish(null); onPick(picked === m.user_id ? null : m.user_id); }}>
        <Avatar person={people[m.user_id]} size={size}/><span className="seat-name">{name(m.user_id)}{open?.split_among.includes(m.user_id) && <small>{money(shares[open.split_among.indexOf(m.user_id)])}</small>}</span>
      </button>)}
      {Array.from({ length: empty }, (_, i) => <button type="button" key={i} className="seat seat-empty" style={place(at(i + 1))} onClick={onInvite}><i><Plus size={20}/></i><span className="seat-name">Invite</span></button>)}
    </div>
    {members.length > 1 && members.length <= seatsMax && <div className="table-actions">
      <button type="button" className="outline-button" onClick={spin} disabled={!!spinning}><RefreshCw size={16}/> {next ? "Spin again" : "Spin: who pays next?"}</button>
      {next && <button type="button" className="outline-button" onClick={() => onAddFor(next)}><Plus size={16}/> Add what {lower(next)} paid</button>}
    </div>}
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
