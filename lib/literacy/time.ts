/**
 * Days and weeks for the Islamic literacy workspace, counted in the plan's
 * own IANA time zone rather than from a browser's UTC offset, so a day stays
 * the same day across the clocks changing and on a server in another zone.
 */

const DAY = 86_400_000;

/** "2026-12-06" for an instant, in `tz`. */
export function dayKey(at: Date, tz: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" })
    .formatToParts(at);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** Whole days from one day key to another (calendar days, never hours / 24). */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY);
}

export function addDays(key: string, n: number): string {
  return new Date(Date.parse(`${key}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
}

/** The Monday on or before a day key. */
export function mondayOf(key: string): string {
  const dow = new Date(`${key}T00:00:00Z`).getUTCDay(); // 0 Sunday … 6 Saturday
  return addDays(key, -((dow + 6) % 7));
}

/** Week number of the plan (1 is the week starting on startDate), or null
 *  before the plan starts or when it has no start date. */
export function planWeek(startDate: string | null, today: string): number | null {
  if (!startDate) return null;
  const d = daysBetween(startDate, today);
  return d < 0 ? null : Math.floor(d / 7) + 1;
}

/** The days of the plan week holding `today`: [first, last] as day keys.
 *  Weeks run from the start date's weekday; with no start date, Monday. */
export function weekRange(startDate: string | null, today: string): [string, string] {
  const first = startDate && daysBetween(startDate, today) >= 0
    ? addDays(startDate, Math.floor(daysBetween(startDate, today) / 7) * 7)
    : mondayOf(today);
  return [first, addDays(first, 6)];
}

/** "Good morning" until noon, afternoon until six, evening after, in `tz`. */
export function greeting(at: Date, tz: string): string {
  const h = Number(new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", hour12: false }).format(at)) % 24;
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

/** Morning adhkār from dawn until ʿaṣr, evening after: a fixed 3 a.m. to 3 p.m. split
 *  is close enough for choosing which to offer, never for a ruling. */
export function adhkarTime(at: Date, tz: string): "morning" | "evening" {
  const h = Number(new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", hour12: false }).format(at)) % 24;
  return h >= 3 && h < 15 ? "morning" : "evening";
}

/** "2h 15m", "45m", "0m". */
export function formatMinutes(m: number): string {
  const h = Math.floor(m / 60), r = m % 60;
  return h ? (r ? `${h}h ${r}m` : `${h}h`) : `${r}m`;
}
