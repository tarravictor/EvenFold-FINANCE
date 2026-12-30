import { useRef } from "react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

// The one "Are you sure?" dialog. Radix AlertDialog traps focus, returns it on close, and closes on Escape.
export type ConfirmTarget = { title: string; detail: string; confirmLabel: string; tone?: "danger" | "default"; onConfirm: () => unknown | Promise<unknown> };

export function ConfirmDialog({ target: current, busy, onClose }: { target: ConfirmTarget | null; busy?: boolean; onClose: () => void }) {
  // Keep the words on screen while the dialog fades out, after the target is already cleared.
  const last = useRef(current);
  if (current) last.current = current;
  const target = current ?? last.current;
  const danger = target?.tone === "danger";
  return <AlertDialog open={!!current} onOpenChange={open => { if (!open) onClose(); }}>
    <AlertDialogContent className={`app-confirm ${danger ? "danger-confirm" : ""}`}>
      <AlertDialogHeader>
        <span className={`confirm-badge ${danger ? "is-danger" : ""}`} aria-hidden="true">{danger ? "!" : "?"}</span>
        <AlertDialogTitle>{target?.title}</AlertDialogTitle>
        <AlertDialogDescription>{target?.detail}</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>Cancel</AlertDialogCancel>
        <AlertDialogAction disabled={!!current && busy} className={danger ? "confirm-danger-button" : "confirm-primary-button"} onClick={() => { const action = current?.onConfirm; onClose(); if (action) void action(); }}>{target?.confirmLabel || "Confirm"}</AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>;
}
