import { useRef, type KeyboardEvent } from 'react';
import { cn } from '@/lib/cn';

export interface TabItem<T extends string> { id: T; label: string; count?: number }

/** WAI-ARIA tabs: arrow keys move, Home/End jump. Underline slides between tabs. */
export function Tabs<T extends string>({ items, value, onChange, label, idBase }: { items: TabItem<T>[]; value: T; onChange: (v: T) => void; label: string; idBase: string }) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const idx = items.findIndex((i) => i.id === value);
  const onKey = (e: KeyboardEvent) => {
    let n = idx;
    if (e.key === 'ArrowRight') n = (idx + 1) % items.length;
    else if (e.key === 'ArrowLeft') n = (idx - 1 + items.length) % items.length;
    else if (e.key === 'Home') n = 0;
    else if (e.key === 'End') n = items.length - 1;
    else return;
    e.preventDefault();
    onChange(items[n].id);
    refs.current[n]?.focus();
  };
  return (
    <div role="tablist" aria-label={label} className="flex gap-6 overflow-x-auto border-b border-line" onKeyDown={onKey}>
      {items.map((t, i) => {
        const selected = t.id === value;
        return (
          <button key={t.id} ref={(el) => (refs.current[i] = el)} role="tab" id={`${idBase}-tab-${t.id}`} aria-controls={`${idBase}-panel-${t.id}`}
            aria-selected={selected} tabIndex={selected ? 0 : -1} onClick={() => onChange(t.id)}
            className={cn('relative -mb-px flex h-11 shrink-0 items-center gap-2 text-sm font-medium transition-colors duration-fast',
              selected ? 'text-ink' : 'text-muted hover:text-ink')}>
            {t.label}
            {t.count !== undefined && t.count > 0 && <span className="tnum rounded-full bg-surface-2 px-1.5 text-xs text-muted">{t.count}</span>}
            <span className={cn('absolute inset-x-0 bottom-0 h-0.5 origin-left rounded-full bg-accent transition-transform duration-slow ease-out', selected ? 'scale-x-100' : 'scale-x-0')} aria-hidden />
          </button>
        );
      })}
    </div>
  );
}

export function TabPanel({ idBase, id, children }: { idBase: string; id: string; children: React.ReactNode }) {
  return <div role="tabpanel" id={`${idBase}-panel-${id}`} aria-labelledby={`${idBase}-tab-${id}`} tabIndex={0} className="animate-fade-up outline-none">{children}</div>;
}

/** Compact pill switcher for 2–3 options (e.g. share level). */
export function Segmented<T extends string>({ options, value, onChange, label }: { options: { id: T; label: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-md border border-line bg-surface p-1">
      {options.map((o) => (
        <button key={o.id} role="radio" aria-checked={o.id === value} onClick={() => onChange(o.id)}
          className={cn('h-8 rounded-sm px-3 text-sm transition duration-fast', o.id === value ? 'bg-surface-2 text-ink shadow-sm' : 'text-muted hover:text-ink')}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
