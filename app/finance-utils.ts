export type Entry = { id: string; date: string; kind: "expense" | "loan"; description: string; category: string; borrower: string | null; amountCents: number; settled: number; /** Loans only: when it should be repaid. */ dueDate?: string; source?: { currency: "USD" | "EUR" | "JPY" | "SGD" | "AUD"; amountCents: number; rate: number }; icon?: string };
export type GroupShare = { id: string; splitId: string; name: string; amountCents: number; paid: number };
export type GroupSplit = { id: string; date: string; title: string; totalCents: number; payer: string; shares: GroupShare[] };
export type Bill = { id: string; name: string; amountCents: number; dueDate: string; paid: number };
export type Goal = { id: string; name: string; targetCents: number; savedCents: number; dueDate?: string; icon?: string; /** Where the money is kept: a key from banks.tsx. */ bank?: string; /** Interest in percent per year, before tax. */ rate?: number };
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
/** "Jan 5", or "Jan 5, 2027" when it is not this year. */
export function shortDate(date: string, today = todayInManila()) {
  return dayLabel(date, { month: "short", day: "numeric", ...(date.slice(0, 4) === today.slice(0, 4) ? {} : { year: "numeric" }) });
}
/** Whole days from today: 0 is today, negative is past. */
export const daysUntil = (date: string, today = todayInManila()) => Math.round((Date.parse(date) - Date.parse(today)) / 86400000);
/** "4 days left", "due today" or "3 days overdue". */
export function timeLeft(date: string, today = todayInManila()) {
  const days = daysUntil(date, today), count = Math.abs(days), unit = count === 1 ? "day" : "days";
  return days === 0 ? "due today" : days > 0 ? `${count} ${unit} left` : `${count} ${unit} overdue`;
}
/** Banks keep 20% of the interest on peso deposits as final tax (National Internal Revenue Code, unchanged by CMEPA in July 2025). */
const interestTax = 0.2;
/** Estimated simple interest on today's balance after tax, in centavos that are not rounded yet. `rate` is percent per year. */
export function earnings(savedCents: number, rate: number) {
  const year = savedCents * rate / 100 * (1 - interestTax);
  return { day: year / 365, year };
}
/** Like `money`, but never shows a real amount as zero. */
export const pesos = (cents: number) => cents > 0 && cents < 1 ? "under ₱0.01" : money(Math.round(cents));
/** A goal's due date and the time left, such as "Due Feb 14, 2027 · 47 days left". No countdown once the goal is reached. */
export function goalDue(goal: Goal, today = todayInManila()) {
  if (!goal.dueDate) return null;
  const date = `Due ${dayLabel(goal.dueDate, { month: "short", day: "numeric", year: "numeric" })}`;
  if (goal.savedCents >= goal.targetCents) return { date, left: "", late: false };
  return { date, left: timeLeft(goal.dueDate, today), late: goal.dueDate < today };
}
