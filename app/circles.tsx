"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { notifyError, startWork } from "./toast";
import { BusyLabel, SkeletonRows } from "./progress";
import { ChevronRight, Lock, Plus, Users } from "@/components/icons";
import { Avatar, CodeField, memberPeople } from "./group-fun";
import { refreshGroupPhotos, usePhotos } from "./profile-photos";
import { GcashDialog, refreshGcash, useGcash } from "./gcash";
import { GroupDetail, GroupIcon } from "./group-detail";
import { FriendsList } from "./friends-list";
import { codePattern, friendsEnabled, healthFromBudget, createCircle, joinCircle, keepCircles, listCircles, peekCircles, pushStatus, readSharing, writeSharing, type Circle, type Sharing, type Status } from "./circles-client";

type Confirm = (target: { title: string; detail: string; confirmLabel: string; tone?: "danger" | "default"; onConfirm: () => unknown | Promise<unknown> }) => void;
type Props = {
  userId?: string;
  displayName: string;
  inviteCode: string;
  friendInvite?: string;
  mine: { budgetPct: number | null; goal: { name: string; pct: number } | null; daysLogged: number };
  active: boolean;
  onConfirm: Confirm;
  onNotice: (message: string) => void;
};

// Groups is on. It needs the friend_circles and friends_groups migrations (see supabase/FRIENDS_SETUP.md).
// Set back to true to hide it behind the coming-soon card.
export const friendsComingSoon = false;

export function CirclesComingSoon() {
  return <div className="empty-state circles-soon"><span className="empty-icon"><Users size={23}/></span><strong>Groups is coming soon</strong><p>Split shared costs with your barkada, see who owes whom, save up together, and cheer each other on. Nothing about your money is shared unless you switch it on.</p></div>;
}

export function Circles({ userId, displayName, inviteCode, friendInvite = "", mine, active, onConfirm, onNotice }: Props) {
  const photos = usePhotos(), gcash = useGcash();
  const [asking, setAsking] = useState<null | "create" | "join" | "add">(null);
  const [tab, setTab] = useState<"groups" | "friends">(friendsEnabled && friendInvite ? "friends" : "groups");
  const [circles, setCircles] = useState<Circle[]>(() => peekCircles() ?? []);
  const latest = useRef(circles); latest.current = circles;
  const [openId, setOpenId] = useState<string | null>(null);
  const [loading, setLoading] = useState(() => !peekCircles());
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"" | "create" | "join">("");
  const [sharing, setSharing] = useState<Sharing>(readSharing);
  const [name, setName] = useState("");
  const [code, setCode] = useState(inviteCode);
  const [nickname, setNickname] = useState(displayName);
  const [requests, setRequests] = useState(0);
  useEffect(() => { if (inviteCode) { setCode(inviteCode); setTab("groups"); } }, [inviteCode]);
  useEffect(() => { if (friendsEnabled && friendInvite) setTab("friends"); }, [friendInvite]);
  useEffect(() => { if (!nickname && displayName) setNickname(displayName); }, [displayName]);

  const refresh = useCallback(async () => {
    try {
      const list = await listCircles(); setCircles(list); setError("");
      void refreshGroupPhotos([...new Set(list.flatMap(c => c.circle_members.map(m => m.user_id)))].sort().join());
    }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not load your groups."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => {
    if (!active) return;
    void refresh();
    if (userId) void refreshGcash(userId);
    const timer = setInterval(() => { if (document.visibilityState === "visible") void refresh(); }, 30000);
    const onFocus = () => void refresh();
    window.addEventListener("focus", onFocus);
    return () => { clearInterval(timer); window.removeEventListener("focus", onFocus); };
  }, [active, refresh, userId]);

  const statusFor = (sharing: Sharing): Status => {
    if (sharing.paused) return {};
    return {
      ...(sharing.budget && mine.budgetPct !== null ? { health: healthFromBudget(mine.budgetPct) ?? undefined } : {}),
      ...(sharing.goal && mine.goal ? { goal: mine.goal } : {}),
      ...(sharing.days ? { daysLogged: mine.daysLogged } : {}),
    };
  };
  const status = statusFor(sharing), statusKey = JSON.stringify(status);
  // One save at a time, so an older choice can never land after a newer one.
  const sending = useRef<Promise<unknown>>(Promise.resolve());
  const send = (next: Status) => {
    const job = sending.current.then(async () => { if (userId) { const list = await pushStatus(latest.current, userId, next); if (list !== latest.current) { latest.current = list; keepCircles(list); setCircles(list); } } });
    sending.current = job.catch(() => {});
    return job;
  };
  const circleKey = circles.map(c => c.id).join(",");
  useEffect(() => {
    if (!userId || !circles.length) return;
    const timer = setTimeout(() => { send(status).catch(() => {}); }, 800);
    return () => clearTimeout(timer);
  }, [statusKey, circleKey, userId]);

  // The switch moves at once. If the server cannot be told, it moves back: it must never look off while groups still see it.
  const accepted = useRef(sharing), wanted = useRef(sharing);
  async function toggle(key: keyof Sharing) {
    const next = { ...sharing, [key]: !sharing[key] };
    const show = (value: Sharing) => { wanted.current = value; setSharing(value); writeSharing(value); };
    show(next);
    try { await send(statusFor(next)); accepted.current = next; }
    catch (cause) {
      if (wanted.current !== next) return; // A later tap carries this choice too.
      show(accepted.current);
      notifyError("Sharing not changed", `${cause instanceof Error ? cause.message : "Could not reach the server."} Your groups see the same as before.`);
    }
  }
  async function run(kind: "create" | "join", task: () => Promise<unknown>, done: string) {
    setBusy(kind); setError("");
    const finish = startWork(kind === "create" ? "Creating your group…" : "Joining the group…");
    try { await task(); await refresh(); onNotice(done); return true; }
    catch (cause) { const message = cause instanceof Error ? cause.message : "Something went wrong."; setError(message); notifyError("That did not work", message); return false; }
    finally { finish(); setBusy(""); }
  }
  // Everyone in a group needs a GCash number, so members can pay each other. Asked once, before the first group.
  const needsNumber = gcash.ready && !gcash.number;
  async function create() {
    let id = "";
    if (await run("create", async () => { id = await createCircle(name, nickname); }, "Group created")) { setName(""); setOpenId(id); }
  }
  const clean = code.trim().toUpperCase();
  function start(event: React.FormEvent, kind: "create" | "join") {
    event.preventDefault();
    if (kind === "join" && !codePattern.test(clean)) { setError("Group invite codes are 8 letters and numbers."); return; }
    if (needsNumber) setAsking(kind); else void (kind === "create" ? create() : join());
  }
  async function join() {
    let id = "";
    if (await run("join", async () => { id = await joinCircle(clean, nickname); }, "You joined the group")) { setCode(""); setOpenId(id); history.replaceState(null, "", window.location.pathname + window.location.search); }
  }

  const open = circles.find(c => c.id === openId);
  const onRequests = useCallback((count: number) => setRequests(count), []);

  return <div className="circles fg">
    {friendsEnabled && <div className="fg-tabs" role="tablist" aria-label="Friends and groups">
      <button type="button" role="tab" aria-selected={tab === "groups"} className={tab === "groups" ? "active" : ""} onClick={() => setTab("groups")}>Groups</button>
      <button type="button" role="tab" aria-selected={tab === "friends"} className={tab === "friends" ? "active" : ""} onClick={() => setTab("friends")}>Friends{requests > 0 && <span className="fg-count" aria-label={`${requests} requests`}>{requests}</span>}</button>
    </div>}
    {!(open && tab === "groups") && <label className="circle-nick">Your name in groups<input maxLength={40} value={nickname} onChange={event => setNickname(event.target.value)} autoComplete="nickname"/></label>}

    {asking && <GcashDialog action={asking === "create" ? "Save and create group" : asking === "join" ? "Save and join group" : "Save number"} note={asking === "add" ? "So people in your groups know where to pay you." : "Required for groups, so members can pay each other."} onClose={() => setAsking(null)} onSaved={async () => { const kind = asking; setAsking(null); if (kind === "create") await create(); else if (kind === "join") await join(); else onNotice("GCash number saved"); }}/>}
    {needsNumber && circles.length > 0 && <div className="dash-card gcash-ask"><span><strong>Add your GCash number</strong><small>People in your groups need it to pay you.</small></span><button type="button" className="primary-button" onClick={() => setAsking("add")}>Add number</button></div>}
    {friendsEnabled && tab === "friends" ? <FriendsList userId={userId} displayName={nickname} friendInvite={friendInvite} mine={mine} active={active && tab === "friends"} onConfirm={onConfirm} onNotice={onNotice} onRequests={onRequests}/>
    : open ? <GroupDetail key={open.id} circle={open} userId={userId} onBack={() => setOpenId(null)} onChanged={refresh} onConfirm={onConfirm} onNotice={onNotice}/>
    : <>
      {error && <div className="error-banner" role="alert">{error}</div>}
      {loading ? <div className="dash-card"><SkeletonRows rows={3} label="Loading your groups"/></div> : circles.length === 0 ? <div className="empty-state"><span className="empty-icon"><Users size={23}/></span><strong>No groups yet</strong><p>Create one for your housemates, a trip or your barkada, or join with a code someone sent you.</p></div>
      : <ul className="fg-groups">{circles.map(circle => <li key={circle.id}>
        <button type="button" className="dash-card fg-group" onClick={() => setOpenId(circle.id)}>
          <GroupIcon icon={circle.icon ?? "users"}/>
          <span className="fg-grow"><strong>{circle.name}</strong><small>{circle.circle_members.length} {circle.circle_members.length === 1 ? "person" : "people"}{circle.circle_members.find(m => m.user_id === userId)?.role === "owner" ? " · Owner" : ""}</small></span>
          <span className="fg-stack" aria-hidden="true">{circle.circle_members.slice(0, 5).map(m => <Avatar key={m.user_id} person={memberPeople([m], photos)[m.user_id]} size={36}/>)}{circle.circle_members.length > 5 && <b>+{circle.circle_members.length - 5}</b>}</span>
          <ChevronRight size={18}/>
        </button>
      </li>)}</ul>}

      <div className="circle-forms">
        <form className="dash-card form-grid" onSubmit={event => start(event, "create")}>
          <h2>Create a group</h2>
          <label>Group name<input required maxLength={40} placeholder="e.g. Barkada" value={name} onChange={event => setName(event.target.value)}/></label>
          <div className="fg-chips" role="group" aria-label="Name ideas">{["Barkada", "Housemates", "Road trip", "Family"].map(idea => <button type="button" key={idea} aria-pressed={name === idea} onClick={() => setName(idea)}>{idea}</button>)}</div>
          <button className="primary-button" disabled={!!busy || !nickname.trim()}><BusyLabel busy={busy === "create"} text="Creating…"><Plus size={17}/> Create group</BusyLabel></button>
        </form>
        <form className="dash-card form-grid" onSubmit={event => start(event, "join")}>
          <h2>Join with a code</h2>
          <label>Group invite code<CodeField value={code} onChange={setCode}/></label>
          <p className="fg-note">8 letters and numbers, from whoever made the group.</p>
          <button className="primary-button" disabled={!!busy || !nickname.trim()}><BusyLabel busy={busy === "join"} text="Joining…"><Users size={17}/> Join group</BusyLabel></button>
        </form>
      </div>

      <section className="dash-card circle-privacy" aria-labelledby="circle-privacy-title">
        <h2 id="circle-privacy-title"><Lock size={18}/> What your groups see</h2>
        <p>Group expenses and balances are visible to that group. Your personal finances are not, unless you switch an item on below. Then members see it as a status or percentage, never amounts or purchases.</p>
        <div className="circle-toggles">
          <label><input type="checkbox" role="switch" checked={sharing.budget} disabled={sharing.paused} onChange={() => void toggle("budget")}/> Budget status (on track, watching, over)</label>
          <label><input type="checkbox" role="switch" checked={sharing.days} disabled={sharing.paused} onChange={() => void toggle("days")}/> Days logged this week</label>
          <label><input type="checkbox" role="switch" checked={sharing.goal} disabled={sharing.paused || !mine.goal} onChange={() => void toggle("goal")}/> {mine.goal ? `Progress on “${mine.goal.name}”` : "Goal progress (add a goal first)"}</label>
          <label><input type="checkbox" role="switch" checked={sharing.paused} onChange={() => void toggle("paused")}/> Pause sharing everywhere</label>
        </div>
        {circles.length > 0 && <p className="fg-note">{circles.length === 1 ? "Applies to your group." : `Applies to all ${circles.length} of your groups.`}</p>}
      </section>
    </>}
  </div>;
}
