import { codePattern, friendsEnabled } from "./circles-client";

// An invite link (#join= or #friend=) opens the app, but a new user first has to confirm their email, and that
// link opens the app again without the code. Keep the code on this device until they are signed in.
type Kind = "join" | "friend";
const storageKey = "evenfold-pending-invite-v1";
const maxAge = 7 * 24 * 60 * 60 * 1000;

function fromLink(kind: Kind) {
  const found = new RegExp(`^#${kind}=([A-Za-z0-9]{8})$`).exec(window.location.hash)?.[1].toUpperCase() ?? "";
  return codePattern.test(found) ? found : "";
}
/** Call before sign-in, while the link's code is still in the address. */
export function rememberInvite() {
  for (const kind of ["join", "friend"] as const) {
    if (kind === "friend" && !friendsEnabled) continue;
    const code = fromLink(kind);
    if (code) try { localStorage.setItem(storageKey, JSON.stringify({ kind, code, at: Date.now() })); } catch { /* storage blocked: the link still works if reopened */ }
  }
}
/** The code from the current link, or from one opened on this device in the last 7 days. */
export function invitedCode(kind: Kind) {
  if (kind === "friend" && !friendsEnabled) return "";
  if (fromLink("join") || fromLink("friend")) return fromLink(kind);
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || "null") as { kind?: string; code?: string; at?: number } | null;
    return saved?.kind === kind && typeof saved.code === "string" && codePattern.test(saved.code) && Date.now() - Number(saved.at) < maxAge ? saved.code : "";
  } catch { return ""; }
}
export function clearPendingInvite() { try { localStorage.removeItem(storageKey); } catch { /* nothing stored */ } }
