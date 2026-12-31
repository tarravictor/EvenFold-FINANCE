import { useState } from "react";
import { notify, notifyError } from "../app/toast";
import type { ConfirmTarget } from "../app/confirm-dialog";
import { GcashForm, saveGcash, spaced, useGcash } from "../app/gcash";

/** GCash number in Account settings: see, change or remove it. */
export function GcashSection({ confirm }: { confirm: (target: ConfirmTarget) => void }) {
  const { ready, number } = useGcash();
  const [editing, setEditing] = useState(false);
  if (!ready) return null;
  async function remove() {
    try { await saveGcash(null); notify("GCash number removed"); }
    catch (error) { notifyError("Number not removed", error instanceof Error ? error.message : "Try again."); }
  }
  return <section className="form-grid account-section gcash-section" aria-labelledby="gcash-title">
    <h3 id="gcash-title">GCash number</h3>
    {editing ? <><GcashForm action="Save number" onSaved={() => { setEditing(false); notify("GCash number saved"); }}/><button type="button" className="outline-button" onClick={() => setEditing(false)}>Cancel</button></>
    : <><p>{number ? <><b>{spaced(number)}</b><br/>Shown to people in your groups when they pay you online.</> : "Needed to create or join a group, so members can pay each other."}</p>
      <div className="photo-buttons"><button type="button" className="outline-button" onClick={() => setEditing(true)}>{number ? "Change number" : "Add number"}</button>{number && <button type="button" className="outline-button" onClick={() => confirm({ title: "Remove your GCash number?", detail: "People in your groups can no longer see where to pay you. You need to add it again before joining another group.", confirmLabel: "Remove number", tone: "danger", onConfirm: remove })}>Remove number</button>}</div></>}
  </section>;
}
