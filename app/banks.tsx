import { useRef, useState } from "react";
import { PiggyBank } from "@/components/icons";
import { earnings, money, pesos } from "./finance-utils";

// Banks people can keep a goal's savings in. Pictures are the banks' own app icons from the App Store (Philippines);
// they belong to the banks. A bank without a picture shows its initials.
// The key is saved with the goal: never rename or reuse one.
const banks = {
  maya: ["Maya", "digital"], gotyme: ["GoTyme", "digital"], maribank: ["MariBank (SeaBank)", "digital"], tonik: ["Tonik", "digital"], uno: ["UNO Digital", "digital"], uniondigital: ["UnionDigital", "digital"],
  ofbank: ["OFBank", "digital"], cimb: ["CIMB", "digital"], komo: ["Komo", "digital"], diskartech: ["DiskarTech", "digital"], ownbank: ["OwnBank", "digital"], salmon: ["Salmon", "digital"],
  bdo: ["BDO", "traditional"], bpi: ["BPI", "traditional"], metrobank: ["Metrobank", "traditional"], landbank: ["Landbank", "traditional"], pnb: ["PNB", "traditional"], securitybank: ["Security Bank", "traditional"],
  chinabank: ["Chinabank", "traditional"], rcbc: ["RCBC", "traditional"], unionbank: ["UnionBank", "traditional"], eastwest: ["EastWest", "traditional"], dbp: ["DBP", "traditional"], psbank: ["PSBank", "traditional"],
  aub: ["AUB", "traditional"], bankcom: ["Bank of Commerce", "traditional"], banko: ["BPI BanKo", "traditional"], cbs: ["China Bank Savings", "traditional"], ctbc: ["CTBC", "traditional"], hsbc: ["HSBC", "traditional"],
  maybank: ["Maybank", "traditional"], pbcom: ["PBCOM", "traditional"], philtrust: ["Philtrust", "traditional"], sterling: ["Sterling Bank", "traditional"], veterans: ["Veterans Bank", "traditional"],
  other: ["Other bank", "other"],
} satisfies Record<string, [string, "digital" | "traditional" | "other"]>;
export type BankKey = keyof typeof banks;
const keys = Object.keys(banks) as BankKey[];
const groups = [["digital", "Digital banks"], ["traditional", "Traditional banks"], ["other", "Not listed"]] as const;
const pictures = import.meta.glob<string>("./banks/*.webp", { eager: true, import: "default", query: "?url&no-inline" });
export const isBank = (key: unknown): key is BankKey => typeof key === "string" && Object.hasOwn(banks, key);
export const bankName = (key: BankKey) => banks[key][0];

/** Decorative: always shown next to the bank's name. */
export function BankIcon({ bank, size = 36 }: { bank: BankKey | null; size?: number }) {
  const picture = bank && pictures[`./banks/${bank}.webp`];
  return <span className="bank-icon" aria-hidden="true" style={{ width: size, height: size }}>{picture ? <img src={picture} alt="" width={size} height={size} loading="lazy" decoding="async"/> : !bank || bank === "other" ? <PiggyBank size={20}/> : <b>{bankName(bank).replace(/[^A-Z]/g, "")}</b>}</span>;
}

/** The bank and interest rate in the goal form. Both are optional; the rate is asked for once there is a bank. */
export function BankField({ bank, rate, savedCents, onBank, onRate }: { bank: BankKey | null; rate: string; savedCents: number; onBank: (bank: BankKey | null) => void; onRate: (rate: string) => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const toggle = useRef<HTMLButtonElement>(null);
  const words = query.trim().toLowerCase();
  const found = keys.filter(key => key === "other" || `${bankName(key)} ${key}`.toLowerCase().includes(words));
  const pick = (next: BankKey | null) => { onBank(next); if (!next) onRate(""); setOpen(false); setQuery(""); toggle.current?.focus(); };
  const sample = savedCents || 1000000, earn = Number(rate) > 0 ? earnings(sample, Number(rate)) : null;
  return <div className="icon-field">
    <div className="icon-now"><BankIcon bank={bank}/><span className="icon-now-text"><b>{bank ? `Bank: ${bankName(bank)}` : "Bank (optional)"}</b>{!bank && <small>Where you keep this money</small>}</span>
      <button ref={toggle} type="button" className="outline-button" aria-expanded={open} onClick={() => { setOpen(!open); setQuery(""); }}>{open ? "Close" : bank ? "Change bank" : "Choose bank"}</button></div>
    {open && <div className="bank-list">
      <input type="search" aria-label="Search banks" placeholder="Search banks" maxLength={40} value={query} onChange={event => setQuery(event.target.value)} onKeyDown={event => { if (event.key === "Enter") event.preventDefault(); }}/>
      <div className="bank-scroll">{groups.map(([group, title]) => { const list = found.filter(key => banks[key][1] === group); return list.length > 0 && <div key={group} role="group" aria-label={title}><h3>{title}</h3><div className="bank-grid">{list.map(key => <button key={key} type="button" aria-pressed={bank === key} onClick={() => pick(key)}><BankIcon bank={key} size={40}/><span>{bankName(key)}</span></button>)}</div></div>; })}</div>
      {bank && <button type="button" className="outline-button" onClick={() => pick(null)}>Remove bank</button>}
      <small>Logos belong to their banks. EvenFold is not connected to your bank account.</small>
    </div>}
    {bank && <label>Interest rate, % per year (optional)<input type="number" inputMode="decimal" min="0.0001" max="50" step="0.0001" placeholder="e.g. 3.5" value={rate} onChange={event => onRate(event.target.value)}/><small>{earn ? `${money(sample)} earns about ${pesos(earn.day)} a day, or ${pesos(earn.year)} a year, after 20% tax.` : "Look for “p.a.” in your bank’s app. Rates change, so update it here when your bank does."}</small></label>}
  </div>;
}

type Saved = { name: string; savedCents: number; bank?: string; rate?: number };
/** The bank on a goal card, with what the money in it earns. */
export function GoalBank({ goal, onEdit }: { goal: Saved; onEdit: () => void }) {
  if (!isBank(goal.bank)) return <button type="button" className="goal-bank-add" aria-label={`Add your bank to ${goal.name}`} onClick={onEdit}><PiggyBank size={16}/>Add your bank and interest</button>;
  const earn = goal.rate && goal.savedCents ? earnings(goal.savedCents, goal.rate) : null;
  return <div className="goal-bank">
    <div className="goal-bank-head"><BankIcon bank={goal.bank}/><span><b>{bankName(goal.bank)}</b>{goal.rate ? <small>{goal.rate}% interest per year</small> : <button type="button" aria-label={`Add the interest rate to ${goal.name}`} onClick={onEdit}>Add the interest rate</button>}</span></div>
    {earn && <dl><div><dt>Per day</dt><dd>{pesos(earn.day)}</dd></div><div><dt>Per year</dt><dd>{pesos(earn.year)}</dd></div></dl>}
    {goal.rate && <small>{earn ? "Estimated interest after 20% tax. Not added to your savings." : "Add savings to see the interest you could earn."}</small>}
  </div>;
}
