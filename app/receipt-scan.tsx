"use client";

import { useEffect, useRef, useState } from "react";
import { FileImage, Receipt, RefreshCw } from "@/components/icons";
import type { ScanProgress, ScanResult } from "./receipt-ocr";

type Props = {
  today: string;
  /** Fills the entry form and returns short notes about anything the user should check. */
  onResult: (result: ScanResult) => string[];
};

type State =
  | { step: "idle" }
  | { step: "reading"; progress: ScanProgress }
  | { step: "done"; found: string[]; missing: string[]; notes: string[] }
  | { step: "error"; message: string };

const stageLabel: Record<ScanProgress["stage"], string> = {
  preparing: "Preparing photo",
  loading: "Starting the reader",
  reading: "Reading receipt",
};

/** "Scan receipt" panel at the top of the Add entry form. Never saves; it only fills the form. */
export function ReceiptScan({ today, onResult }: Props) {
  const [state, setState] = useState<State>({ step: "idle" });
  const [preview, setPreview] = useState<string | null>(null);
  const camera = useRef<HTMLInputElement>(null), library = useRef<HTMLInputElement>(null);
  const run = useRef(0);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  async function scan(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) { setState({ step: "error", message: "Choose a photo of the receipt (JPG, PNG or HEIC)." }); return; }
    const id = ++run.current;
    setPreview(URL.createObjectURL(file));
    setState({ step: "reading", progress: { stage: "preparing", progress: 0 } });
    try {
      const { readReceipt } = await import("./receipt-ocr");
      const result = await readReceipt(file, today, progress => { if (run.current === id) setState({ step: "reading", progress }); });
      if (run.current !== id) return;
      const found: string[] = [], missing: string[] = [];
      (result.totalCents !== null ? found : missing).push("total");
      (result.date ? found : missing).push("date");
      (result.store ? found : missing).push("store");
      (result.category ? found : missing).push("category");
      if (!found.length || result.totalCents === null && !result.store) {
        setState({ step: "error", message: "Couldn't read this receipt. Try again in good light with the whole receipt flat in the frame, or type it in below." });
        return;
      }
      setState({ step: "done", found, missing, notes: onResult(result) });
    } catch (cause) {
      if (run.current !== id) return;
      console.error(cause);
      setState({ step: "error", message: navigator.onLine ? "The receipt reader didn't start. Try again, or type the entry in below." : "The receipt reader needs to download once (about 7 MB). Connect to the internet and try again." });
    }
  }

  const pick = (input: HTMLInputElement | null) => { if (input) { input.value = ""; input.click(); } };
  const inputs = <>
    <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={event => void scan(event.target.files?.[0])}/>
    <input ref={library} type="file" accept="image/*" hidden onChange={event => void scan(event.target.files?.[0])}/>
  </>;

  if (state.step === "reading") {
    const percent = Math.round(state.progress.progress * 100);
    return <section className="scan-card scan-busy" aria-live="polite">{inputs}
      {preview && <img className="scan-thumb" width={48} height={64} decoding="async" src={preview} alt=""/>}
      <div className="scan-copy">
        <strong>{stageLabel[state.progress.stage]}…</strong>
        <small>{state.progress.stage === "loading" ? "First scan downloads the reader once. It stays on this phone." : "Everything stays on this phone."}</small>
        <div className="scan-meter" role="progressbar" aria-label={stageLabel[state.progress.stage]} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><i style={{ width: `${state.progress.stage === "reading" ? Math.max(6, percent) : 6}%` }}/></div>
      </div>
      <button type="button" className="scan-link" onClick={() => { run.current++; setState({ step: "idle" }); }}>Cancel</button>
    </section>;
  }

  if (state.step === "done") {
    return <section className="scan-card scan-done" aria-live="polite">{inputs}
      {preview && <img className="scan-thumb" width={48} height={64} decoding="async" src={preview} alt="Scanned receipt"/>}
      <div className="scan-copy">
        <strong>Filled from your receipt</strong>
        <small>Found the {list(state.found)}.{state.missing.length ? ` Couldn't find the ${list(state.missing)}.` : ""} Check each field before you save.</small>
        {state.notes.map(note => <small className="scan-note" key={note}>{note}</small>)}
      </div>
      <button type="button" className="scan-link" onClick={() => pick(camera.current)}><RefreshCw size={16}/> Rescan</button>
    </section>;
  }

  return <section className="scan-card">{inputs}
    <span className="scan-icon" aria-hidden="true"><Receipt size={22}/></span>
    <div className="scan-copy">
      <strong>Scan a receipt <span className="scan-beta">Beta</span></strong>
      <small>{state.step === "error" ? state.message : "Reads the total, date and store. Still learning, so check each field. Nothing is saved until you tap Save."}</small>
    </div>
    <div className="scan-actions">
      <button type="button" className="scan-primary" onClick={() => pick(camera.current)}><Receipt size={17}/> Take photo</button>
      <button type="button" className="scan-secondary" onClick={() => pick(library.current)}><FileImage size={17}/> Choose photo</button>
    </div>
  </section>;
}

function list(items: string[]) {
  return items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}
