import React, { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { FaceScan, Fingerprint } from "@/components/icons";
import { BusyLabel } from "../app/progress";
import { notify, notifyError } from "../app/toast";
import type { ConfirmTarget } from "../app/confirm-dialog";
import { preference, setPreference } from "../app/device-settings";
import { authErrorText } from "./auth-errors";
import { addPasskey, Biometric, biometric, listPasskeys, passkeyHere, passkeysAvailable, passkeySetupRequested, rememberPasskey, requestPasskeySetup, removePasskey, usesFace, type AuthCall, type Passkey } from "./passkeys";

export const BiometricIcon = usesFace ? FaceScan : Fingerprint;

export function usePasskeysAvailable(call: AuthCall, enabled = true) {
  const [ready, setReady] = useState(false);
  useEffect(() => { let active = true; if (enabled) void passkeysAvailable(call).then(value => { if (active) setReady(value); }); return () => { active = false; }; }, [call, enabled]);
  return ready;
}

/** Turns it on and says how it went. True when it is on afterwards. */
async function turnOn(call: AuthCall, token: string) {
  try {
    const result = await addPasskey(call, token);
    if (result === "cancelled") { notify(`${Biometric} not turned on`, { tone: "info", detail: "You can turn it on any time in Account." }); return false; }
    notify(result === "added" ? `${Biometric} is on` : `${Biometric} was already on`, { detail: "Next time, sign in without your password." });
    return true;
  } catch (error) { notifyError(`${Biometric} not turned on`, authErrorText(error)); return false; }
}

const day = (value: string) => new Date(value).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" });

/** The section inside Account settings. */
export function PasskeySection({ call, token, confirm }: { call: AuthCall; token: string; confirm: (target: ConfirmTarget) => void }) {
  const ready = usePasskeysAvailable(call);
  const [items, setItems] = useState<Passkey[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function load() {
    try {
      const list = await listPasskeys(call, token);
      // A passkey removed from another device no longer works here.
      if (passkeyHere() && !list.some(item => item.id === passkeyHere()) && (passkeyHere() !== "yes" || !list.length)) rememberPasskey("");
      setItems(list); setFailed(false);
    } catch { setFailed(true); }
  }
  useEffect(() => { if (ready) void load(); }, [ready]);
  if (!ready) return null;
  const here = passkeyHere();
  async function remove(item: Passkey) {
    setBusy(true);
    try { await removePasskey(call, token, item.id); notify("Passkey removed", { detail: "It can no longer open your account." }); await load(); }
    catch (error) { notifyError("Passkey not removed", authErrorText(error)); }
    finally { setBusy(false); }
  }
  return <section className="form-grid account-section passkeys" aria-labelledby="passkeys-title">
    <h3 id="passkeys-title">{Biometric} sign-in</h3>
    <p>{here ? "On for this device. Your password still works too." : "Sign in without typing your email or password."} Your face or fingerprint never leaves your device.</p>
    {!!items?.length && <ul>{items.map(item => <li key={item.id}>
      <BiometricIcon size={20}/>
      <div><strong>{item.friendly_name || "Passkey"}{item.id === here && " (this device)"}</strong><small>Added {day(item.created_at)}{item.last_used_at ? `, last used ${day(item.last_used_at)}` : ""}</small></div>
      <button type="button" className="outline-button" disabled={busy} aria-label={`Remove ${item.friendly_name || "passkey"} added ${day(item.created_at)}`} onClick={() => confirm({ title: "Remove this passkey?", detail: "It will stop opening your account. You can still sign in with your password.", confirmLabel: "Remove", tone: "danger", onConfirm: () => remove(item) })}>Remove</button>
    </li>)}</ul>}
    {failed && <p role="status">Could not load your saved passkeys. Check your connection and open Account again.</p>}
    {!here && <button type="button" className="outline-button submit-button" disabled={busy} onClick={async () => { setBusy(true); if (await turnOn(call, token)) await load(); setBusy(false); }}><BusyLabel busy={busy} text="Waiting for your device…"><span className="passkey-label"><BiometricIcon size={20}/> Turn on {biometric}</span></BusyLabel></button>}
  </section>;
}

/** Asked once per account on each device, after signing in with a password. */
export function PasskeyOffer({ call, token, owner, onClose }: { call: AuthCall; token: string; owner: string; onClose: () => void }) {
  const answered = `passkey-offer-${owner}`;
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    if (passkeyHere() || (preference(answered) && !passkeySetupRequested())) { onClose(); return; }
    void passkeysAvailable(call).then(ready => {
      if (!active) return;
      // Never cover something else that is already open, such as a group invite.
      if (ready && !document.querySelector('[role="dialog"],[role="alertdialog"]')) setOpen(true); else onClose();
    });
    return () => { active = false; };
  }, []);
  function finish() { requestPasskeySetup(false); try { setPreference(answered, "yes"); } catch { /* storage blocked: it may ask again */ } setOpen(false); onClose(); }
  return <Dialog open={open} onOpenChange={next => { if (!next && !busy) finish(); }}><DialogContent className="passkey-offer" showCloseButton={false}>
    <span className="passkey-badge"><BiometricIcon size={38}/></span>
    <DialogTitle>Skip the password next time?</DialogTitle>
    <DialogDescription>Use {biometric} to sign in to EvenFold on this device. Your face or fingerprint never leaves your device.</DialogDescription>
    <button type="button" className="primary-button" disabled={busy} onClick={async () => { setBusy(true); await turnOn(call, token); setBusy(false); finish(); }}><BusyLabel busy={busy} text="Waiting for your device…">Turn on {biometric}</BusyLabel></button>
    <button type="button" className="passkey-later" disabled={busy} onClick={finish}>Not now</button>
  </DialogContent></Dialog>;
}
