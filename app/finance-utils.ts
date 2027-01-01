export type Entry = { id: string; date: string; kind: "expense" | "loan"; description: string; category: string; borrower: string | null; amountCents: number; settled: number; source?: { currency: "USD" | "EUR" | "JPY" | "SGD" | "AUD"; amountCents: number; rate: number }; icon?: string };
export type GroupShare = { id: string; splitId: string; name: string; amountCents: number; paid: number };
export type GroupSplit = { id: string; date: string; title: string; totalCents: number; payer: string; shares: GroupShare[] };
export type Bill = { id: string; name: string; amountCents: number; dueDate: string; paid: number };
export type Goal = { id: string; name: string; targetCents: number; savedCents: number; dueDate?: string; icon?: string };
export const money = (cents: number) => new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" }).format(cents / 100);
export function addDays(date: string, count: number) {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + count);
  return value.toISOString().slice(0, 10);
}
export function todayInManila() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const part = (type: string) => parts.find(item => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}
export function currentWeekStart() {
  const today = todayInManila();
  return weekStartOf(today);
}
/** Weeks run Monday to Sunday. Returns the Monday on or before `date`. */
export function weekStartOf(date: string) {
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
  return addDays(date, -((weekday + 6) % 7));
}
/** First day of the month that month and year reports cover for a selected week. The current week uses
 *  today's month; any other week uses the month that holds most of its days (its Thursday). */
export function reportMonthStart(weekStart: string, today = todayInManila()) {
  const inWeek = today >= weekStart && today < addDays(weekStart, 7);
  return `${(inWeek ? today : addDays(weekStart, 3)).slice(0, 7)}-01`;
}
export const isWeekStart = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay() === 1;
export function monthLabel(start: string) {
  return dayLabel(start, { month: "long", year: "numeric" });
}
export const weekDays = (start: string) => Array.from({ length: 7 }, (_, i) => addDays(start, i));
export function dayLabel(date: string, options: Intl.DateTimeFormatOptions = { weekday: "short", month: "short", day: "numeric" }) {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-PH", { ...options, timeZone: "UTC" });
}
export function weekLabel(start: string) {
  const end = addDays(start, 6);
  const first = dayLabel(start, { month: "short", day: "numeric" });
  const last = start.slice(0, 7) === end.slice(0, 7)
    ? `${Number(end.slice(8, 10))}, ${end.slice(0, 4)}`
    : dayLabel(end, { month: "short", day: "numeric", year: "numeric" });
  return `${first} – ${last}`;
}
/** A goal's due date and the time left, such as "Due Feb 14, 2027 · 47 days left". No countdown once the goal is reached. */
export function goalDue(goal: Goal, today = todayInManila()) {
  if (!goal.dueDate) return null;
  const date = `Due ${dayLabel(goal.dueDate, { month: "short", day: "numeric", year: "numeric" })}`;
  if (goal.savedCents >= goal.targetCents) return { date, left: "", late: false };
  const days = Math.round((Date.parse(goal.dueDate) - Date.parse(today)) / 86400000), count = Math.abs(days);
  const unit = count === 1 ? "day" : "days";
  return { date, left: days === 0 ? "due today" : days > 0 ? `${count} ${unit} left` : `${count} ${unit} overdue`, late: days < 0 };
}
