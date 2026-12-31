import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from "react";
import { money } from "./finance-utils";
import { Plus, RefreshCw } from "@/components/icons";
import type { Photos } from "./profile-photos";
import { Picture, pictureFor } from "./group-pictures";
import { evenSplit, type Circle, type GroupExpense, type Member, type Transfer } from "./circles-client";

// The playful side of Groups: a colour and a little character for each person, and the table that shows who shared what.
// Everything here is drawn from data the group already has. Nothing extra is saved or sent.

/** Fills that keep dark text and faces readable (8:1 or better against #16181d) in light and dark mode. */
const tones = ["#ffb057", "#7cc4ff", "#ff9ecb", "#ffd23f", "#c3a6ff", "#ff9a80", "#6fe0dc", "#c6ec5a"];
const nobody = "#c3c8d0";
export type Look = { tone: string; shape: number; wears?: number; photo?: string };
export const strangerLook: Look = { tone: nobody, shape: 0 };
export const toneStyle = (tone: string) => ({ "--tone": tone }) as CSSProperties;

/** The photo each person set in Account settings, or a character until they set one. Everyone sees the same colours: they follow the order people joined. */
export function memberLooks(members: Member[], photos: Photos = {}): Record<string, Look> {
  const order = [...members].sort((a, b) => a.joined_at.localeCompare(b.joined_at) || a.user_id.localeCompare(b.user_id));
  return Object.fromEntries(order.map((m, i) => [m.user_id, { tone: tones[i % tones.length], shape: i % shapes.length, wears: i % outfits.length, photo: photos[m.user_id] }]));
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

// Something to wear, so people stay easy to tell apart when colours repeat.
const outfits = [
  <><g transform="translate(0 -7)"><path d="M21 34Q22 8 50 8t29 26Q50 24 21 34Z" fill="#2f6ea3"/><path d="M24 31Q26 11 48 10q-12 7-14 18Z" fill="#7cc4ff"/><path d="M19 35Q50 21 82 34q12 3 12 8-20-3-34-4T19 39Z" fill="#234f75"/><circle cx="50" cy="8" r="3.5" fill="#234f75"/></g></>,
  <><circle cx="37" cy="46" r="13" fill="#fff" fillOpacity=".35" stroke="#16181d" strokeWidth="4"/><circle cx="64" cy="46" r="13" fill="#fff" fillOpacity=".35" stroke="#16181d" strokeWidth="4"/><path d="M50 45q.5-2 1 0" stroke="#16181d" strokeWidth="4"/></>,
  <><path d="M49 17Q48 6 50 0" fill="none" stroke="#2f7a3b" strokeWidth="4" strokeLinecap="round"/><path d="M50 6Q34 7 30-5q15-5 20 11Z" fill="#3f9d4d"/><path d="M50 5Q52-10 68-10q1 14-18 15Z" fill="#7ccf6a"/></>,
  <><path d="M20 35Q20 6 50 6t30 29Z" fill="#a92f22"/><path d="M24 33Q25 10 48 8q-12 9-12 25Z" fill="#dc5240"/><rect x="16" y="28" width="68" height="13" rx="6.5" fill="#fff"/><path d="M27 30v9M38 30v9M50 30v9M62 30v9M73 30v9" stroke="#d5dae2" strokeWidth="3"/><circle cx="50" cy="5" r="7" fill="#fff"/></>,
  <><path d="M10 48Q10 9 50 9t40 39" fill="none" stroke="#566074" strokeWidth="7"/><rect x="1" y="40" width="15" height="25" rx="7" fill="#566074"/><rect x="84" y="40" width="15" height="25" rx="7" fill="#566074"/><path d="M5 46v11M88 46v11" stroke="#7b8492" strokeWidth="3" strokeLinecap="round"/></>,
  <><path d="M29 30q-14-2-12-13 3-10 14-7Q36-2 50-2t19 12q11-3 14 7 2 11-12 13Z" fill="#d5dae2"/><path d="M29 28q-12-3-10-12 4-7 13-4Q37 1 49 1q-8 10-6 27Z" fill="#fff"/><rect x="28" y="24" width="44" height="12" rx="4" fill="#fff"/><path d="M30 34h40" stroke="#c4ccd7" strokeWidth="3" strokeLinecap="round"/></>,
  null,
];

/** A member's photo, or their character. Always shown next to their name, so it is hidden from screen readers. */
export function Buddy({ look = strangerLook, size = 40, happy = false }: { look?: Look; size?: number; happy?: boolean }) {
  const id = useId(), shape = shapes[look.shape];
  return <svg className="buddy" viewBox="0 0 100 100" width={size} height={size} aria-hidden="true" data-happy={happy || undefined}>
    <defs><radialGradient id={id} cx=".34" cy=".26" r=".85"><stop offset="0" stopColor="#fff" stopOpacity=".55"/><stop offset=".45" stopColor="#fff" stopOpacity="0"/><stop offset="1" stopColor="#3a1230" stopOpacity=".34"/></radialGradient></defs>
    <g className="buddy-hands" fill={look.tone} stroke="#3a1230" strokeOpacity=".28" strokeWidth="2"><circle cx="9" cy="74" r="9"/><circle cx="91" cy="74" r="9"/></g>
    {look.photo ? <><clipPath id={`${id}p`}><circle cx="50" cy="50" r="41"/></clipPath><circle cx="50" cy="50" r="48" fill={look.tone}/><circle cx="50" cy="50" r="43" fill="#fff"/><image href={look.photo} x="9" y="9" width="82" height="82" preserveAspectRatio="xMidYMid slice" clipPath={`url(#${id}p)`}/></> : <>
    <path d={shape} fill={look.tone}/><path d={shape} fill={`url(#${id})`}/>
    <g fill="#e0455e" opacity=".42"><ellipse cx="26" cy="59" rx="7" ry="4.5"/><ellipse cx="74" cy="59" rx="7" ry="4.5"/></g>
    <g className="buddy-eyes"><g><ellipse cx="37" cy="46" rx="6" ry="8" fill="#16181d"/><circle cx="35" cy="43" r="2.4" fill="#fff"/></g><g><ellipse cx="63" cy="46" rx="6" ry="8" fill="#16181d"/><circle cx="61" cy="43" r="2.4" fill="#fff"/></g></g>
    {happy ? <><path d="M35 60h30a15 16 0 0 1-30 0Z" fill="#5c1626"/><path d="M41 71q9-6 18 0-9 9-18 0Z" fill="#ff7d8c"/></> : <path d="M41 62q9 8 18 0" fill="none" stroke="#16181d" strokeWidth="4.5" strokeLinecap="round"/>}
    {outfits[look.wears ?? outfits.length - 1]}</>}
  </svg>;
}

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const W = 360, H = 392, CX = 180, CY = 178, tableR = 106, seatR = 144, seatsMax = 10, tokensMax = 6;

const tokenSpot = (i: number, n: number) => {
  if (n === 1 || (n === 6 && i === 5)) return { x: CX, y: CY };
  const around = n === 6 ? 5 : n, a = -Math.PI / 2 + (n === 2 ? Math.PI / 2 : 0) + i / around * Math.PI * 2, r = n === 2 ? 38 : n === 3 ? 48 : 64;
  return { x: CX + r * Math.cos(a), y: CY + r * Math.sin(a) };
};
const place = (p: { x: number; y: number }) => ({ left: `${p.x / W * 100}%`, top: `${p.y / H * 100}%` });

/** Looking down on a round wooden table with a woven banig mat in the group's colour. */
function TableTop() {
  const id = useId();
  const ring = (r: number, width: number, pieces: number, fill: string, shift = 0) => { const step = 2 * Math.PI * r / pieces; return <circle cx={CX} cy={CY} r={r} fill="none" stroke={fill} strokeWidth={width} strokeDasharray={`${step / 2} ${step / 2}`} strokeDashoffset={step * shift}/>; };
  return <>
    <defs>
      <radialGradient id={`${id}w`} cx=".36" cy=".28" r=".85"><stop offset="0" stopColor="#e9b983"/><stop offset=".55" stopColor="#cf9159"/><stop offset="1" stopColor="#a5683a"/></radialGradient>
      <radialGradient id={`${id}l`} cx=".34" cy=".26" r=".9"><stop offset="0" stopColor="#fff" stopOpacity=".38"/><stop offset=".5" stopColor="#fff" stopOpacity="0"/><stop offset="1" stopColor="#2b1206" stopOpacity=".24"/></radialGradient>
      <radialGradient id={`${id}s`}><stop offset=".72" stopColor="#16181d" stopOpacity=".34"/><stop offset="1" stopColor="#16181d" stopOpacity="0"/></radialGradient>
      <clipPath id={`${id}c`}><circle cx={CX} cy={CY} r={tableR}/></clipPath>
    </defs>
    <ellipse cx={CX + 3} cy={CY + 20} rx={tableR + 14} ry={tableR + 10} fill={`url(#${id}s)`}/>
    <circle cx={CX} cy={CY + 11} r={tableR} fill="#6f3f1d"/><circle cx={CX} cy={CY + 7} r={tableR} fill="#8a5229"/>
    <circle cx={CX} cy={CY} r={tableR} fill={`url(#${id}w)`}/>
    <g clipPath={`url(#${id}c)`} fill="none" stroke="#7d4a24" strokeOpacity=".5">
      {[-76, -38, 0, 38, 76].map(x => <path key={x} d={`M${CX + x} 60V300`} strokeWidth="1.6"/>)}
      {[-98, -88, -60, -50, -24, -12, 14, 27, 52, 63, 90, 99].map((x, i) => <path key={x} d={`M${CX + x} 60q${i % 2 ? 7 : -6} 50 0 110t${i % 3 ? 4 : -5} 130`} strokeWidth="1" strokeOpacity=".32"/>)}
    </g>
    <circle cx={CX} cy={CY} r={tableR - 1.5} fill="none" stroke="#ffe2bd" strokeOpacity=".55" strokeWidth="2"/>
    <circle cx={CX + 1} cy={CY + 3} r="92" fill="#4a2810" opacity=".3"/>
    <circle className="mat" cx={CX} cy={CY} r="91"/>
    {ring(86, 7, 72, "#fff", 0)}{ring(78, 4, 60, "#16181d", .25)}{ring(70, 9, 36, "#fff", .25)}{ring(60, 9, 36, "#16181d", 0)}{ring(47, 7, 26, "#fff", 0)}{ring(37, 7, 26, "#16181d", .25)}{ring(20, 9, 12, "#fff", 0)}
    <circle className="mat-wash" cx={CX} cy={CY} r="91"/>
    <circle cx={CX} cy={CY} r="91" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="1.5" strokeDasharray="1 4" strokeLinecap="round"/>
    <circle cx={CX} cy={CY} r={tableR} fill={`url(#${id}l)`}/>
  </>;
}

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
        <TableTop/>
        {lines.map(t => <g key={`${t.from}-${t.to}`}>
          <path className="pay-rail" d={t.d}/><path className="pay-tip" d="M-7 -7L4 0L-7 7" transform={`translate(${t.end.x.toFixed(1)} ${t.end.y.toFixed(1)}) rotate(${t.turn.toFixed(1)})`}/>
          {!still && <g className="pay-coin"><circle r="13" cy="1.5" fill="#a86d00"/><circle r="12.5" fill="#ffd23f"/><circle r="9.5" fill="none" stroke="#d99a00" strokeWidth="1.5"/><text textAnchor="middle" y="4.5">₱</text><animateMotion dur="1.9s" repeatCount="indefinite" path={t.d} keyPoints="0;1;1" keyTimes="0;.8;1" calcMode="spline" keySplines=".45 0 .4 1;0 0 1 1"/><animate attributeName="opacity" dur="1.9s" repeatCount="indefinite" values="0;1;1;0;0" keyTimes="0;.1;.68;.8;1"/></g>}
        </g>)}
      </svg>
      {tokens.map((e, i) => <button type="button" key={e.id} className="token" aria-label={`${e.title}, ${money(e.amount_cents)}`} aria-pressed={dish === e.id} disabled={!!spinning} data-away={!!picked || undefined}
        style={{ ...place(tokenSpot(i, tokens.length)), "--i": i, "--tilt": `${[-6, 5, -3, 7, -5, 4][i]}deg` } as CSSProperties}
        onClick={() => { onPick(null); setNext(null); setDish(dish === e.id ? null : e.id); }}><Picture name={pictureFor(e.title)}/><span className="token-payer"><Buddy look={looks[e.paid_by]} size={22}/></span></button>)}
      {seated.map((m, i) => <button type="button" key={m.user_id} className="seat" style={{ ...place(at(i)), "--i": i } as CSSProperties} aria-pressed={picked === m.user_id} disabled={!!spinning} data-lit={lit.has(m.user_id) || undefined} data-dim={(lit.size > 0 && !lit.has(m.user_id)) || undefined}
        onClick={() => { setNext(null); setDish(null); onPick(picked === m.user_id ? null : m.user_id); }}>
        <Buddy look={looks[m.user_id]} size={size} happy={lit.has(m.user_id) || transfers?.length === 0}/><span>{name(m.user_id)}{open?.split_among.includes(m.user_id) && <small>{money(shares[open.split_among.indexOf(m.user_id)])}</small>}</span>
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

/** A jar that fills with coins as the group saves. */
export function GoalJar({ pct }: { pct: number }) {
  const id = useId(), level = 98 - pct * .72;
  return <svg className="goal-jar" viewBox="0 0 88 108" width="88" height="108" aria-hidden="true" data-full={pct >= 100 || undefined}>
    <defs><clipPath id={id}><path d="M14 27q-7 5-7 15v46q0 13 13 13h48q13 0 13-13V42q0-10-7-15Z"/></clipPath></defs>
    <path className="jar-glass" d="M14 23q-10 6-10 19v46q0 16 16 16h48q16 0 16-16V42q0-13-10-19Z"/>
    <g clipPath={`url(#${id})`}><g className="jar-coins" style={{ transform: `translateY(${level}px)` }}>{pct > 0 && Array.from({ length: 10 }, (_, row) => Array.from({ length: 6 }, (_, i) => { const x = i * 17 + (row % 2 ? -2 : 6), y = row * 9 + (i * 5 + row * 3) % 4; return <g key={`${row}-${i}`} transform={`rotate(${(i * 37 + row * 23) % 24 - 12} ${x} ${y})`}><ellipse cx={x} cy={y + 2.5} rx="10.5" ry="6" fill="#a86d00"/><ellipse cx={x} cy={y} rx="10.5" ry="6" fill="#ffd23f"/><ellipse cx={x} cy={y} rx="7" ry="3.6" fill="none" stroke="#d99a00" strokeWidth="1.3"/></g>; }))}</g></g>
    <path d="M14 45q0-8 4-11" fill="none" stroke="#fff" strokeOpacity=".8" strokeWidth="4" strokeLinecap="round"/><path d="M13.5 55v14" stroke="#fff" strokeOpacity=".6" strokeWidth="4" strokeLinecap="round"/>
    <rect x="10" y="6" width="68" height="18" rx="6" fill="#7a4a26"/><rect x="10" y="5" width="68" height="14" rx="6" fill="#c98f5a"/><path d="M18 10h34" stroke="#f0c99a" strokeWidth="3" strokeLinecap="round"/>
    <g transform="rotate(-3 44 66)"><rect x="19" y="54" width="51" height="25" rx="5" fill="#16181d" opacity=".25"/><rect x="18" y="52" width="51" height="25" rx="5" fill="#fffaf0"/><text x="43.5" y="70" textAnchor="middle">{pct}%</text></g>
  </svg>;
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
