import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { money } from "./finance-utils";
import { Bus, Coffee, Gift, Home, Plane, Plus, Receipt, RefreshCw, ShoppingBasket, Utensils } from "@/components/icons";
import { evenSplit, type Circle, type GroupExpense, type Member, type Transfer } from "./circles-client";

// The playful side of Groups: a colour and a little character for each person, and the table that shows who shared what.
// Everything here is drawn from data the group already has. Nothing extra is saved or sent.

/** Fills that keep dark text and faces readable (8:1 or better against #16181d) in light and dark mode. */
const tones = ["#ffb057", "#7cc4ff", "#ff9ecb", "#ffd23f", "#c3a6ff", "#ff9a80", "#6fe0dc", "#c6ec5a"];
const nobody = "#c3c8d0";
export type Look = { tone: string; shape: number };
export const strangerLook: Look = { tone: nobody, shape: 0 };
export const toneStyle = (tone: string) => ({ "--tone": tone }) as CSSProperties;

/** Everyone sees the same colours: they follow the order people joined. */
export function memberLooks(members: Member[]): Record<string, Look> {
  const order = [...members].sort((a, b) => a.joined_at.localeCompare(b.joined_at) || a.user_id.localeCompare(b.user_id));
  return Object.fromEntries(order.map((m, i) => [m.user_id, { tone: tones[i % tones.length], shape: i % shapes.length }]));
}
/** A colour for each group, picked from its id, stepping along when two of your groups would match. */
export function groupTones(circles: Circle[]): Record<string, string> {
  const out: Record<string, string> = {}, used = new Set<number>();
  for (const { id } of [...circles].sort((a, b) => a.id.localeCompare(b.id))) {
    let slot = [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % tones.length;
    if (used.size < tones.length) while (used.has(slot)) slot = (slot + 1) % tones.length;
    used.add(slot); out[id] = tones[slot];
  }
  return out;
}

// One wavy circle, six ways: [bumps, depth].
const shapes = ([[0, 0], [8, .055], [4, .085], [5, .09], [3, .075], [6, .07]] as const).map(([bumps, depth]) => {
  const points = Array.from({ length: 72 }, (_, i) => {
    const a = i / 72 * Math.PI * 2, r = 46 * (1 - depth) * (1 + depth * Math.cos(bumps * a + Math.PI / 2 * (bumps % 2)));
    return `${(50 + r * Math.cos(a)).toFixed(1)} ${(50 + r * Math.sin(a)).toFixed(1)}`;
  });
  return `M${points.join("L")}Z`;
});

/** A member's character. Always shown next to their name, so it is hidden from screen readers. */
export function Buddy({ look = strangerLook, size = 40, happy = false }: { look?: Look; size?: number; happy?: boolean }) {
  return <svg className="buddy" viewBox="0 0 100 100" width={size} height={size} aria-hidden="true" data-happy={happy || undefined}>
    <path d={shapes[look.shape]} fill={look.tone}/>
    <g className="buddy-eyes" fill="#16181d"><ellipse cx="38" cy="45" rx="5" ry="7"/><ellipse cx="62" cy="45" rx="5" ry="7"/></g>
    {happy ? <path d="M36 59h28a14 14 0 0 1-28 0Z" fill="#16181d"/> : <path d="M40 61q10 9 20 0" fill="none" stroke="#16181d" strokeWidth="5" strokeLinecap="round"/>}
  </svg>;
}

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const W = 360, H = 378, CX = 180, CY = 178, tableR = 106, seatR = 144, seatsMax = 10, tokensMax = 6;

/** A picture for an expense, guessed from its name. */
const guesses: [RegExp, typeof Receipt][] = [
  [/coffee|kape|cafe|café|milk ?tea|drinks?|inom|beer/i, Coffee],
  [/grocer|palengke|market|supermarket|snack/i, ShoppingBasket],
  [/hotel|house|transient|airbnb|rent|room|resort|villa/i, Home],
  [/flight|plane|airfare|airport|ferry/i, Plane],
  [/gas|bus|van|grab|taxi|jeep|fare|toll|parking|fuel|transport|ride/i, Bus],
  [/gift|regalo|birthday|cake/i, Gift],
  [/food|dinner|lunch|breakfast|brunch|merienda|samgyup|sisig|pizza|chicken|jollibee|bbq|buffet|pulutan|meal|eat/i, Utensils],
];
const pictureFor = (title: string) => guesses.find(([words]) => words.test(title))?.[1] ?? Receipt;
const tokenSpot = (i: number, n: number) => {
  if (n === 1 || (n === 6 && i === 5)) return { x: CX, y: CY };
  const around = n === 6 ? 5 : n, a = -Math.PI / 2 + (n === 2 ? Math.PI / 2 : 0) + i / around * Math.PI * 2, r = n === 2 ? 38 : n === 3 ? 48 : 64;
  return { x: CX + r * Math.cos(a), y: CY + r * Math.sin(a) };
};
const place = (p: { x: number; y: number }) => ({ left: `${p.x / W * 100}%`, top: `${p.y / H * 100}%` });

/** Everyone sits at a table with the latest expenses on it. Tap an expense to see who shared it, or a person to see who they pay. */
export function GroupTable({ tone, members, looks, expenses, transfers, userId, name, picked, onPick, onInvite, onAddFor }: {
  tone: string; members: Member[]; looks: Record<string, Look>; expenses: GroupExpense[] | null; transfers: Transfer[] | null; userId?: string; name: (id: string) => string;
  picked: string | null; onPick: (id: string | null) => void; onInvite: () => void; onAddFor: (id: string) => void;
}) {
  const [spinning, setSpinning] = useState<string | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [dish, setDish] = useState<string | null>(null);
  const [still] = useState(calm);
  const stage = useRef<HTMLDivElement>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // You sit at the bottom. In a big group, people with something to settle get a seat first.
  const seated = useMemo(() => {
    const busy = new Set((transfers ?? []).flatMap(t => [t.from, t.to]));
    const others = members.filter(m => m.user_id !== userId).sort((a, b) => Number(busy.has(b.user_id)) - Number(busy.has(a.user_id)));
    return [...members.filter(m => m.user_id === userId), ...others].slice(0, seatsMax);
  }, [members, transfers, userId]);
  const empty = seated.length === 1 ? 2 : 0, count = seated.length + empty;
  const size = count <= 6 ? 64 : count <= 8 ? 54 : 46;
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

  // Eyes follow a mouse. Touch screens skip this.
  function look(event: React.PointerEvent) {
    if (still || event.pointerType !== "mouse") return;
    stage.current?.querySelectorAll<HTMLElement>(".seat").forEach(seat => {
      const box = seat.getBoundingClientRect(), dx = event.clientX - box.left - box.width / 2, dy = event.clientY - box.top - size / 2, d = Math.hypot(dx, dy) || 1, reach = Math.min(1, d / 60);
      seat.style.setProperty("--look-x", `${(dx / d * reach * 6).toFixed(1)}px`); seat.style.setProperty("--look-y", `${(dy / d * reach * 6).toFixed(1)}px`);
    });
  }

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
  return <div className="group-table" style={toneStyle(tone)}>
    <div className="table-caption" aria-live="polite">
      {spinning ? <strong>Who is it going to be…</strong>
      : next ? <strong>{name(next)} {next === userId ? "pay" : "pays"} next!</strong>
      : open ? <><strong>{open.title} · {money(open.amount_cents)}</strong><span>{name(open.paid_by)} paid. {open.split_among.length === 1 ? `Only for ${lower(open.split_among[0])}.` : `${everyone ? "Everyone shares it" : `Shared by ${list(open.split_among)}`}, ${shares[0] === shares[shares.length - 1] ? "" : "about "}${money(Math.round(open.amount_cents / shares.length))} each.`}</span></>
      : picked ? mine.length ? mine.map(t => <strong key={`${t.from}-${t.to}`}>{name(t.from)} {t.from === userId ? "pay" : "pays"} {lower(t.to)} {money(t.amount)}</strong>) : <strong>{name(picked)} {picked === userId ? "are" : "is"} all even</strong>
      : seated.length === 1 ? <><strong>Save them a seat</strong><span>Invite someone to start splitting.</span></>
      : tokens.length ? <><strong>Who shared what?</strong><span>Tap an expense, or tap a person.</span></>
      : <><strong>The table is set</strong><span>Add an expense and it lands here.</span></>}
    </div>
    <div className="table-stage" ref={stage} onPointerMove={look} style={{ "--seat": `${size}px` } as CSSProperties}>
      <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        <circle className="table-edge" cx={CX} cy={CY + 9} r={tableR}/><circle className="table-top" cx={CX} cy={CY} r={tableR}/><circle className="table-line" cx={CX} cy={CY} r={tableR - 9}/>
        {lines.map(t => <g key={`${t.from}-${t.to}`}>
          <path className="pay-rail" d={t.d}/><path className="pay-tip" d="M-7 -7L4 0L-7 7" transform={`translate(${t.end.x.toFixed(1)} ${t.end.y.toFixed(1)}) rotate(${t.turn.toFixed(1)})`}/>
          {!still && <g className="pay-coin"><circle r="12"/><text textAnchor="middle" y="5">₱</text><animateMotion dur="1.9s" repeatCount="indefinite" path={t.d} keyPoints="0;1;1" keyTimes="0;.8;1" calcMode="spline" keySplines=".45 0 .4 1;0 0 1 1"/><animate attributeName="opacity" dur="1.9s" repeatCount="indefinite" values="0;1;1;0;0" keyTimes="0;.1;.68;.8;1"/></g>}
        </g>)}
      </svg>
      {tokens.map((e, i) => { const Picture = pictureFor(e.title); return <button type="button" key={e.id} className="token" aria-label={`${e.title}, ${money(e.amount_cents)}`} aria-pressed={dish === e.id} disabled={!!spinning} data-away={!!picked || undefined}
        style={{ ...place(tokenSpot(i, tokens.length)), "--payer": looks[e.paid_by]?.tone ?? nobody, "--i": i, "--tilt": `${[-6, 5, -3, 7, -5, 4][i]}deg` } as CSSProperties}
        onClick={() => { onPick(null); setNext(null); setDish(dish === e.id ? null : e.id); }}><Picture size={24}/></button>; })}
      {seated.map((m, i) => <button type="button" key={m.user_id} className="seat" style={{ ...place(at(i)), "--i": i } as CSSProperties} aria-pressed={picked === m.user_id} disabled={!!spinning} data-lit={lit.has(m.user_id) || undefined} data-dim={(lit.size > 0 && !lit.has(m.user_id)) || undefined}
        onClick={() => { setNext(null); setDish(null); onPick(picked === m.user_id ? null : m.user_id); }}>
        <Buddy look={looks[m.user_id]} size={size} happy={lit.has(m.user_id) || transfers?.length === 0}/><span>{name(m.user_id)}</span>
      </button>)}
      {Array.from({ length: empty }, (_, i) => <button type="button" key={i} className="seat seat-empty" style={place(at(i + 1))} onClick={onInvite}><i><Plus size={22}/></i><span>Invite</span></button>)}
    </div>
    {members.length > 1 && members.length <= seatsMax && <div className="table-actions">
      <button type="button" className="outline-button" onClick={spin} disabled={!!spinning}><RefreshCw size={16}/> {next ? "Spin again" : "Spin: who pays next?"}</button>
      {next && <button type="button" className="outline-button" onClick={() => onAddFor(next)}><Plus size={16}/> Add what {lower(next)} paid</button>}
    </div>}
    {members.length > seatsMax && <p className="fg-note">Showing {seatsMax} of {members.length} people. Everyone is listed under Members.</p>}
  </div>;
}

/** A tub that fills up as the group saves. */
export function GoalTub({ pct }: { pct: number }) {
  return <span className="goal-tub" aria-hidden="true" data-full={pct >= 100 || undefined} data-high={pct >= 45 || undefined}><i style={{ height: `${pct}%` }}><svg viewBox="0 0 120 8" preserveAspectRatio="none"><path d="M0 8V4Q15 0 30 4T60 4T90 4T120 4V8Z"/></svg></i><b>{pct}%</b></span>;
}

/** Shown once when a group gets even or fills a goal. */
export function Confetti({ onDone }: { onDone: () => void }) {
  const bits = useMemo(() => Array.from({ length: 44 }, (_, i) => ({ left: Math.random() * 100, delay: Math.random() * .35, turn: 200 + Math.random() * 700, drift: Math.random() * 160 - 80, tone: tones[i % tones.length], round: i % 3 === 0 })), []);
  useEffect(() => { const timer = setTimeout(onDone, calm() ? 0 : 2600); return () => clearTimeout(timer); }, [onDone]);
  return <div className="confetti" aria-hidden="true">{bits.map((b, i) => <i key={i} data-round={b.round || undefined} style={{ left: `${b.left}%`, background: b.tone, animationDelay: `${b.delay}s`, "--turn": `${b.turn}deg`, "--drift": `${b.drift}px` } as CSSProperties}/>)}</div>;
}

/** One real text field drawn as eight boxes, so typing, pasting and autofill work as usual. */
export function CodeField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const at = Math.min(value.length, 7);
  return <span className="code-field"><input required maxLength={8} autoCapitalize="characters" autoComplete="off" spellCheck={false} aria-label="Group invite code" value={value} onChange={event => onChange(event.target.value.toUpperCase())} onSelect={event => { const el = event.currentTarget; if (el.selectionStart === el.selectionEnd && el.selectionEnd !== el.value.length) el.setSelectionRange(el.value.length, el.value.length); }}/>
    <span aria-hidden="true">{Array.from({ length: 8 }, (_, i) => <i key={i} data-on={!!value[i] || undefined} data-at={i === at || undefined}>{value[i] ?? ""}</i>)}</span></span>;
}
