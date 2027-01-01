import { useState } from "react";
import { ArrowDownLeft, Beach, Bike, Briefcase, Bus, Camera, Car, Coffee, Gamepad, Gift, GraduationCap, HandCoins, Health, Heart, Home, Laptop, Music, Paw, Phone, PiggyBank, Plane, Receipt, Ring, Shield, ShoppingBag, ShoppingBasket, Sparkles, Tag, Target, Utensils, type AppIcon } from "@/components/icons";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { BusyLabel } from "./progress";
import type { Entry } from "./finance-utils";

// Icons people choose for entries, goals and payments in a group. Until someone chooses, an entry follows its category and a goal its name.
const icons = {
  target: [Target, "Goal"], savings: [PiggyBank, "Savings"], emergency: [Shield, "Emergency"], travel: [Plane, "Travel"], beach: [Beach, "Beach"],
  home: [Home, "Home"], car: [Car, "Car"], bike: [Bike, "Bike"], phone: [Phone, "Phone"], laptop: [Laptop, "Laptop"], camera: [Camera, "Camera"], game: [Gamepad, "Gaming"],
  music: [Music, "Music"], school: [GraduationCap, "School"], health: [Health, "Health"], wedding: [Ring, "Wedding"], family: [Heart, "Family"], gift: [Gift, "Gift"],
  party: [Sparkles, "Party"], pet: [Paw, "Pet"], food: [Utensils, "Food"], coffee: [Coffee, "Drinks"], shopping: [ShoppingBag, "Shopping"], groceries: [ShoppingBasket, "Groceries"], business: [Briefcase, "Business"],
  ride: [Bus, "Ride"], rent: [Home, "Rent"], bills: [Receipt, "Bills"], ticket: [Tag, "Tickets"], other: [HandCoins, "Other"], tag: [Tag, "General"], lent: [ArrowDownLeft, "Money lent"],
} satisfies Record<string, [AppIcon, string]>;
export type IconKey = keyof typeof icons;
export const goalIcons: IconKey[] = ["target", "savings", "emergency", "travel", "beach", "home", "car", "bike", "phone", "laptop", "camera", "game", "music", "school", "health", "wedding", "family", "gift", "party", "pet", "food", "coffee", "shopping", "business"];
export const payIcons: IconKey[] = ["food", "coffee", "shopping", "ride", "travel", "beach", "rent", "bills", "ticket", "gift", "party", "other"];
export const entryIcons: IconKey[] = ["food", "coffee", "groceries", "shopping", "ride", "car", "bike", "travel", "beach", "home", "bills", "school", "health", "phone", "laptop", "camera", "game", "music", "ticket", "gift", "party", "family", "pet", "business"];
export const isIcon = (key: unknown): key is IconKey => typeof key === "string" && Object.hasOwn(icons, key);
export const iconName = (key: IconKey) => icons[key][1];

// First match wins, so the specific things come before the general ones.
const guesses: [RegExp, IconKey][] = [
  [/emergency|rainy day|\bsos\b|insurance/i, "emergency"],
  [/wedding|kasal|engagement|\bring\b|honeymoon/i, "wedding"],
  [/beach|boracay|siargao|palawan|el nido|coron\b|la union|elyu|bohol|panglao|zambales|batangas|puerto galera|resort|island|dagat/i, "beach"],
  [/macbook|laptop|computer|\bpc\b|desktop|monitor/i, "laptop"],
  [/i-?phone|cell ?phone|\bphone\b|smartphone|samsung|android|i-?pad|tablet|cellphone|selpon/i, "phone"],
  [/camera|gopro|dslr|\blens\b|drone/i, "camera"],
  [/playstation|\bps ?[45]\b|xbox|nintendo|switch\b|steam deck|gaming|console|\bgames?\b/i, "game"],
  [/concert|guitar|piano|ukulele|speaker|headphone|earphone|airpods|earbuds|music|gig\b/i, "music"],
  [/motor(cycle|bike)?\b|\bbike|bicycle|scooter|\bnmax\b|\bclick 1/i, "bike"],
  [/\bcars?\b|kotse|sasakyan|vehicle|toyota|honda|vios|wigo/i, "car"],
  [/tuition|school|college|enrol|matrikula|graduation|masters|review center|\bcourse|books?\b/i, "school"],
  [/hospital|medical|medicine|dental|dentist|braces|health|surgery|check-?up|gamot|glasses|\bgym\b/i, "health"],
  [/\bdogs?\b|\bcats?\b|\bpets?\b|puppy|kitten|\bvet\b|\baso\b|\bpusa\b/i, "pet"],
  [/house|\bhome\b|condo|apartment|\brent\b|bahay|furniture|renovation|appliance|\blot\b|\bsofa\b|\bbed\b/i, "home"],
  [/birthday|party|debut|fiesta|anniversary|reunion|new year/i, "party"],
  [/gift|regalo|christmas|pasko|present\b/i, "gift"],
  [/trip|travel|flight|vacation|bakasyon|japan|korea|singapore|hong ?kong|thailand|baguio|sagada|cebu|europe|\btour\b|plane|airfare/i, "travel"],
  [/\bbaby\b|family|pamilya|\bkids?\b|parents|\bmama\b|\bpapa\b/i, "family"],
  [/coffee|kape|\bcafe\b|milk ?tea|drinks/i, "coffee"],
  [/food|dinner|lunch|buffet|samgyup|restaurant|\beat|noche buena/i, "food"],
  [/shoes|sneaker|clothes|\bbag\b|shopping|damit|grocer|watch\b/i, "shopping"],
  [/business|negosyo|capital|puhunan|\bshop\b|\bstore\b/i, "business"],
  [/saving|ipon|\bfund\b|invest|retire|\bmp2\b/i, "savings"],
];
export const guessIcon = (name: string): IconKey => guesses.find(([words]) => words.test(name))?.[1] ?? "target";
/** What to draw for a goal: the chosen icon, or the one its name suggests. */
export const goalIcon = (goal: { name: string; icon?: string | null }): IconKey => isIcon(goal.icon) ? goal.icon : guessIcon(goal.name);

const categoryIcons: Record<string, IconKey> = { Food: "food", Coffee: "coffee", Groceries: "groceries", Transport: "ride", School: "school", Bills: "bills", Shopping: "shopping" };
type EntryLook = Pick<Entry, "kind" | "category" | "icon">;
const usualIcon = (entry: EntryLook): IconKey => entry.kind === "loan" ? "lent" : Object.hasOwn(categoryIcons, entry.category) ? categoryIcons[entry.category] : "tag";
/** What to draw for an expense or money lent: the chosen icon, or the usual one for its category. */
export const entryIcon = (entry: EntryLook): IconKey => isIcon(entry.icon) ? entry.icon : usualIcon(entry);

export function PickedIcon({ icon, size = 18 }: { icon: IconKey; size?: number }) { const Glyph = icons[icon][0]; return <Glyph size={size}/>; }

export function IconGrid({ options, value, onChange, legend, name }: { options: IconKey[]; value: IconKey | null; onChange: (icon: IconKey) => void; legend: string; name: string }) {
  return <fieldset className="fg-icons icon-grid"><legend>{legend}</legend>{options.map(key => <label key={key} className={value === key ? "active" : ""}><input type="radio" name={name} value={key} checked={value === key} onChange={() => onChange(key)}/><PickedIcon icon={key} size={22}/><span>{iconName(key)}</span></label>)}</fieldset>;
}

/** The icon row in a goal form. It follows the name until you choose one yourself. */
export function GoalIconField({ name, value, onChange }: { name: string; value: IconKey | null; onChange: (icon: IconKey) => void }) {
  return <IconField shown={value ?? guessIcon(name)} note={value ? "" : "Suggested from the name"} options={goalIcons} onChange={onChange} name="goal-icon"/>;
}

/** The icon row in the entry form. Choosing the usual icon again lets it follow the category. */
export function EntryIconField({ kind, category, value, onChange }: { kind: Entry["kind"]; category: string; value: IconKey | null; onChange: (icon: IconKey | null) => void }) {
  const usual = usualIcon({ kind, category });
  return <IconField shown={value ?? usual} note={value ? "" : kind === "loan" ? "The usual icon for money lent" : "Follows the category"} options={[usual, ...entryIcons.filter(key => key !== usual)]} onChange={icon => onChange(icon === usual ? null : icon)} name="entry-icon"/>;
}

function IconField({ shown, note, options, onChange, name }: { shown: IconKey; note: string; options: IconKey[]; onChange: (icon: IconKey) => void; name: string }) {
  const [open, setOpen] = useState(false);
  return <div className="icon-field">
    <div className="icon-now"><span className="fg-goal-icon" aria-hidden="true"><PickedIcon icon={shown} size={20}/></span><span className="icon-now-text"><b>Icon: {iconName(shown)}</b>{note && <small>{note}</small>}</span>
      <button type="button" className="outline-button" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Done" : "Change icon"}</button></div>
    {open && <IconGrid options={options} value={shown} onChange={onChange} legend="Choose an icon" name={name}/>}
  </div>;
}

export function IconDialog({ open, title, note, options, value, busy, onClose, onSave }: { open: boolean; title: string; note: string; options: IconKey[]; value: IconKey | null; busy: boolean; onClose: () => void; onSave: (icon: IconKey) => void }) {
  const [icon, setIcon] = useState(value);
  return <Dialog open={open} onOpenChange={open => { if (!open) onClose(); }}><DialogContent><DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>{note}</DialogDescription></DialogHeader>
    <form className="form-grid" onSubmit={event => { event.preventDefault(); if (icon) onSave(icon); }}>
      <IconGrid options={options} value={icon} onChange={setIcon} legend="Choose an icon" name="pick-icon"/>
      <button className="primary-button" disabled={busy || !icon}><BusyLabel busy={busy} text="Saving…">Save icon</BusyLabel></button>
    </form></DialogContent></Dialog>;
}
