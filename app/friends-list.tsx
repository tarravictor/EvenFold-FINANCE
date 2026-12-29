"use client";

import { useCallback, useEffect, useState } from "react";
import { notifyError } from "./toast";
import QRCode from "qrcode";
import { Check, Copy, Lock, QrCode, RefreshCw, Share2, Trash2, UserPlus, XIcon } from "@/components/icons";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  dateTime, cleanFriendCode, friendLink, healthFromBudget, healthLabel, listConnections, myFriendCode, pushHealth, removeConnection, requestConnection,
  respondConnection, rotateFriendCode, setConnectionShare, showFriendCode, type Connection, type ShareLevel,
} from "./circles-client";

type Confirm = (target: { title: string; detail: string; confirmLabel: string; tone?: "danger" | "default"; onConfirm: () => unknown | Promise<unknown> }) => void;
type Mine = { budgetPct: number | null; goal: { name: string; pct: number } | null };
const shareText: Record<ShareLevel, string> = { none: "Nothing", status: "Budget status", status_goals: "Status and goal" };

export function FriendsList({ userId, displayName, friendInvite, mine, active, onConfirm, onNotice, onRequests }: { userId?: string; displayName: string; friendInvite: string; mine: Mine; active: boolean; onConfirm: Confirm; onNotice: (message: string) => void; onRequests: (count: number) => void }) {
  const [connections, setConnections] = useState<Connection[]>([]);
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [entry, setEntry] = useState(friendInvite ? showFriendCode(friendInvite) : "");
  const [qr, setQr] = useState("");
  useEffect(() => { if (friendInvite) setEntry(showFriendCode(friendInvite)); }, [friendInvite]);

  const refresh = useCallback(async () => {
    try {
      const list = await listConnections();
      setConnections(list); setError("");
      onRequests(list.filter(c => c.state === "pending_incoming").length);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not load your friends."); }
    finally { setLoading(false); }
  }, [onRequests]);
  useEffect(() => {
    if (!active) return;
    void refresh();
    const timer = setInterval(() => { if (document.visibilityState === "visible") void refresh(); }, 30000);
    return () => clearInterval(timer);
  }, [active, refresh]);
  useEffect(() => {
    if (!active || !displayName.trim()) return;
    myFriendCode(displayName).then(setCode).catch(() => {});
  }, [active, displayName]);

  // Only store a status snapshot while you share with at least one friend. Connections see it filtered by the level you set.
  const sharing = connections.some(c => c.state === "connected" && c.my_share !== "none");
  const health = healthFromBudget(mine.budgetPct);
  const snapshot = JSON.stringify([sharing, health, mine.goal]);
  useEffect(() => {
    if (!userId || !active) return;
    const timer = setTimeout(() => { void pushHealth(userId, sharing ? health : null, sharing ? mine.goal : null).catch(() => {}); }, 800);
    return () => clearTimeout(timer);
  }, [snapshot, userId, active]);

  async function run(task: () => Promise<unknown>, done: string) {
    setBusy(true); setError("");
    try { await task(); await refresh(); onNotice(done); return true; }
    catch (cause) { const message = cause instanceof Error ? cause.message : "Something went wrong."; setError(message); notifyError("That did not work", message); return false; }
    finally { setBusy(false); }
  }
  async function add(event: React.FormEvent) {
    event.preventDefault();
    const clean = cleanFriendCode(entry);
    if (!clean) { setError("Friend codes look like EVFN-ABCD-EFGH."); return; }
    let result = "";
    if (await run(async () => { result = await requestConnection(clean, displayName); }, "Request sent")) {
      if (result === "connected") onNotice("You are now friends");
      setEntry("");
      if (/^#friend=/.test(window.location.hash)) history.replaceState(null, "", window.location.pathname + window.location.search);
    }
  }
  async function shareLink() {
    if (!code) return;
    const url = friendLink(code);
    try {
      if (navigator.share) await navigator.share({ title: "Add me on EvenFold", text: `Add me as a friend on EvenFold. My code: ${showFriendCode(code)}`, url });
      else { await navigator.clipboard.writeText(url); onNotice("Friend link copied"); }
    } catch (cause) { if ((cause as Error).name !== "AbortError") setError("Could not share. Copy the code instead."); }
  }
  async function showQr() {
    if (!code) return;
    try { setQr(await QRCode.toString(friendLink(code), { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#0e0f13", light: "#ffffff" } })); }
    catch { setError("Could not make a QR code. Share the link instead."); }
  }

  const incoming = connections.filter(c => c.state === "pending_incoming");
  const outgoing = connections.filter(c => c.state === "pending_outgoing");
  const friends = connections.filter(c => c.state === "connected");

  return <div className="fg-friends">
    {error && <div className="error-banner" role="alert">{error}</div>}
    <div className="fg-columns">
      <section className="dash-card" aria-labelledby="fg-mycode">
        <h3 id="fg-mycode">Your friend code</h3>
        <p className="fg-note">Share it so people can add you. Nobody can find you by name or email.</p>
        <div className="circle-code"><code>{code ? showFriendCode(code) : displayName.trim() ? "…" : "Add your name first"}</code>
          <button type="button" className="icon-control" aria-label="Copy friend code" disabled={!code} onClick={async () => { try { await navigator.clipboard.writeText(showFriendCode(code)); onNotice("Code copied"); } catch { setError("Could not copy. Select the code and copy it by hand."); } }}><Copy size={16}/></button>
          <button type="button" className="icon-control" aria-label="Get a new friend code" disabled={!code} onClick={() => onConfirm({ title: "Get a new friend code?", detail: "Your old code and link stop working. Friends you already have stay.", confirmLabel: "New code", onConfirm: () => run(async () => setCode(await rotateFriendCode()), "New friend code ready") })}><RefreshCw size={16}/></button>
        </div>
        <div className="fg-inline">
          <button type="button" className="outline-button" disabled={!code} onClick={() => void shareLink()}><Share2 size={16}/> Share link</button>
          <button type="button" className="outline-button" disabled={!code} onClick={() => void showQr()}><QrCode size={16}/> Show QR</button>
        </div>
      </section>
      <form className="dash-card form-grid" onSubmit={add} aria-labelledby="fg-add">
        <h3 id="fg-add">Add a friend</h3>
        <label>Their friend code<input required maxLength={16} autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder="EVFN-ABCD-EFGH" value={entry} onChange={e => setEntry(e.target.value.toUpperCase())}/></label>
        <button className="primary-button" disabled={busy || !displayName.trim()}><UserPlus size={17}/> Send request</button>
        <p className="fg-note">They see your name and can accept or decline.</p>
      </form>
    </div>

    {incoming.length > 0 && <section className="dash-card" aria-labelledby="fg-requests">
      <h3 id="fg-requests">Requests <span className="fg-count">{incoming.length}</span></h3>
      <ul className="fg-list">{incoming.map(c => <li key={c.id} className="fg-row">
        <span className="circle-avatar" aria-hidden="true">{c.friend_name.slice(0, 1).toUpperCase()}</span>
        <span className="fg-grow"><strong>{c.friend_name}</strong><small>Wants to connect · {dateTime(c.created_at)}</small></span>
        <button type="button" className="primary-button fg-small" disabled={busy} onClick={() => void run(() => respondConnection(c.id, true), `You and ${c.friend_name} are now friends`)}><Check size={16}/> Accept</button>
        <button type="button" className="outline-button fg-small" disabled={busy} onClick={() => void run(() => respondConnection(c.id, false), "Request declined")}><XIcon size={16}/> Decline</button>
      </li>)}</ul>
    </section>}

    <section className="dash-card" aria-labelledby="fg-friendlist">
      <h3 id="fg-friendlist">Friends</h3>
      <p className="fg-note"><Lock size={14}/> Everyone starts at “Nothing”. You choose, per friend, whether they see your budget status (on track, watching, over budget) and your first goal’s progress. Never amounts.</p>
      {loading ? <p className="circle-quiet" role="status">Loading…</p> : friends.length === 0 ? <p className="circle-quiet">No friends yet. Share your code to get started.</p> : <ul className="fg-list">{friends.map(c => <li key={c.id} className="fg-row fg-friend">
        <span className="circle-avatar" aria-hidden="true">{c.friend_name.slice(0, 1).toUpperCase()}</span>
        <span className="fg-grow"><strong>{c.friend_name}</strong>
          <small>{c.their_health ? <><span className={`fg-health fg-${c.their_health}`}>{healthLabel[c.their_health]}</span>{c.their_goal ? ` · ${c.their_goal.name} ${c.their_goal.pct}%` : ""}{c.their_updated_at ? ` · ${dateTime(c.their_updated_at)}` : ""}</> : "Not sharing with you"}</small></span>
        <label className="fg-share">You share<select value={c.my_share} disabled={busy} onChange={e => void run(() => setConnectionShare(c.id, e.target.value as ShareLevel), "Sharing updated")}>{(Object.keys(shareText) as ShareLevel[]).map(level => <option key={level} value={level} disabled={level === "status_goals" && !mine.goal}>{shareText[level]}</option>)}</select></label>
        <button type="button" className="icon-control" aria-label={`Remove ${c.friend_name}`} onClick={() => onConfirm({ title: `Remove ${c.friend_name}?`, detail: "You stop seeing each other's status. Shared groups are not affected.", confirmLabel: "Remove", tone: "danger", onConfirm: () => run(() => removeConnection(c.id), "Friend removed") })}><Trash2 size={16}/></button>
      </li>)}</ul>}
    </section>

    {outgoing.length > 0 && <section className="dash-card" aria-labelledby="fg-sent">
      <h3 id="fg-sent">Sent requests</h3>
      <ul className="fg-list">{outgoing.map(c => <li key={c.id} className="fg-row"><span className="fg-grow"><strong>{c.friend_name}</strong><small>Waiting · sent {dateTime(c.created_at)}</small></span><button type="button" className="outline-button fg-small" disabled={busy} onClick={() => void run(() => removeConnection(c.id), "Request cancelled")}>Cancel</button></li>)}</ul>
    </section>}

    {qr && <Dialog open onOpenChange={open => { if (!open) setQr(""); }}><DialogContent className="fg-qr-dialog"><DialogHeader><DialogTitle>Scan to add me</DialogTitle><DialogDescription>Opens EvenFold with your code filled in. {showFriendCode(code)}</DialogDescription></DialogHeader>
      <img className="fg-qr" src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(qr)}`} alt={`QR code for ${friendLink(code)}`} width={220} height={220}/>
    </DialogContent></Dialog>}
  </div>;
}
