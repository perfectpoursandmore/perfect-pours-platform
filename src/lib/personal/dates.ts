import { addDays, dayOfWeek, todayDateString, zonedTimeToIso } from "@/lib/calendar-dates";

// Date helpers for the personal planner. Every date is a "YYYY-MM-DD"
// string in Eastern time, same as the rest of the app.

export const TZ = "America/New_York";

export { addDays, todayDateString };

/** The Eastern calendar date an instant falls on. */
export function easternDate(iso: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(iso));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** Midnight at the start of `day` (Eastern), as an ISO instant. */
export function startOfDayIso(day: string): string {
  return zonedTimeToIso(day, "00:00")!;
}

/** Monday of the week `day` is in. */
export function weekStart(day: string): string {
  const dow = dayOfWeek(day); // 0 = Sunday
  return addDays(day, dow === 0 ? -6 : 1 - dow);
}

export function weekDays(day: string): string[] {
  const start = weekStart(day);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function monthKey(day: string): string {
  return day.slice(0, 7);
}

export function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function daysInMonth(month: string): number {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** Mon-to-Sun weeks covering the month (leading/trailing days from neighbors). */
export function monthGrid(month: string): string[] {
  const first = `${month}-01`;
  const last = `${month}-${String(daysInMonth(month)).padStart(2, "0")}`;
  const start = weekStart(first);
  const end = addDays(weekStart(last), 6);
  const out: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) out.push(d);
  return out;
}

function fmt(day: string, opts: Intl.DateTimeFormatOptions): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { ...opts, timeZone: "UTC" });
}
export const label = {
  weekday: (d: string) => fmt(d, { weekday: "long" }),
  dow: (d: string) => fmt(d, { weekday: "short" }),
  dayNum: (d: string) => String(Number(d.slice(8, 10))),
  short: (d: string) => fmt(d, { month: "short", day: "numeric" }),
  long: (d: string) => fmt(d, { weekday: "long", month: "long", day: "numeric" }),
  month: (m: string) => fmt(`${m}-01`, { month: "long", year: "numeric" }),
};

/** "9:30 AM" from a "HH:MM[:SS]" time. */
export function timeLabel(t: string | null | undefined): string {
  if (!t) return "";
  const [h, m] = t.split(":").map(Number);
  const ampm = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return m ? `${h12}:${String(m).padStart(2, "0")} ${ampm}` : `${h12} ${ampm}`;
}

/** Whole days from `from` to `to` (both "YYYY-MM-DD"). */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);
}

/** Next date a repeating job is due after being done on `done`. */
export function nextDue(done: string, everyN: number, unit: string): string {
  if (unit === "day") return addDays(done, everyN);
  if (unit === "week") return addDays(done, everyN * 7);
  const [y, m, d] = done.split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1 + everyN, 1));
  const ym = `${target.getUTCFullYear()}-${String(target.getUTCMonth() + 1).padStart(2, "0")}`;
  return `${ym}-${String(Math.min(d, daysInMonth(ym))).padStart(2, "0")}`;
}

/** The next time a date lands on or after `from` (birthdays repeat every year). */
export function nextOccurrence(day: string, yearly: boolean, from: string): string {
  if (!yearly) return day;
  const y = Number(from.slice(0, 4));
  for (const year of [y, y + 1]) {
    const md = day.slice(5);
    const ym = `${year}-${md.slice(0, 2)}`;
    const dd = Math.min(Number(md.slice(3)), daysInMonth(ym));
    const candidate = `${ym}-${String(dd).padStart(2, "0")}`;
    if (candidate >= from) return candidate;
  }
  return day;
}

/** The date a monthly bill (due on day N) falls in a given month. */
export function billDate(month: string, dueDay: number): string {
  return `${month}-${String(Math.min(dueDay, daysInMonth(month))).padStart(2, "0")}`;
}

export function everyLabel(n: number, unit: string): string {
  if (n === 1) return unit === "day" ? "Every day" : unit === "week" ? "Every week" : "Every month";
  if (unit === "week" && n === 2) return "Every 2 weeks";
  return `Every ${n} ${unit}s`;
}

export function money(n: number | string | null | undefined): string {
  const v = Number(n ?? 0);
  return v.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: v % 1 ? 2 : 0 });
}
