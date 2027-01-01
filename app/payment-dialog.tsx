"use client";

import { BusyLabel, LoadingNote, Spinner } from "./progress";
import { useEffect, useRef, useState } from "react";
import { CreditCard, FileImage, HandCoins } from "@/components/icons";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { loadProof, type GroupSettlement, type Member, type PaymentMethod } from "./circles-client";
import { prepareProof } from "./payment-proof";
import { PayWithGcash, useGcash } from "./gcash";

export type Payment = { from: string; to: string; amount: string };

export function PaymentDialog({ open, circle, start, members, userId, busy, name, onClose, onSave }: { open: boolean; circle: string; start: Payment; members: Member[]; userId?: string; busy: boolean; name: (id: string) => string; onClose: () => void; onSave: (payment: Payment, method: PaymentMethod, proof: string | null) => void }) {
  const [pay, setPay] = useState(start);
  const [method, setMethod] = useState<PaymentMethod | "">("");
  const [proof, setProof] = useState("");
  const [reading, setReading] = useState(false);
  const [problem, setProblem] = useState("");
  const latest = useRef(0);
  const gcash = useGcash().ready;
  const allowed = !!userId && [pay.from, pay.to].includes(userId);
  const needsProof = method === "online" && !proof;

  async function choose(file?: File) {
    if (!file) return;
    const turn = ++latest.current;
    setReading(true); setProblem("");
    try { const image = await prepareProof(file); if (turn === latest.current) setProof(image); }
    catch (cause) { if (turn === latest.current) { setProof(""); setProblem(cause instanceof Error ? cause.message : "That screenshot could not be read."); } }
    finally { if (turn === latest.current) setReading(false); }
  }

  return <Dialog open={open} onOpenChange={open => { if (!open) onClose(); }}><DialogContent><DialogHeader><DialogTitle>Record a payment</DialogTitle><DialogDescription>Only the person who paid or the person paid can record it.</DialogDescription></DialogHeader>
    <form className="form-grid" onSubmit={event => { event.preventDefault(); if (method && allowed && !needsProof && !reading) onSave(pay, method, method === "online" ? proof : null); }}>
      <label>Who paid<select required value={pay.from} onChange={e => setPay({ ...pay, from: e.target.value, to: e.target.value === pay.to ? "" : pay.to })}><option value="">Choose</option>{members.map(m => <option key={m.user_id} value={m.user_id}>{name(m.user_id)}</option>)}</select></label>
      <label>Paid to<select required value={pay.to} onChange={e => setPay({ ...pay, to: e.target.value })}><option value="">Choose</option>{members.filter(m => m.user_id !== pay.from).map(m => <option key={m.user_id} value={m.user_id}>{name(m.user_id)}</option>)}</select></label>
      <label>Amount (₱)<input required type="number" min="0.01" max="1000000" step="0.01" value={pay.amount} onChange={e => setPay({ ...pay, amount: e.target.value })}/></label>
      <fieldset className="pay-method"><legend>How was it paid?</legend>
        <label className={method === "cash" ? "active" : ""}><input type="radio" name="pay-method" required value="cash" checked={method === "cash"} onChange={() => setMethod("cash")}/><HandCoins size={20}/><span>Cash</span></label>
        <label className={method === "online" ? "active" : ""}><input type="radio" name="pay-method" value="online" checked={method === "online"} onChange={() => setMethod("online")}/><CreditCard size={20}/><span>Online</span></label>
      </fieldset>
      {method === "online" && gcash && pay.from === userId && pay.to && <PayWithGcash circle={circle} to={pay.to} name={name(pay.to)} amount={pay.amount}/>}
      {method === "online" && <div className="pay-proof">
        <label className={proof ? "pay-drop has-image" : "pay-drop"}>
          <input type="file" accept="image/*" aria-label="Proof of payment screenshot" aria-describedby="pay-proof-note" onChange={e => { void choose(e.target.files?.[0]); e.target.value = ""; }}/>
          {proof ? <img src={proof} alt="Your proof of payment" width={64} height={84} decoding="async"/> : <FileImage size={24}/>}
          <span><strong>{reading ? <><Spinner/> Preparing screenshot…</> : proof ? "Change screenshot" : "Add proof of payment"}</strong>{!proof && !reading && <small>Choose the screenshot of your transfer</small>}</span>
        </label>
        {problem && <p className="form-error" role="alert">{problem}</p>}
        <p id="pay-proof-note" className="fg-note">Only the person who paid and the person paid can open it. Cover any account details you do not want them to see.</p>
      </div>}
      {pay.from && pay.to && userId && !allowed && <p className="form-error">You can only record a payment you made or received.</p>}
      <button className="primary-button" disabled={busy || reading || !allowed || needsProof}><BusyLabel busy={busy} text="Saving…">Record payment</BusyLabel></button>
    </form></DialogContent></Dialog>;
}

export function ProofDialog({ payment, title, onClose }: { payment: GroupSettlement; title: string; onClose: () => void }) {
  const [image, setImage] = useState("");
  const [problem, setProblem] = useState("");
  useEffect(() => {
    let open = true;
    loadProof(payment.id).then(data => { if (open) { if (data) setImage(`data:image/jpeg;base64,${data}`); else setProblem("This screenshot is no longer available."); } })
      .catch(cause => { if (open) setProblem(cause instanceof Error ? cause.message : "Could not load the screenshot."); });
    return () => { open = false; };
  }, [payment.id]);
  return <Dialog open onOpenChange={open => { if (!open) onClose(); }}><DialogContent><DialogHeader><DialogTitle>Proof of payment</DialogTitle><DialogDescription>{title}</DialogDescription></DialogHeader>
    {problem ? <p className="form-error" role="alert">{problem}</p> : <div className="pay-proof-frame">{image ? <img className="pay-proof-full" src={image} alt={`Screenshot: ${title}`} decoding="async"/> : <LoadingNote text="Loading screenshot…"/>}</div>}
  </DialogContent></Dialog>;
}
