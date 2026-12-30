import React, { useEffect, useId, useRef, useState } from "react";
import { LegalDialog, LegalTopic } from "../app/legal";
import { ArrowLeft, Eye, EyeOff, Inbox, Moon, ShieldCheck, Sun, Users, Wallet } from "@/components/icons";
import { NewPasswordField } from "./new-password-field";
import { passwordOk } from "./password-strength";
import { authErrorText, hasCode } from "./auth-errors";
import { BusyLabel } from "../app/progress";
import { BiometricIcon, usePasskeysAvailable } from "./passkey-panel";
import { biometric, passkeyHere, requestPasskeySetup, type AuthCall } from "./passkeys";
import { preference, setPreference } from "../app/device-settings";

export type AuthMode = "sign-in" | "register" | "reset";

/** Set when the page was opened from a link in an email. */
export type EmailLink = { state: "confirm"; tokenHash: string } | { state: "expired" };

type Props = {
  /** False when the Supabase URL or key is missing from the build. */
  configured: boolean;
  /** A message from outside the form, such as an expired email link. */
  notice?: string;
  signIn: (email: string, password: string) => Promise<void>;
  /** Sign in with Face ID or fingerprint. The button shows only when the device and Supabase both allow it. */
  passkeys: { call: AuthCall; signIn: () => Promise<void> };
  /** "confirm" means an email was sent; "exists" means the address already has a confirmed account. */
  signUp: (name: string, email: string, password: string) => Promise<"signed-in" | "confirm" | "exists">;
  sendReset: (email: string) => Promise<void>;
  resendConfirmation: (email: string) => Promise<void>;
  emailLink: EmailLink | null;
  confirmEmail: (tokenHash: string) => Promise<void>;
  leaveEmailLink: () => void;
};

const base = import.meta.env.BASE_URL;
/** Supabase accepts one confirmation email per address every 60 seconds. */
const resendWait = 60;

function ThemeToggle() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme === "dark" ? "dark" : "light");
  const next = theme === "dark" ? "light" : "dark";
  return <button type="button" className="signin-theme" aria-label={`Switch to ${next} mode`} title={`Switch to ${next} mode`} onClick={() => {
    document.documentElement.dataset.theme = next;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", next === "dark" ? "#0e0f13" : "#f4f5f7");
    try { setPreference("theme", next); } catch { /* storage blocked: theme still changes for this visit */ }
    setTheme(next);
  }}>{theme === "dark" ? <Sun size={18}/> : <Moon size={18}/>}</button>;
}

function Brand() {
  return <div className="signin-brand"><img src={`${base}app-icon.svg`} alt="" width={36} height={36}/><span>EvenFold <b>Finance</b></span></div>;
}

export function AuthScreen({ configured, notice, signIn, passkeys, signUp, sendReset, resendConfirmation, emailLink, confirmEmail, leaveEmailLink }: Props) {
  const [mode, setMode] = useState<AuthMode>("sign-in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [checkingFace, setCheckingFace] = useState(false);
  const passkeysReady = usePasskeysAvailable(passkeys.call, configured);
  // Used here before: it comes first and the password form becomes the second choice.
  const faceFirst = passkeysReady && mode === "sign-in" && Boolean(passkeyHere());
  const [error, setError] = useState("");
  const [sent, setSent] = useState<null | "confirm" | "unconfirmed" | "reset">(null);
  const [resent, setResent] = useState(false);
  const [wait, setWait] = useState(0);
  const [legal, setLegal] = useState<LegalTopic>(null);
  // Set when someone presses "Create account": password rules that are not met turn red.
  const [tried, setTried] = useState(false);
  const passwordInput = useRef<HTMLInputElement>(null);
  const id = useId();

  useEffect(() => { if (notice) setError(notice); }, [notice]);
  // Remember the theme choice between visits, matching Settings.
  useEffect(() => { document.documentElement.dataset.theme = preference("theme", "light") === "dark" ? "dark" : "light"; }, []);

  useEffect(() => {
    if (!wait) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  function go(next: AuthMode) { setMode(next); setError(""); setSent(null); setResent(false); setShowPassword(false); setTried(false); setSettingUp(false); }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (mode === "register" && !passwordOk(password)) { setTried(true); passwordInput.current?.focus(); return; }
    setBusy(true);
    setError("");
    try {
      if (mode === "reset") { await sendReset(email.trim()); setSent("reset"); }
      else if (mode === "register") {
        const result = await signUp(name.trim(), email.trim(), password);
        if (result === "confirm") { setSent("confirm"); setWait(resendWait); }
        if (result === "exists") { go("sign-in"); setError("This email already has an account. Sign in, or use Forgot password if you need a new one."); }
      } else await signIn(email.trim(), password);
    } catch (e) {
      if (mode === "sign-in" && hasCode(e, "email_not_confirmed")) setSent("unconfirmed");
      else setError(authErrorText(e));
    } finally {
      setBusy(false);
    }
  }

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try { await action(); } catch (e) { setError(authErrorText(e)); } finally { setBusy(false); }
  }
  const useFace = async () => { setCheckingFace(true); await run(passkeys.signIn); setCheckingFace(false); };
  // Without a passkey here, iOS and others open a confusing "scan a QR code" sheet. So the first tap explains the setup instead.
  const [settingUp, setSettingUp] = useState(false);
  const emailInput = useRef<HTMLInputElement>(null);
  function setUpFace() { setError(""); setSettingUp(true); requestPasskeySetup(); emailInput.current?.focus(); }
  const resend = () => run(async () => { setResent(false); await resendConfirmation(email.trim()); setResent(true); setWait(resendWait); });
  function leave(next: AuthMode) { go(next); leaveEmailLink(); }

  const heading = mode === "register" ? "Create your account" : mode === "reset" ? "Reset your password" : "Welcome back";
  const intro = mode === "register" ? "It takes a minute. Your records stay private to you." : mode === "reset" ? "Enter the email you signed up with and we will send you a link to choose a new password." : "Sign in to see your spending, bills and groups.";

  const alert = <p role="alert" className={error ? "signin-error" : "sr-only"}>{error}</p>;
  const resentNote = <p role="status" className={resent ? "signin-ok" : "sr-only"}>{resent ? "Sent. If this address is waiting to be confirmed, a new email arrives in a minute or two. Use the newest one; older links stop working." : ""}</p>;
  const resendLabel = busy ? <BusyLabel busy text="Sending…">{null}</BusyLabel> : wait ? `Send again in ${wait}s` : resent || sent === "confirm" ? "Send it again" : "Send a new confirmation email";

  const faceButton = <button type="button" className={faceFirst ? "signin-primary signin-face" : "signin-secondary signin-face"} disabled={busy} onClick={() => { if (faceFirst) void useFace(); else setUpFace(); }}>
    <BusyLabel busy={checkingFace} text="Waiting for your device…"><span className="passkey-label"><BiometricIcon size={24}/> {faceFirst ? "Sign in with" : "Set up"} {biometric}</span></BusyLabel>
  </button>;

  const form = emailLink?.state === "confirm" ? <div className="signin-sent">
    <span className="signin-sent-icon"><ShieldCheck size={24}/></span>
    <h1>Confirm your email</h1>
    <p>One tap and your EvenFold account is ready.</p>
    {alert}
    <button type="button" className="signin-primary" disabled={busy || !configured} onClick={() => void run(() => confirmEmail(emailLink.tokenHash))}><BusyLabel busy={busy} text="Confirming…">Confirm and continue</BusyLabel></button>
    <button type="button" className="signin-link signin-after" onClick={() => leave("sign-in")}>Back to sign in</button>
  </div> : emailLink?.state === "expired" ? <form className="signin-form signin-sent" onSubmit={event => { event.preventDefault(); void resend(); }}>
    <div>
      <span className="signin-sent-icon"><Inbox size={24}/></span>
      <h1>This link no longer works</h1>
      <p>It has expired or was already used. If you confirmed your email before, just sign in. If not, we can send you a new link.</p>
    </div>
    <div className="signin-field">
      <label htmlFor={`${id}-resend`}>Email address</label>
      <input id={`${id}-resend`} autoComplete="email" inputMode="email" autoCapitalize="none" spellCheck={false} type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com"/>
    </div>
    {alert}{resentNote}
    <button className="signin-primary" disabled={busy || !configured || wait > 0}>{resendLabel}</button>
    <div className="signin-after-row">
      <button type="button" className="signin-link" onClick={() => leave("sign-in")}>Sign in</button>
      <button type="button" className="signin-link" onClick={() => leave("reset")}>Reset password</button>
    </div>
  </form> : sent ? <div className="signin-sent">
    <span className="signin-sent-icon"><Inbox size={24}/></span>
    <div role="status">
      <h1>{sent === "unconfirmed" ? "Confirm your email first" : "Check your inbox"}</h1>
      <p>{sent === "confirm"
        ? <>We sent a confirmation link to <b>{email}</b>. Open it to finish creating your account.</>
        : sent === "unconfirmed"
          ? <>Your account is waiting for you to confirm <b>{email}</b>. Open the link in the email we sent, or get a new one.</>
          : <>If <b>{email}</b> has an account, a reset link is on its way. Open it on this device to set a new password.</>}</p>
      {sent !== "unconfirmed" && <p className="signin-hint">No email after a few minutes? Check your spam folder.</p>}
    </div>
    {alert}{sent !== "reset" && resentNote}
    <button type="button" className="signin-primary" onClick={() => go("sign-in")}>Back to sign in</button>
    {sent !== "reset" && <button type="button" className="signin-link signin-after" disabled={busy || wait > 0} onClick={() => void resend()}>{resendLabel}</button>}
    {sent === "confirm" && <button type="button" className="signin-link signin-after" onClick={() => go("register")}>Wrong address? Change it</button>}
  </div> : <>
    {mode === "reset"
      ? <button type="button" className="signin-back" onClick={() => go("sign-in")}><ArrowLeft size={16}/> Back to sign in</button>
      : <div className="signin-tabs" role="tablist" aria-label="Account">
          <button type="button" role="tab" aria-selected={mode === "sign-in"} onClick={() => go("sign-in")}>Sign in</button>
          <button type="button" role="tab" aria-selected={mode === "register"} onClick={() => go("register")}>Create account</button>
        </div>}
    <h1>{heading}</h1>
    <p className="signin-intro">{intro}</p>
    {passkeysReady && settingUp && mode === "sign-in" && !faceFirst && <div className="signin-setup" role="status">
      <BiometricIcon size={24}/>
      <p><b>Sign in with your password this one time.</b> Then tap Turn on {biometric}, and you won’t need to type it here again.</p>
    </div>}
    {faceFirst && <>{error && alert}{faceButton}<p className="signin-or"><span>or use your password</span></p></>}
    <form className="signin-form" onSubmit={event => void submit(event)} noValidate={false}>
      {mode === "register" && <div className="signin-field">
        <label htmlFor={`${id}-name`}>Your name</label>
        <input id={`${id}-name`} autoComplete="name" required maxLength={80} value={name} onChange={e => setName(e.target.value)} placeholder="What friends call you"/>
      </div>}
      <div className="signin-field">
        <label htmlFor={`${id}-email`}>Email address</label>
        <input ref={emailInput} id={`${id}-email`} autoComplete="email" inputMode="email" autoCapitalize="none" spellCheck={false} type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com"/>
      </div>
      {mode === "register" && <NewPasswordField id={`${id}-password`} value={password} onChange={setPassword} showErrors={tried} personal={[name, email]} inputRef={passwordInput}/>}
      {mode === "sign-in" && <div className="signin-field">
        <div className="signin-label-row">
          <label htmlFor={`${id}-password`}>Password</label>
          <button type="button" className="signin-link" onClick={() => go("reset")}>Forgot password?</button>
        </div>
        <div className="signin-password">
          <input id={`${id}-password`} autoComplete="current-password" type={showPassword ? "text" : "password"} required value={password} onChange={e => setPassword(e.target.value)} placeholder="Enter your password"/>
          <button type="button" aria-label={showPassword ? "Hide password" : "Show password"} aria-controls={`${id}-password`} onClick={() => setShowPassword(v => !v)}>{showPassword ? <EyeOff size={18}/> : <Eye size={18}/>}</button>
        </div>
      </div>}
      {mode === "register" && <label className="signin-consent">
        <input type="checkbox" required checked={accepted} onChange={e => setAccepted(e.target.checked)}/>
        <span>I have read the <button type="button" onClick={() => setLegal("privacy")}>Privacy</button> and agree to the <button type="button" onClick={() => setLegal("terms")}>Terms &amp; Conditions</button>.</span>
      </label>}
      {!(faceFirst && error) && alert}
      {!configured && <p className="signin-error">Accounts are not set up on this copy of the app yet.</p>}
      {/* The click also marks the password when the browser stops the form at an earlier empty field. */}
      <button className={faceFirst ? "signin-secondary" : "signin-primary"} disabled={busy || !configured} onClick={() => setTried(true)}>
        <BusyLabel busy={busy && !checkingFace} text={mode === "register" ? "Creating your account…" : mode === "reset" ? "Sending link…" : "Signing in…"}>{mode === "register" ? "Create account" : mode === "reset" ? "Send reset link" : "Sign in"}</BusyLabel>
      </button>
    </form>
    {passkeysReady && mode === "sign-in" && !faceFirst && (settingUp
      ? <p className="signin-switch">Already turned it on? <button type="button" className="signin-link" disabled={busy} onClick={() => void useFace()}>{checkingFace ? "Waiting for your device…" : `Use ${biometric} now`}</button></p>
      : <><p className="signin-or"><span>or</span></p>{faceButton}</>)}
    {mode !== "reset" && <p className="signin-switch">{mode === "sign-in"
      ? <>New to EvenFold? <button type="button" className="signin-link" onClick={() => go("register")}>Create an account</button></>
      : <>Already have an account? <button type="button" className="signin-link" onClick={() => go("sign-in")}>Sign in</button></>}</p>}
  </>;

  return <main className="signin-page">
    <aside className="signin-side" aria-label="About EvenFold">
      <Brand/>
      <div className="signin-pitch">
        <h2>Your money, in focus.</h2>
        <ul>
          <li><Wallet size={20}/><span><b>Track every peso</b>Spending, bills and goals in one place.</span></li>
          <li><Users size={20}/><span><b>Split with friends</b>Groups, shared expenses and settle-ups.</span></li>
          <li><ShieldCheck size={20}/><span><b>Private by default</b>Groups see a status, never your personal records.</span></li>
        </ul>
      </div>
      <p className="signin-side-foot">© 2026 EvenFold Finance · Developed by Victor Tarra</p>
    </aside>
    <section className="signin-main">
      <header className="signin-top"><Brand/><ThemeToggle/></header>
      <div className="signin-panel">{form}</div>
      <footer className="signin-foot">
        <button type="button" onClick={() => setLegal("privacy")}>Privacy</button>
        <span aria-hidden="true">|</span>
        <button type="button" onClick={() => setLegal("terms")}>Terms &amp; Conditions</button>
      </footer>
    </section>
    <LegalDialog topic={legal} onClose={() => setLegal(null)}/>
  </main>;
}
