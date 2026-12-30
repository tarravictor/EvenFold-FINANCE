import type { ReactNode } from "react";

// Small "something is happening" pieces, for work inside the app. The full-screen loader is in loader.tsx.
// For work that outlives the button that started it, use startWork() in toast.tsx.

/** Eight-spoke indicator. It scales with the text around it and takes its colour. */
export function Spinner() {
  return <span className="spinner" aria-hidden="true">{Array.from({ length: 8 }, (_, i) => <i key={i}/>)}</span>;
}

/** Button content: the normal label, or a spinner with `text` while busy. */
export function BusyLabel({ busy, text, children }: { busy: boolean; text: string; children: ReactNode }) {
  return busy ? <><Spinner/>{text}</> : <>{children}</>;
}

/** One line of text with a spinner, for content that is on its way. */
export function LoadingNote({ text }: { text: string }) {
  return <p className="loading-note" role="status"><Spinner/>{text}</p>;
}

/** Shimmering placeholder rows, so "nothing here yet" never flashes before the real records. */
export function SkeletonRows({ rows = 4, label = "Loading" }: { rows?: number; label?: string }) {
  return <div className="dash-skeleton" role="status" aria-label={label}>{Array.from({ length: rows }, (_, i) => <i key={i}/>)}</div>;
}
