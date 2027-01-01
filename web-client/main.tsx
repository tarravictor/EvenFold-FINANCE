import React, { useCallback, useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import Home from "../app/page";
import { AuthScreen, type EmailLink } from "./auth-screen";
import { AuthError, AuthRejected, hasCode } from "./auth-errors";
import { ToastHost, notify, notifyError, startWork } from "../app/toast";
import { financeSaved, financeSaving, forgetFinance } from "../app/finance-client";
import { forgetGroups } from "../app/circles-client";
import { ConfirmDialog, type ConfirmTarget } from "../app/confirm-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import "../app/globals.css";
import "../app/experience.css";
import "../app/wallet.css";
import "../app/dashboard.css";
import "../app/screens.css";
import "../app/typography.css";
import "../app/layout.css";
import "../app/polish.css";
import "../app/circles.css";
import "../app/friends.css";
import "../app/v2.css";
import "../app/auth.css";
import "../app/glass-nav.css";
import "../app/loader.css";
import "../app/receipt-scan.css";
import "../app/feedback-ui.css";
import "../app/legal.css";
import "../app/refine.css";
import "../app/progress.css";
import "../app/groups.css";
import "../app/to-collect.css";
import { offlineStore } from "../app/offline-store";
import { preference } from "../app/device-settings";
import { Loader } from "../app/loader";
import { BusyLabel } from "../app/progress";
import { passkeyHere, rememberPasskey, signInWithPasskey } from "./passkeys";
import { PasskeyOffer, PasskeySection } from "./passkey-panel";
import { PhotoSection } from "./profile-photo";
import { GcashSection } from "./gcash-section";
import { forgetGcash, refreshGcash } from "../app/gcash";
import { forgetPhotos, refreshPhotos } from "../app/profile-photos";
import { rememberInvite } from "../app/pending-invite";

document.documentElement.dataset.theme = preference("theme", "light") === "dark" ? "dark" : "light";
if (document.documentElement.dataset.theme === "dark") document.querySelector('meta[name="theme-color"]')?.setAttribute("content", "#0e0f13");
window.addEventListener("beforeinstallprompt", event => { event.preventDefault(); (window as Window & { evenfoldInstall?: Event }).evenfoldInstall = event; });
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => { void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {}); });
}

document.body.classList.add("pages-mode");

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;
const privacyContact = import.meta.env.VITE_PRIVACY_CONTACT as string | undefined;
const hasPrivacyContact = Boolean(privacyContact && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(privacyContact));
const authRedirectUrl = typeof window !== "undefined" ? new URL(import.meta.env.BASE_URL || "/", window.location.origin).toString() : "";
if (url && key) window.EVENFOLD_CONFIG = { url: url.replace(/\/$/, ""), key };
if (hasPrivacyContact) window.EVENFOLD_PRIVACY_CONTACT = privacyContact;

type SessionUser = { id?: string; email?: string; identities?: unknown[]; user_metadata?: { full_name?: string; name?: string } };
type Session = { access_token: string; refresh_token: string; expires_at?: number; expires_in?: number; user?: SessionUser };
const storageKey = "evenfold-session-v1";

function read(): Session | null {
  try { return JSON.parse(localStorage.getItem(storageKey) || "null"); } catch { return null; }
}

function expiry(session: Session) {
  return session.expires_at || Math.floor(Date.now() / 1000) + (session.expires_in || 3600);
}

function displayName(user?: SessionUser) {
  const metadataName = user?.user_metadata?.full_name || user?.user_metadata?.name;
  if (metadataName?.trim()) return metadataName.trim();
  return user?.email?.split("@")[0] || "there";
}

const retryDelay = 15000;

async function authRequest<T>(path: string, { method = "GET", body, token }: { method?: string; body?: unknown; token?: string } = {}): Promise<T> {
  if (!url || !key) throw new Error("Supabase connection is not configured yet.");
  const response = await fetch(`${url.replace(/\/$/, "")}/auth/v1/${path}`, {
    method,
    headers: { apikey: key, "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const result = await response.json().catch(() => ({})) as T & { msg?: string; error_code?: string; error_description?: string; message?: string };
  if (!response.ok) {
    const text = result.msg || result.error_description || result.message || "Authentication failed.";
    throw new ([400, 401, 403, 404].includes(response.status) ? AuthRejected : AuthError)(text, result.error_code);
  }
  return result;
}
const auth = (path: string, body: unknown, token?: string) => authRequest<Session>(path, { method: "POST", body, token });

async function updateAccount(token: string, body: Record<string, unknown>) {
  if (!url || !key) throw new Error("Supabase connection is not configured yet.");
  const response = await fetch(`${url.replace(/\/$/, "")}/auth/v1/user`, {
    method: "PUT",
    headers: { apikey: key, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const result = await response.json() as SessionUser & { user?: SessionUser; msg?: string; error_description?: string; message?: string };
  if (!response.ok) throw new Error(result.msg || result.error_description || result.message || "Account update failed.");
  return result.user || (result.id ? result : undefined);
}

async function deleteAccount(token: string) {
  if (!url || !key) throw new Error("Supabase connection is not configured yet.");
  const response = await fetch(`${url.replace(/\/$/, "")}/functions/v1/delete-account`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ confirm: "DELETE" }),
  });
  if (!response.ok) {
    const result = await response.json().catch(() => ({})) as { error?: string; message?: string };
    throw new Error(result.error || result.message || "Could not delete your account.");
  }
}

function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [checking, setChecking] = useState(true);
  // True right after signing in, so the loader greets the person while their records arrive.
  const [justSignedIn, setJustSignedIn] = useState(false);
  // Offer Face ID or fingerprint after a password sign-in, once the app is on screen.
  const [offerPasskey, setOfferPasskey] = useState(false);
  const [homeReady, setHomeReady] = useState(false);
  const [message, setMessage] = useState("");
  const [emailLink, setEmailLink] = useState<EmailLink | null>(null);
  const [refreshTry, setRefreshTry] = useState(0);
  const [accountOpen, setAccountOpen] = useState(false);
  const [profileName, setProfileName] = useState("");
  const [profileEmail, setProfileEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [accountMessage, setAccountMessage] = useState("");
  const [accountBusy, setAccountBusy] = useState<"profile" | "password" | "delete" | null>(null);
  const [accountConfirm, setAccountConfirm] = useState<ConfirmTarget | null>(null);
  const name = useMemo(() => displayName(session?.user), [session]);

  const onHomeReady = useCallback(() => setHomeReady(true), []);

  function save(value: Session | null) {
    const previousOwner = window.EVENFOLD_USER;
    if (!value && previousOwner) void offlineStore(previousOwner, undefined, true).catch(() => {});
    if (previousOwner && previousOwner !== value?.user?.id) { forgetPhotos(); forgetGcash(); forgetFinance(); forgetGroups(); }
    setSession(value);
    window.EVENFOLD_TOKEN = value?.access_token;
    window.EVENFOLD_USER = value?.user?.id;
    if (value) localStorage.setItem(storageKey, JSON.stringify(value));
    else localStorage.removeItem(storageKey);
  }

  const owner = session?.user?.id;
  // Your own photo, for the header and Account settings. Groups loads everyone else's when you open it.
  useEffect(() => { if (owner && (homeReady || accountOpen)) { void refreshPhotos(owner); void refreshGcash(owner); } }, [owner, homeReady, accountOpen]);

  useEffect(() => {
    if (!accountOpen) return;
    const currentName = displayName(session?.user);
    setProfileName(currentName === "there" ? "" : currentName);
    setProfileEmail(session?.user?.email || "");
    setNewPassword("");
    setDeleteConfirm("");
    setAccountMessage("");
  }, [accountOpen, session]);

  useEffect(() => {
    let active = true;
    async function restore() {
      rememberInvite();
      const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      // The welcome email links here. Nothing is confirmed until the person presses the button, because mail
      // scanners open links by themselves and would use up the one-time token.
      const tokenHash = hash.get("token_hash");
      if (tokenHash) { setEmailLink({ state: "confirm", tokenHash }); setChecking(false); return; }
      const hashError = hash.get("error_description") || hash.get("error");
      const hashSession = hash.get("access_token") && hash.get("refresh_token") ? {
        access_token: hash.get("access_token") || "",
        refresh_token: hash.get("refresh_token") || "",
        expires_at: Number(hash.get("expires_at")) || Math.floor(Date.now() / 1000) + Number(hash.get("expires_in") || 3600),
        expires_in: Number(hash.get("expires_in")) || undefined,
      } : null;
      // Clear only sign-in hashes. Invite links (#join=, #friend=) must survive until the app reads them.
      if (hashSession || hashError || hash.has("access_token")) window.history.replaceState({}, document.title, window.location.pathname + window.location.search);
      if (hashError) {
        if (hash.get("error_code") === "otp_expired") setEmailLink({ state: "expired" }); else setMessage(hashError);
        setChecking(false); return;
      }
      if (hashSession) {
        try {
          const response = await fetch(`${url}/auth/v1/user`, { headers: { apikey: key || "", Authorization: `Bearer ${hashSession.access_token}` } });
          if (!response.ok) throw new Error("Verification session expired. Please sign in again.");
          const user = await response.json() as SessionUser;
          if (active) { save({ ...hashSession, user }); if (hash.get("type") === "recovery") setAccountOpen(true); }
        } catch (error) { setMessage(error instanceof Error ? error.message : "Please sign in again."); }
        setChecking(false); return;
      }
      const old = read();
      if (!old) { setChecking(false); return; }
      if (!navigator.onLine) { save(old); setChecking(false); return; }
      try {
        const next = old.expires_at && Date.now() / 1000 < old.expires_at - 60 ? old : await auth("token?grant_type=refresh_token", { refresh_token: old.refresh_token });
        if (active) save({ ...old, ...next, user: next.user || old.user, expires_at: expiry(next) });
      } catch (error) {
        // Only a refused sign-in ends the session. On a bad connection keep it; the refresh effect below tries again.
        if (active) save(error instanceof AuthRejected ? null : { ...old, expires_at: old.expires_at || 1 });
      }
      if (active) setChecking(false);
    }
    void restore();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!session) return;
    const time = Math.max(refreshTry ? retryDelay : 1000, ((session.expires_at || 0) * 1000) - Date.now() - 60000);
    const timer = setTimeout(async () => {
      if (!navigator.onLine) { setRefreshTry(n => n + 1); return; }
      try {
        const next = await auth("token?grant_type=refresh_token", { refresh_token: session.refresh_token });
        save({ ...session, ...next, user: next.user || session.user, expires_at: expiry(next) });
        setRefreshTry(0);
        if ((session.expires_at || 0) * 1000 <= Date.now()) window.dispatchEvent(new Event("evenfold-reconnected"));
      } catch (error) {
        if (error instanceof AuthRejected) save(null);
        else setRefreshTry(n => n + 1);
      }
    }, time);
    return () => clearTimeout(timer);
  }, [session, refreshTry]);
  useEffect(() => {
    const refresh = async () => {
      const old = read(); if (!old) return;
      try { const next = await auth("token?grant_type=refresh_token", { refresh_token: old.refresh_token }); save({ ...old, ...next, expires_at: expiry(next) }); }
      catch { setMessage("Session refresh failed. Sign in again when connected."); }
    };
    window.addEventListener("online", refresh);
    return () => window.removeEventListener("online", refresh);
  }, []);

  async function signIn(email: string, password: string) {
    setMessage("");
    const result = await auth("token?grant_type=password", { email, password });
    setJustSignedIn(true);
    setOfferPasskey(true);
    save({ ...result, expires_at: expiry(result) });
    notify("Signed in");
  }

  async function signInWithFace() {
    setMessage("");
    try {
      const result = await signInWithPasskey<Session>(authRequest);
      if (!passkeyHere()) rememberPasskey("yes");
      setJustSignedIn(true);
      save({ ...result, expires_at: expiry(result) });
      notify("Signed in");
    } catch (error) {
      if (hasCode(error, "webauthn_credential_not_found")) rememberPasskey("");
      throw error;
    }
  }

  async function signUp(fullName: string, email: string, password: string) {
    setMessage("");
    // first_name fills the greeting in the welcome email (supabase/templates/confirm-signup.html).
    const firstName = fullName.split(/\s+/)[0].replace(/[^\p{L}\p{M}'’-]/gu, "").slice(0, 30);
    const result = await auth(`signup?redirect_to=${encodeURIComponent(authRedirectUrl)}`, { email, password, data: { full_name: fullName || email.split("@")[0], first_name: firstName } }) as Session & SessionUser;
    if (!result.access_token) {
      // For an email that is already confirmed, Supabase sends nothing and returns a user with no identities.
      return (result.user || result).identities?.length === 0 ? "exists" : "confirm";
    }
    setJustSignedIn(true);
    save({ ...result, expires_at: expiry(result) });
    notify("Account created", { detail: "Welcome to EvenFold." });
    return "signed-in";
  }

  async function resendConfirmation(email: string) {
    await auth(`resend?redirect_to=${encodeURIComponent(authRedirectUrl)}`, { type: "signup", email });
  }

  function clearEmailLink() {
    window.history.replaceState({}, document.title, window.location.pathname + window.location.search);
    setEmailLink(null);
  }

  async function confirmEmail(tokenHash: string) {
    try {
      const result = await auth("verify", { type: "email", token_hash: tokenHash });
      clearEmailLink();
      setJustSignedIn(true);
      save({ ...result, expires_at: expiry(result) });
      setOfferPasskey(true);
      notify("Email confirmed", { detail: "Welcome to EvenFold." });
    } catch (error) {
      if (!hasCode(error, "otp_expired")) throw error;
      clearEmailLink();
      setEmailLink({ state: "expired" });
    }
  }

  function leaveEmailLink() {
    clearEmailLink();
    // Someone already signed in on this device goes back to their account instead of the sign-in form.
    if (read()) window.location.reload();
  }

  async function sendReset(email: string) {
    setMessage("");
    await auth(`recover?redirect_to=${encodeURIComponent(authRedirectUrl)}`, { email });
  }

  async function signOut() {
    if (financeSaving()) { const finish = startWork("Saving your last change…"); await financeSaved(8000); finish(); }
    const token = session?.access_token;
    save(null);
    setOfferPasskey(false); setHomeReady(false);
    notify("Signed out");
    if (token) await auth("logout", {}, token).catch(() => {});
  }

  // Account changes ask first, then confirm with a toast.
  function saveProfile(event: React.FormEvent) {
    event.preventDefault();
    if (!session) return;
    const oldName = displayName(session.user), newName = profileName.trim();
    const oldEmail = session.user?.email || "", newEmail = profileEmail.trim();
    const nameChanged = newName !== (oldName === "there" ? "" : oldName), emailChanged = newEmail.toLowerCase() !== oldEmail.toLowerCase();
    if (!nameChanged && !emailChanged) { notify("Nothing to save", { tone: "info", detail: "Your name and email are the same as before." }); return; }
    const changes = [nameChanged ? `Your name will change to “${newName}”.` : "", emailChanged ? `Your email will change to ${newEmail}. You will need to confirm it from your inbox.` : ""].filter(Boolean).join(" ");
    setAccountConfirm({ title: nameChanged && !emailChanged ? "Change your name?" : emailChanged && !nameChanged ? "Change your email?" : "Save profile changes?", detail: changes, confirmLabel: "Save changes", onConfirm: () => runSaveProfile(nameChanged, emailChanged) });
  }

  async function runSaveProfile(nameChanged: boolean, emailChanged: boolean) {
    if (!session) return;
    setAccountBusy("profile");
    setAccountMessage("");
    try {
      const user = await updateAccount(session.access_token, { email: profileEmail.trim(), data: { full_name: profileName.trim() } });
      save({ ...session, user: user || { ...session.user, email: profileEmail.trim(), user_metadata: { ...(session.user?.user_metadata || {}), full_name: profileName.trim() } } });
      setAccountMessage(emailChanged ? "Profile updated. Check your inbox to confirm your new email." : "Profile updated.");
      notify(nameChanged && !emailChanged ? "Name updated" : emailChanged && !nameChanged ? "Email change requested" : "Profile updated", { detail: emailChanged ? "Check your inbox to confirm the new email." : `You now appear as ${profileName.trim()}.` });
    } catch (cause) {
      const text = cause instanceof Error ? cause.message : "Could not update your profile.";
      setAccountMessage(text); notifyError("Profile not updated", text);
    } finally {
      setAccountBusy(null);
    }
  }

  function savePassword(event: React.FormEvent) {
    event.preventDefault();
    if (!session) return;
    if (newPassword.length < 12) { const text = "Use at least 12 characters for your new password."; setAccountMessage(text); notifyError("Password not changed", text); return; }
    setAccountConfirm({ title: "Change your password?", detail: "You will use the new password the next time you sign in on any device.", confirmLabel: "Change password", onConfirm: runSavePassword });
  }

  async function runSavePassword() {
    if (!session) return;
    setAccountBusy("password");
    setAccountMessage("");
    try {
      if (newPassword.length < 12) throw new Error("Use at least 12 characters for your new password.");
      const user = await updateAccount(session.access_token, { password: newPassword });
      save({ ...session, user: user || session.user });
      setNewPassword("");
      setAccountMessage("Password updated.");
      notify("Password updated");
    } catch (cause) {
      const text = cause instanceof Error ? cause.message : "Could not update your password.";
      setAccountMessage(text); notifyError("Password not changed", text);
    } finally {
      setAccountBusy(null);
    }
  }

  async function deleteUserAccount() {
    if (!session) return;
    setAccountBusy("delete");
    setAccountMessage("");
    try {
      await deleteAccount(session.access_token);
      save(null);
      notify("Account deleted", { detail: "Your EvenFold account and its records were removed." });
    } catch (cause) {
      const text = cause instanceof Error ? cause.message : "Could not delete your account.";
      setAccountMessage(text); notifyError("Account not deleted", text);
      setAccountBusy(null);
    }
  }

  return <>{screen()}<ToastHost/></>;

  function screen() {
  if (checking) return <Loader/>;
  if (session) return <>
    <Home key={session.user?.id || "session"} welcome={justSignedIn} accountName={name} accountEmail={session.user?.email} onReady={onHomeReady} onAccount={() => setAccountOpen(true)} onSignOut={() => void signOut()}/>
    <Dialog open={accountOpen} onOpenChange={setAccountOpen}><DialogContent className="account-dialog"><DialogHeader><DialogTitle>Account settings</DialogTitle><DialogDescription>Edit your profile, update how you sign in, or delete your account.</DialogDescription></DialogHeader>
      {owner && <PhotoSection owner={owner} name={name} confirm={setAccountConfirm}/>}
      {owner && <GcashSection confirm={setAccountConfirm}/>}
      <form className="form-grid account-section" onSubmit={saveProfile}>
        <h3>Edit information</h3>
        <label>Display name<input required maxLength={80} value={profileName} onChange={event => setProfileName(event.target.value)} placeholder="Your name"/></label>
        <label>Email address<input required type="email" value={profileEmail} onChange={event => setProfileEmail(event.target.value)} placeholder="you@example.com"/></label>
        <button className="primary-button submit-button" disabled={!!accountBusy}><BusyLabel busy={accountBusy === "profile"} text="Saving…">Save profile</BusyLabel></button>
      </form>
      <form className="form-grid account-section" onSubmit={savePassword}>
        <h3>Change password</h3>
        <label>New password<input type="password" minLength={12} value={newPassword} onChange={event => setNewPassword(event.target.value)} placeholder="At least 12 characters"/></label>
        <button className="outline-button submit-button" disabled={!!accountBusy || !newPassword}><BusyLabel busy={accountBusy === "password"} text="Updating…">Update password</BusyLabel></button>
      </form>
      <PasskeySection call={authRequest} token={session.access_token} confirm={setAccountConfirm}/>
      <div className="account-section danger-zone">
        <h3>Delete account</h3>
        <p>This permanently deletes your EvenFold account and the finance data linked to it. This cannot be undone.</p>
        <label>Type DELETE to continue<input value={deleteConfirm} onChange={event => setDeleteConfirm(event.target.value)} placeholder="DELETE"/></label>
        <button className="danger-button" disabled={!!accountBusy || deleteConfirm !== "DELETE"} onClick={() => setAccountConfirm({ title: "Delete your account?", detail: "Your EvenFold account and all finance records linked to it are permanently deleted. This cannot be undone.", confirmLabel: "Delete account", tone: "danger", onConfirm: deleteUserAccount })}><BusyLabel busy={accountBusy === "delete"} text="Deleting…">Delete account</BusyLabel></button>
      </div>
      {accountMessage && <p className="auth-message" role="status">{accountMessage}</p>}
    </DialogContent></Dialog>
    {offerPasskey && homeReady && <PasskeyOffer call={authRequest} token={session.access_token} owner={session.user?.id || "me"} onClose={() => setOfferPasskey(false)}/>}
    <ConfirmDialog target={accountConfirm} busy={!!accountBusy} onClose={() => setAccountConfirm(null)}/>
  </>;

  return <AuthScreen configured={Boolean(url && key)} notice={message} signIn={signIn} passkeys={{ call: authRequest, signIn: signInWithFace }} signUp={signUp} sendReset={sendReset} resendConfirmation={resendConfirmation} emailLink={emailLink} confirmEmail={confirmEmail} leaveEmailLink={leaveEmailLink}/>;
  }
}

createRoot(document.getElementById("root")!).render(<App/>);
