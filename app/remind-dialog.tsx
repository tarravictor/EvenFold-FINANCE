import { useEffect, useMemo, useState } from "react";
import { Copy, Download, FileImage, FileText, Share2 } from "@/components/icons";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { LoadingNote } from "./progress";
import { cleanNumber, spaced, useGcash } from "./gcash";
import { dayLabel, money } from "./finance-utils";
import { makeReminderImage, type Reminder } from "./remind-image";
import { notify, notifyError } from "./toast";

export type RemindAbout = { name: string; title: string; date: string; amountCents: number; dueDate?: string };

const day = (date: string) => dayLabel(date, { month: "short", day: "numeric", year: "numeric" });
function reminderText(r: Reminder, late: boolean) {
  return [
    `Hi ${r.name}! This is a reminder of your due.`, "",
    `Amount: ${money(r.amountCents)}`, `For: ${r.title}`, ...(r.due ? [`${late ? "Was due" : "Due"}: ${r.due}`] : []), "",
    ...(r.gcash ? [`Please send it to my GCash number: ${r.gcash}`] : []),
    ...(r.email ? [r.gcash ? `You can also email me at ${r.email}` : `Please email me at ${r.email}`] : []),
    ...(r.gcash || r.email ? [""] : []),
    r.from ? `Thank you! ${r.from}` : "Thank you!",
  ].join("\n");
}

/** A reminder to send yourself: as text to copy, or as an image to save. The app does not contact anyone. */
export function RemindDialog({ about, from, email, today, onClose }: { about: RemindAbout; from: string; email?: string; today: string; onClose: () => void }) {
  const saved = useGcash().number;
  const [form, setForm] = useState<"text" | "image">("text");
  // Your saved number is filled in; your email stays off until you turn it on.
  const [withGcash, setWithGcash] = useState(!!saved), [number, setNumber] = useState(saved && spaced(saved));
  const [withEmail, setWithEmail] = useState(false), [address, setAddress] = useState(email ?? "");
  const [image, setImage] = useState<{ file: File; url: string } | null>(null);
  const [problem, setProblem] = useState("");
  const mobile = cleanNumber(number), mail = address.trim();
  const badNumber = withGcash && !mobile, badEmail = withEmail && !/^\S+@\S+\.\S+$/.test(mail);
  const ready = !badNumber && !badEmail;
  const reminder = useMemo<Reminder>(() => ({
    name: about.name, from, title: about.title, amountCents: about.amountCents, lent: day(about.date), due: about.dueDate ? day(about.dueDate) : "",
    gcash: withGcash && mobile ? spaced(mobile) : "", email: withEmail && !badEmail ? mail : "", today: day(today),
  }), [about, from, withGcash, mobile, withEmail, badEmail, mail, today]);
  const message = reminderText(reminder, !!about.dueDate && about.dueDate < today);

  // Drawn ahead of the tap: phones only allow sharing straight from a tap, not after a wait.
  useEffect(() => {
    if (form !== "image") return;
    let current = true, url = "";
    setImage(null); setProblem("");
    const wait = window.setTimeout(() => {
      makeReminderImage(reminder).then(blob => {
        if (!current) return;
        const name = about.name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "payment";
        url = URL.createObjectURL(blob);
        setImage({ file: new File([blob], `reminder-${name}.png`, { type: "image/png" }), url });
      }).catch(cause => { if (current) setProblem(cause instanceof Error ? cause.message : "The image could not be created."); });
    }, 200);
    return () => { current = false; window.clearTimeout(wait); if (url) URL.revokeObjectURL(url); };
  }, [form, reminder, about.name]);

  async function copy() {
    try { await navigator.clipboard.writeText(message); notify("Reminder copied", { detail: `Paste it in a chat with ${about.name}.` }); onClose(); }
    catch { notifyError("Could not copy the reminder", "Press and hold the text to copy it instead."); }
  }
  async function share(data: ShareData) {
    try { await navigator.share(data); }
    // Closing the share sheet is not a failure.
    catch (cause) { if (!(cause instanceof DOMException && cause.name === "AbortError")) notifyError("Could not share the reminder", "Copy or save it instead."); }
  }
  const canShare = typeof navigator.share === "function";
  const canShareImage = canShare && !!image && !!navigator.canShare?.({ files: [image.file] });

  return <Dialog open onOpenChange={open => { if (!open) onClose(); }}><DialogContent className="entry-dialog remind-dialog">
    <DialogHeader><DialogTitle>Remind {about.name}</DialogTitle><DialogDescription>Nothing is sent until you send it.</DialogDescription></DialogHeader>
    <div className="kind-switch" role="group" aria-label="Reminder type">
      <button type="button" className={form === "text" ? "active" : ""} aria-pressed={form === "text"} onClick={() => setForm("text")}><FileText size={17}/> Text</button>
      <button type="button" className={form === "image" ? "active" : ""} aria-pressed={form === "image"} onClick={() => setForm("image")}><FileImage size={17}/> Image</button>
    </div>
    <div className="remind-pay">
      <div><label><input type="checkbox" checked={withGcash} onChange={event => setWithGcash(event.target.checked)}/>My GCash number</label>
        {withGcash && <input type="tel" inputMode="tel" aria-label="GCash number" maxLength={20} placeholder="0917 123 4567" value={number} aria-invalid={badNumber || undefined} aria-describedby={badNumber ? "remind-number" : undefined} onChange={event => setNumber(event.target.value)}/>}
        {badNumber && <small id="remind-number">Enter an 11-digit mobile number that starts with 09.</small>}</div>
      <div><label><input type="checkbox" checked={withEmail} onChange={event => setWithEmail(event.target.checked)}/>My email</label>
        {withEmail && <input type="email" inputMode="email" aria-label="Email" maxLength={100} placeholder="you@example.com" value={address} aria-invalid={badEmail || undefined} aria-describedby={badEmail ? "remind-email" : undefined} onChange={event => setAddress(event.target.value)}/>}
        {badEmail && <small id="remind-email">Enter a full email address.</small>}</div>
    </div>
    {form === "text" ? <>
      <p className="remind-text" role="region" aria-label="Reminder text" tabIndex={0}>{message}</p>
      <div className="remind-actions"><button type="button" className="primary-button" disabled={!ready} onClick={() => void copy()}><Copy size={17}/> Copy text</button>
        {canShare && <button type="button" className="outline-button" disabled={!ready} onClick={() => void share({ text: message })}><Share2 size={17}/> Share</button>}</div>
    </> : <>
      <div className="remind-image">{image ? <img src={image.url} alt={`Payment reminder for ${about.name}: ${money(about.amountCents)} for ${about.title}`}/> : problem ? <p className="form-error" role="alert">{problem}</p> : <LoadingNote text="Creating image…"/>}</div>
      <div className="remind-actions">{image && ready ? <a className="primary-button" href={image.url} download={image.file.name} onClick={() => notify("Reminder image saved", { detail: "Look in your downloads or photos." })}><Download size={17}/> Save image</a> : <button type="button" className="primary-button" disabled><Download size={17}/> Save image</button>}
        {canShareImage && <button type="button" className="outline-button" disabled={!ready} onClick={() => void share({ files: [image.file] })}><Share2 size={17}/> Share</button>}</div>
      <small className="remind-tip">On iPhone, Share then Save Image puts it in Photos. You can also press and hold the picture.</small>
    </>}
  </DialogContent></Dialog>;
}
