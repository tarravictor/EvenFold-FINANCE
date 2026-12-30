import { AuthError } from "./auth-errors";
import { preference, setPreference } from "../app/device-settings";

// Face ID, Touch ID and fingerprint sign-in, using passkeys (WebAuthn) and Supabase Auth.
// The face or fingerprint check happens on the device. Supabase only stores a public key.
// Setup and limits: supabase/PASSKEY_SETUP.md

export type Passkey = { id: string; friendly_name?: string; created_at: string; last_used_at?: string };
/** Sends a request to Supabase Auth and throws AuthError when it is refused. */
export type AuthCall = <T>(path: string, options?: { method?: string; body?: unknown; token?: string }) => Promise<T>;

type Descriptor = { id: string; type?: PublicKeyCredentialType; transports?: AuthenticatorTransport[] };
type CreationOptions = Omit<PublicKeyCredentialCreationOptions, "challenge" | "user" | "excludeCredentials"> & { challenge: string; user: { id: string; name: string; displayName: string }; excludeCredentials?: Descriptor[] };
type RequestOptions = Omit<PublicKeyCredentialRequestOptions, "challenge" | "allowCredentials"> & { challenge: string; allowCredentials?: Descriptor[] };
type Challenge<T> = { challenge_id: string; options: T | { publicKey: T } };

const bytes = (text: string) => Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
const text = (value: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(value))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const descriptors = (list?: Descriptor[]) => list?.map(item => ({ ...item, type: item.type || "public-key" as const, id: bytes(item.id) }));
const unwrap = <T extends object>(options: T | { publicKey: T }) => "publicKey" in options ? options.publicKey : options;

/** What this device calls it. Browsers do not say which sensor is there, so this goes by the device type. */
export const biometric = (() => {
  const ua = typeof navigator === "undefined" ? "" : navigator.userAgent;
  // Every iPhone with Face ID has a screen about twice as tall as wide; iPhones with a Home button do not.
  if (/iPhone/.test(ua)) return Math.max(screen.width, screen.height) / Math.min(screen.width, screen.height) > 2 ? "Face ID" : "Touch ID";
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "Face ID or Touch ID";
  if (/Macintosh/.test(ua)) return "Touch ID";
  if (/Windows/.test(ua)) return "Windows Hello";
  return "fingerprint or face";
})();
export const usesFace = biometric.startsWith("Face ID") || biometric === "Windows Hello";
/** The same words at the start of a sentence. */
export const Biometric = biometric[0].toUpperCase() + biometric.slice(1);

/** True when this device has a face, fingerprint or screen-lock check that the browser can use. */
async function deviceReady() {
  try { return typeof PublicKeyCredential !== "undefined" && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); } catch { return false; }
}
let available: Promise<boolean> | undefined;
/** Also asks Supabase, so nothing shows until passkeys are switched on for the project. */
export function passkeysAvailable(call: AuthCall) {
  available ??= Promise.all([deviceReady(), call<{ passkeys_enabled?: boolean }>("settings").then(s => s.passkeys_enabled === true)])
    .then(all => all.every(Boolean))
    .catch(() => { available = undefined; return false; });
  return available;
}

// Remembers on this device that a passkey was used here: its id, or "yes" when only signing in told us.
export const passkeyHere = () => preference("passkey");
export function rememberPasskey(value: string) { try { setPreference("passkey", value); } catch { /* storage blocked: only the button order changes */ } }

// Set when someone asks for it on the sign-in screen, so the offer appears even if they once chose "Not now".
export const passkeySetupRequested = () => preference("passkey-setup") === "yes";
export function requestPasskeySetup(on = true) { try { setPreference("passkey-setup", on ? "yes" : ""); } catch { /* storage blocked: the normal offer still applies */ } }

const cancelled = (error: unknown) => error instanceof DOMException && ["NotAllowedError", "AbortError"].includes(error.name);

export async function signInWithPasskey<T>(call: AuthCall): Promise<T> {
  const { challenge_id, options } = await call<Challenge<RequestOptions>>("passkeys/authentication/options", { method: "POST", body: {} });
  const request = unwrap(options);
  let credential: PublicKeyCredential | null;
  try {
    credential = await navigator.credentials.get({ publicKey: { ...request, challenge: bytes(request.challenge), allowCredentials: descriptors(request.allowCredentials) } }) as PublicKeyCredential | null;
  } catch (error) {
    // Browsers give the same answer for "cancelled" and "nothing saved here", on purpose.
    if (cancelled(error)) throw new AuthError(passkeyHere() ? `${Biometric} did not finish. Try again, or use your password.` : `${Biometric} sign-in did not finish. If it is not set up on this device, sign in with your password first, then turn it on.`, "passkey_cancelled");
    throw error;
  }
  if (!credential) throw new AuthError("Could not sign in that way. Use your password.");
  const response = credential.response as AuthenticatorAssertionResponse;
  return call<T>("passkeys/authentication/verify", { method: "POST", body: { challenge_id, credential: {
    id: credential.id, rawId: text(credential.rawId), type: credential.type, clientExtensionResults: credential.getClientExtensionResults(),
    ...(credential.authenticatorAttachment ? { authenticatorAttachment: credential.authenticatorAttachment } : {}),
    response: { clientDataJSON: text(response.clientDataJSON), authenticatorData: text(response.authenticatorData), signature: text(response.signature), ...(response.userHandle ? { userHandle: text(response.userHandle) } : {}) },
  } } });
}

/** "added" is a new passkey, "already" means this device had one, "cancelled" means the person closed the prompt. */
export async function addPasskey(call: AuthCall, token: string): Promise<"added" | "already" | "cancelled"> {
  const { challenge_id, options } = await call<Challenge<CreationOptions>>("passkeys/registration/options", { method: "POST", body: {}, token });
  const request = unwrap(options);
  let credential: PublicKeyCredential | null;
  try {
    credential = await navigator.credentials.create({ publicKey: { ...request, challenge: bytes(request.challenge), user: { ...request.user, id: bytes(request.user.id) }, excludeCredentials: descriptors(request.excludeCredentials) } }) as PublicKeyCredential | null;
  } catch (error) {
    if (cancelled(error)) return "cancelled";
    if (error instanceof DOMException && error.name === "InvalidStateError") { if (!passkeyHere()) rememberPasskey("yes"); return "already"; }
    throw error;
  }
  if (!credential) return "cancelled";
  const response = credential.response as AuthenticatorAttestationResponse;
  const saved = await call<Passkey>("passkeys/registration/verify", { method: "POST", token, body: { challenge_id, credential: {
    id: credential.id, rawId: text(credential.rawId), type: credential.type, clientExtensionResults: credential.getClientExtensionResults(),
    ...(credential.authenticatorAttachment ? { authenticatorAttachment: credential.authenticatorAttachment } : {}),
    response: { clientDataJSON: text(response.clientDataJSON), attestationObject: text(response.attestationObject), ...(response.getTransports ? { transports: response.getTransports() } : {}) },
  } } });
  rememberPasskey(saved.id || "yes");
  return "added";
}

export const listPasskeys = (call: AuthCall, token: string) => call<Passkey[]>("passkeys", { token });
export async function removePasskey(call: AuthCall, token: string, id: string) {
  await call(`passkeys/${id}`, { method: "DELETE", token });
  if (passkeyHere() === id) rememberPasskey("");
}
