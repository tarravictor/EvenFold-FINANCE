"use client";

import { useEffect, useRef, useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarDays, ChevronLeft, ChevronRight } from "@/components/icons";
import { addDays, dayLabel, monthLabel, todayInManila, weekDays, weekStartOf } from "./finance-utils";

type Props = {
  /** Read out with the chosen date, and used as the calendar's name. */
  label: string;
  value: string;
  onChange: (day: string) => void;
  min?: string;
  max?: string;
  /** The date can be left empty. */
  optional?: boolean;
};

const fullDate = (day: string) => dayLabel(day, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
const monthOf = (day: string) => `${day.slice(0, 7)}-01`;
/** Same day in another month, or that month's last day when it is shorter. */
function addMonths(day: string, count: number) {
  const [year, month, date] = day.split("-").map(Number);
  const last = new Date(Date.UTC(year, month + count, 0, 12));
  return `${last.toISOString().slice(0, 7)}-${String(Math.min(date, last.getUTCDate())).padStart(2, "0")}`;
}

/** A button that opens a month calendar. Weeks run Monday to Sunday, like the rest of the app. */
export function DateField({ label, value, onChange, min, max, optional }: Props) {
  const [open, setOpen] = useState(false);
  const today = todayInManila();
  const pick = (day: string) => { onChange(day); setOpen(false); };
  return <Popover modal open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild>
      <button type="button" className="date-field" data-empty={!value || undefined} aria-label={`${label}: ${value ? fullDate(value) : "not set"}`}>
        <span>{value ? dayLabel(value, value.slice(0, 4) === today.slice(0, 4) ? undefined : { month: "short", day: "numeric", year: "numeric" }) : "Pick a date"}</span>
        <CalendarDays size={18}/>
      </button>
    </PopoverTrigger>
    <PopoverContent className="date-pop" align="end" sideOffset={8} collisionPadding={12} aria-label={`Choose ${label.toLowerCase()}`} onOpenAutoFocus={event => { event.preventDefault(); (event.currentTarget as HTMLElement).querySelector<HTMLButtonElement>('[data-day][tabindex="0"]')?.focus(); }}>
      <Month value={value} today={today} min={min} max={max} onPick={pick} onClear={optional && value ? () => pick("") : undefined}/>
    </PopoverContent>
  </Popover>;
}

function Month({ value, today, min, max, onPick, onClear }: { value: string; today: string; min?: string; max?: string; onPick: (day: string) => void; onClear?: () => void }) {
  // The one day that Tab reaches; arrow keys move it, and the month on screen is the month it is in.
  const [cursor, setCursor] = useState(value || today);
  const grid = useRef<HTMLTableElement>(null), moveFocus = useRef(false);
  const allowed = (day: string) => (!min || day >= min) && (!max || day <= max);
  const clamp = (day: string) => min && day < min ? min : max && day > max ? max : day;
  const month = monthOf(cursor), first = weekStartOf(month);
  useEffect(() => {
    if (moveFocus.current) grid.current?.querySelector<HTMLButtonElement>(`[data-day="${cursor}"]`)?.focus();
    moveFocus.current = false;
  }, [cursor]);
  function onKeyDown(event: React.KeyboardEvent) {
    const next: Record<string, () => string> = {
      ArrowLeft: () => addDays(cursor, -1), ArrowRight: () => addDays(cursor, 1), ArrowUp: () => addDays(cursor, -7), ArrowDown: () => addDays(cursor, 7),
      Home: () => weekStartOf(cursor), End: () => addDays(weekStartOf(cursor), 6), PageUp: () => addMonths(cursor, -1), PageDown: () => addMonths(cursor, 1),
    };
    if (!next[event.key]) return;
    event.preventDefault(); moveFocus.current = true; setCursor(clamp(next[event.key]()));
  }
  const following = addMonths(month, 1);
  return <>
    <div className="date-pop-head">
      <strong aria-live="polite">{monthLabel(month)}</strong>
      <button type="button" aria-label="Previous month" disabled={!!min && addDays(month, -1) < min} onClick={() => setCursor(clamp(addMonths(cursor, -1)))}><ChevronLeft size={18}/></button>
      <button type="button" aria-label="Next month" disabled={!!max && following > max} onClick={() => setCursor(clamp(addMonths(cursor, 1)))}><ChevronRight size={18}/></button>
    </div>
    <table ref={grid} role="grid" aria-label={monthLabel(month)} onKeyDown={onKeyDown}>
      <thead><tr>{weekDays(first).map(day => <th key={day} scope="col" abbr={dayLabel(day, { weekday: "long" })}>{dayLabel(day, { weekday: "short" }).slice(0, 2)}</th>)}</tr></thead>
      <tbody>{[0, 1, 2, 3, 4, 5].map(week => <tr key={week}>{weekDays(addDays(first, week * 7)).map(day => <td key={day} role="gridcell" aria-selected={day === value}>
        <button type="button" data-day={day} data-outside={monthOf(day) !== month || undefined} data-selected={day === value || undefined} aria-current={day === today ? "date" : undefined}
          tabIndex={day === cursor ? 0 : -1} disabled={!allowed(day)} aria-label={fullDate(day)} onClick={() => onPick(day)}>{Number(day.slice(8))}</button>
      </td>)}</tr>)}</tbody>
    </table>
    {(allowed(today) || onClear) && <div className="date-pop-foot">
      {onClear && <button type="button" onClick={onClear}>Clear</button>}
      {allowed(today) && <button type="button" onClick={() => onPick(today)}>Today</button>}
    </div>}
  </>;
}
