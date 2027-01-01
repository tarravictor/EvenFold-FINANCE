import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Copy, Phone, Shield } from "@/components/icons";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { BusyLabel, LoadingNote } from "./progress";
import { gcashNumberOf, myGcashNumber, setGcashNumber } from "./circles-client";
import { notify } from "./toast";

// Your GCash number, so people in your groups can pay you. Needs supabase/migrations/20261231010000_icons_and_gcash.sql;
// until that is applied `ready` stays false and nothing here is asked for or shown.
type State = { ready: boolean; number: string };
const empty: State = { ready: false, number: "" };
let state = empty, epoch = 0;
const listeners = new Set<() => void>();
const set = (next: State) => { state = next; listeners.forEach(listener => listener()); };
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export const useGcash = () => useSyncExternalStore(subscribe, () => state, () => empty);
export async function refreshGcash(owner: string) {
  const started = epoch;
  try { const number = await myGcashNumber(owner); if (started === epoch) set({ ready: true, number }); } catch { /* Not set up yet, or offline. */ }
}
export async function saveGcash(number: string | null) { await setGcashNumber(number); set({ ready: true, number: number ?? "" }); }
/** On sign-out, so the next account on this device starts clean. */
export function forgetGcash() { epoch++; set(empty); }

/** Accepts 0917 123 4567, 917…, 63917… and +63917…. Returns 09171234567, or "" when it is not a Philippine mobile number. */
export function cleanNumber(value: string) {
  const digits = value.replace(/[\s().-]/g, "").replace(/^\+/, "");
  const match = /^(?:63|0)?(9\d{9})$/.exec(digits);
  return match ? `0${match[1]}` : "";
}
export const spaced = (number: string) => number.replace(/^(\d{4})(\d{3})(\d{4})$/, "$1 $2 $3");

export function GcashForm({ action, busyText = "Saving…", onSaved }: { action: string; busyText?: string; onSaved: () => unknown }) {
  const saved = useGcash().number;
  const [value, setValue] = useState(saved && spaced(saved));
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  async function submit(event: React.FormEvent) {
    event.preventDefault(); event.stopPropagation();
    const number = cleanNumber(value);
    if (!number) { setProblem("Enter an 11-digit mobile number that starts with 09."); return; }
    setBusy(true); setProblem("");
    try { await saveGcash(number); await onSaved(); }
    catch (cause) { setProblem(cause instanceof Error ? cause.message : "Could not save your number. Try again."); }
    finally { setBusy(false); }
  }
  return <form className="form-grid" onSubmit={event => void submit(event)}>
    <label>GCash number<input required type="tel" inputMode="tel" autoComplete="tel-national" maxLength={20} placeholder="0917 123 4567" value={value} aria-invalid={!!problem || undefined} aria-describedby={problem ? "gcash-problem" : undefined} onChange={event => { setValue(event.target.value); setProblem(""); }}/></label>
    {problem && <p id="gcash-problem" className="form-error" role="alert">{problem}</p>}
    <p className="gcash-privacy"><Shield size={18}/><span>Used for paying each other in Groups, and filled in on payment reminders you choose to send. People in a group with you see it when they record an online payment to you. You can change or remove it in Account settings.</span></p>
    <label className="gcash-agree"><input type="checkbox" required checked={agree} onChange={event => setAgree(event.target.checked)}/><span>I agree to EvenFold storing my GCash number for this purpose, under the Data Privacy Act of 2012 (RA 10173).</span></label>
    <button className="primary-button" disabled={busy}><BusyLabel busy={busy} text={busyText}>{action}</BusyLabel></button>
  </form>;
}

export function GcashDialog({ action, busyText, note, onSaved, onClose }: { action: string; busyText?: string; note: string; onSaved: () => unknown; onClose: () => void }) {
  return <Dialog open onOpenChange={open => { if (!open) onClose(); }}><DialogContent><DialogHeader><DialogTitle>Add your GCash number</DialogTitle><DialogDescription>{note}</DialogDescription></DialogHeader>
    <GcashForm action={action} busyText={busyText} onSaved={onSaved}/></DialogContent></Dialog>;
}

const touch = () => window.matchMedia("(pointer: coarse)").matches;
/** GCash publishes no link that carries a number or an amount, so this only opens the app. */
const appLink = () => /android/i.test(navigator.userAgent) ? "intent://#Intent;scheme=gcash;package=com.globe.gcash.android;end" : "gcash://";

/** Who to pay and how much, shown to the payer before they add their proof. */
export function PayWithGcash({ circle, to, name, amount }: { circle: string; to: string; name: string; amount: string }) {
  const [number, setNumber] = useState<string | null | undefined>(undefined);
  const [problem, setProblem] = useState("");
  const [stuck, setStuck] = useState(false);
  const timer = useRef(0);
  useEffect(() => {
    let open = true;
    setNumber(undefined); setProblem("");
    gcashNumberOf(circle, to).then(found => { if (open) setNumber(found); }).catch(cause => { if (open) setProblem(cause instanceof Error ? cause.message : "Could not load the GCash number."); });
    return () => { open = false; window.clearTimeout(timer.current); };
  }, [circle, to]);
  const pesos = Number(amount) > 0 ? Number(amount).toFixed(2) : "";
  async function copy(text: string, what: string) {
    try { await navigator.clipboard.writeText(text); notify(`${what} copied`); return true; }
    catch { notify(`Could not copy. Type the ${what.toLowerCase()} instead.`, { tone: "error" }); return false; }
  }
  async function openApp() {
    if (!number) return;
    setStuck(false);
    await copy(number, "GCash number");
    window.location.href = appLink();
    timer.current = window.setTimeout(() => { if (document.visibilityState === "visible") setStuck(true); }, 2000);
  }
  if (problem) return <p className="form-error" role="alert">{problem}</p>;
  if (number === undefined) return <LoadingNote text="Loading GCash number…"/>;
  if (!number) return <p className="gcash-missing">{name} has not added a GCash number yet. Ask {name} to add it in Account settings, or pay another way.</p>;
  return <section className="gcash-pay" aria-label={`Pay ${name} with GCash`}>
    <h3>Pay {name} with GCash</h3>
    <div className="gcash-lines">
      <div><small>GCash number</small><strong>{spaced(number)}</strong><button type="button" className="outline-button" aria-label="Copy GCash number" onClick={() => void copy(number, "GCash number")}><Copy size={16}/> Copy</button></div>
      {pesos && <div><small>Amount</small><strong>₱{Number(pesos).toLocaleString("en-PH", { minimumFractionDigits: 2 })}</strong><button type="button" className="outline-button" aria-label="Copy amount" onClick={() => void copy(pesos, "Amount")}><Copy size={16}/> Copy</button></div>}
    </div>
    {touch() ? <><button type="button" className="outline-button gcash-open" onClick={() => void openApp()}><Phone size={18}/> Copy number and open GCash</button>
      <p className="fg-note">In GCash, choose Send, paste the number and enter the amount. Check the name before you send. Then come back and add your screenshot.</p></>
    : <p className="fg-note">Open GCash on your phone and send to this number. Check the name before you send. Then add your screenshot below.</p>}
    {stuck && <p className="fg-note" role="status">GCash did not open? Open it from your home screen. The number is ready to paste.</p>}
  </section>;
}
