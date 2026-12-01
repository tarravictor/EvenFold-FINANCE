import { useSyncExternalStore } from 'react';
import { Icon, type IconName } from '@/icons/Icon';

export interface ToastItem { id: number; message: string; tone: 'success' | 'error' | 'info'; action?: { label: string; onClick: () => void } }

let items: ToastItem[] = [];
const subs = new Set<() => void>();
const emit = () => subs.forEach((s) => s());
let n = 0;

export function toast(message: string, opts: Partial<Omit<ToastItem, 'id' | 'message'>> = {}) {
  const t: ToastItem = { id: ++n, message, tone: opts.tone ?? 'success', action: opts.action };
  items = [...items.slice(-2), t];
  emit();
  setTimeout(() => dismiss(t.id), t.tone === 'error' ? 6000 : 3500);
}
toast.error = (message: string, action?: ToastItem['action']) => toast(message, { tone: 'error', action });
export function dismiss(id: number) { items = items.filter((t) => t.id !== id); emit(); }

const icons: Record<ToastItem['tone'], IconName> = { success: 'circle-check', error: 'alert', info: 'info' };

/** Polite live region; errors are announced assertively. */
export function Toaster() {
  const list = useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb); }, () => items);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 md:bottom-6" aria-live="polite">
      {list.map((t) => (
        <div key={t.id} role={t.tone === 'error' ? 'alert' : 'status'}
          className="pointer-events-auto flex w-full max-w-md animate-fade-up items-center gap-3 rounded-md border border-line bg-surface-2 px-4 py-3 text-sm shadow-[var(--shadow-pop)]">
          <Icon name={icons[t.tone]} className={t.tone === 'error' ? 'text-danger' : 'text-accent-text'} />
          <span className="flex-1">{t.message}</span>
          {t.action && <button className="font-medium text-accent-text hover:underline" onClick={() => { t.action!.onClick(); dismiss(t.id); }}>{t.action.label}</button>}
          <button aria-label="Dismiss" className="text-muted hover:text-ink" onClick={() => dismiss(t.id)}><Icon name="x" size={16} /></button>
        </div>
      ))}
    </div>
  );
}
