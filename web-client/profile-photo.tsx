import { useEffect, useRef, useState } from "react";
import { Trash2, FileImage } from "@/components/icons";
import { BusyLabel } from "../app/progress";
import { notify, notifyError } from "../app/toast";
import type { ConfirmTarget } from "../app/confirm-dialog";
import { cropBox, drawCrop, exportCrop, openPhoto, savePhoto, usePhotos, usePhotosReady, type Crop } from "../app/profile-photos";

const clamp = (n: number) => Math.min(1, Math.max(0, n));
// Faces in tall phone photos usually sit above the middle.
const start = (picture: ImageBitmap): Crop => ({ zoom: 1, x: .5, y: picture.height > picture.width ? .3 : .5 });
const message = (error: unknown) => error instanceof Error ? error.message : "Something went wrong. Try again.";

/** Profile photo in Account settings: choose, line up inside the circle, save or remove. */
export function PhotoSection({ owner, name, confirm }: { owner: string; name: string; confirm: (target: ConfirmTarget) => void }) {
  const ready = usePhotosReady(), current = usePhotos()[owner];
  const [picture, setPicture] = useState<ImageBitmap | null>(null);
  const [crop, setCrop] = useState<Crop>({ zoom: 1, x: .5, y: .5 });
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => { if (picture && canvas.current) drawCrop(canvas.current, picture, crop); }, [picture, crop]);
  useEffect(() => () => picture?.close(), [picture]);
  if (!ready) return null;

  async function choose(file?: File) {
    if (!file) return;
    try { const next = await openPhoto(file); setCrop(start(next)); setPicture(next); }
    catch (error) { notifyError("Photo not opened", message(error)); }
  }
  function move(dx: number, dy: number) {
    if (!picture) return;
    const { side } = cropBox(picture.width, picture.height, crop), box = canvas.current?.clientWidth || 160;
    const step = (px: number, room: number) => room > .5 ? px / box * side / room : 0;
    setCrop(c => ({ ...c, x: clamp(c.x - step(dx, picture.width - side)), y: clamp(c.y - step(dy, picture.height - side)) }));
  }
  async function save() {
    if (!picture) return;
    setBusy(true);
    try { await savePhoto(owner, await exportCrop(picture, crop)); setPicture(null); notify("Photo saved", { detail: "People in your groups will see it next to your name." }); }
    catch (error) { notifyError("Photo not saved", message(error)); }
    finally { setBusy(false); }
  }
  async function remove() {
    setBusy(true);
    try { await savePhoto(owner, null); notify("Photo removed"); }
    catch (error) { notifyError("Photo not removed", message(error)); }
    finally { setBusy(false); }
  }
  return <section className="form-grid account-section photo-section" aria-labelledby="photo-title">
    <h3 id="photo-title">Profile photo</h3>
    <div className="photo-row">
      {picture ? <canvas ref={canvas} className="photo-preview" width={320} height={320} tabIndex={0} role="img" aria-label="Your photo. Drag it, or use the arrow keys, to line it up."
        onPointerDown={event => event.currentTarget.setPointerCapture(event.pointerId)}
        onPointerMove={event => { if (event.buttons) move(event.movementX, event.movementY); }}
        onKeyDown={event => { const by = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }[event.key]; if (by) { event.preventDefault(); move(by[0], by[1]); } }}/>
      : current ? <img className="photo-preview" src={current} alt="Your profile photo" width={112} height={112} decoding="async"/>
      : <span className="photo-preview" aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span>}
      <div className="photo-side">
        {picture ? <>
          <label>Zoom<input type="range" min={1} max={4} step={.05} value={crop.zoom} onChange={event => setCrop({ ...crop, zoom: Number(event.target.value) })}/></label>
          <p>Drag the photo to line it up.</p>
          <div className="photo-buttons"><button type="button" className="primary-button" disabled={busy} onClick={() => void save()}><BusyLabel busy={busy} text="Saving…">Save photo</BusyLabel></button><button type="button" className="outline-button" disabled={busy} onClick={() => setPicture(null)}>Cancel</button></div>
        </> : <>
          <p>People in your groups see this next to your name.</p>
          <div className="photo-buttons"><button type="button" className="outline-button" disabled={busy} onClick={() => input.current?.click()}><FileImage size={18}/> {current ? "Change photo" : "Choose photo"}</button>{current && <button type="button" className="outline-button" disabled={busy} onClick={() => confirm({ title: "Remove your photo?", detail: "Your groups will see your initial instead.", confirmLabel: "Remove photo", tone: "danger", onConfirm: remove })}><Trash2 size={18}/> Remove</button>}</div>
        </>}
      </div>
    </div>
    <input ref={input} type="file" accept="image/*" hidden aria-label="Choose a profile photo" onChange={event => { void choose(event.target.files?.[0]); event.target.value = ""; }}/>
  </section>;
}
