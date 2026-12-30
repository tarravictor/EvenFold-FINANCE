import { useEffect, useState, useSyncExternalStore } from "react";
import { Check, InfoIcon } from "@/components/icons";
import { Spinner } from "./progress";

// One app-wide confirmation toast. Call notify() from anywhere; <ToastHost/> is mounted once in web-client/main.tsx.
export type ToastTone = "success" | "error" | "info";
type Toast = { id: number; message: string; detail?: string; tone: ToastTone; fromWork: boolean };
type Job = { id: number; label: string };

let current: Toast | null = null;
let jobs: Job[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(listener => listener());

export function notify(message: string, options: { tone?: ToastTone; detail?: string } = {}) {
  if (!message) return;
  current = { id: nextId++, message, detail: options.detail, tone: options.tone ?? "success", fromWork: jobs.length > 0 };
  emit();
}
export const notifyError = (message: string, detail?: string) => notify(message, { tone: "error", detail });
/** Shows a "working" pill with a spinner until the returned function is called. A notify() in the meantime takes its place. */
export function startWork(label: string) {
  const job = { id: nextId++, label };
  jobs = [...jobs, job]; current = null;
  emit();
  return () => { jobs = jobs.filter(item => item !== job); emit(); };
}
function dismiss(id?: number) { if (!current || (id !== undefined && current.id !== id)) return; current = null; emit(); }

const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

export function ToastHost() {
  const toast = useSyncExternalStore(subscribe, () => current, () => null);
  const job = useSyncExternalStore(subscribe, () => jobs.at(-1) ?? null, () => null);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    if (!toast) return;
    setLeaving(false);
    // Errors stay a little longer so they can be read; the close button dismisses early.
    const life = toast.tone === "error" ? 6000 : 3200;
    const out = window.setTimeout(() => setLeaving(true), life - 220);
    const gone = window.setTimeout(() => dismiss(toast.id), life);
    return () => { window.clearTimeout(out); window.clearTimeout(gone); };
  }, [toast]);
  const text = toast ? `${toast.message}${toast.detail ? `. ${toast.detail}` : ""}` : "";
  return <div className="toast-region">
    {/* Screen readers: successes are polite, errors interrupt. Both regions stay mounted so announcements are reliable. */}
    <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">{toast ? toast.tone !== "error" ? text : "" : job?.label ?? ""}</p>
    <p className="sr-only" role="alert" aria-live="assertive" aria-atomic="true">{toast?.tone === "error" ? text : ""}</p>
    {toast && <div key={toast.id} className={`app-toast tone-${toast.tone}${toast.fromWork ? " from-work" : ""}${leaving ? " is-leaving" : ""}`}>
      <span className="app-toast-icon" aria-hidden="true">{toast.tone === "success" ? <Check size={15}/> : toast.tone === "error" ? <b>!</b> : <InfoIcon size={15}/>}</span>
      <span className="app-toast-text" aria-hidden="true"><strong>{toast.message}</strong>{toast.detail && <small>{toast.detail}</small>}</span>
      <button type="button" className="app-toast-close" aria-label="Dismiss message" onClick={() => dismiss(toast.id)}>×</button>
    </div>}
    {!toast && job && <div key={job.id} className="app-toast is-working" aria-hidden="true">
      <span className="app-toast-icon"><Spinner/></span>
      <span className="app-toast-text"><strong>{job.label}</strong></span>
    </div>}
  </div>;
}
