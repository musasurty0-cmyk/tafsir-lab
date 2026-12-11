/**
 * Pure statistics: Qur'an vocabulary coverage (spec §14, decision D4), streaks
 * and day arithmetic (D8). Every screen that shows one of these numbers calls
 * these functions through the same service, so they can never disagree.
 */

// ── Qur'an coverage ────────────────────────────────────────────────────────

export type Kind = "N" | "V" | "P";
/** unit key "<root>|<lemma>" → [occurrences, kind] */
export type UnitTable = Record<string, [number, Kind]>;

export interface Coverage {
  /** false = the corpus table is missing: show "Coverage unavailable", never 0 */
  available: boolean;
  weighted: number;               // % of all word occurrences, one decimal
  distinct: { known: number; total: number; pct: number };
  byKind: Record<Kind, { known: number; total: number; pct: number }>;
  occurrences: { known: number; total: number };
}

const pct = (a: number, b: number) => (b > 0 ? Math.min(100, Math.round((1000 * a) / b) / 10) : 0);

export function coverage(units: UnitTable | null, known: Iterable<string>): Coverage {
  const empty = { known: 0, total: 0, pct: 0 };
  if (!units || !Object.keys(units).length) {
    return { available: false, weighted: 0, distinct: empty, byKind: { N: empty, V: empty, P: empty }, occurrences: { known: 0, total: 0 } };
  }
  const k = new Set<string>();
  for (const key of known) if (units[key]) k.add(key); // count each unit once, only if it is in the corpus
  let occTotal = 0, occKnown = 0;
  const kinds: Record<Kind, { known: number; total: number }> = { N: { known: 0, total: 0 }, V: { known: 0, total: 0 }, P: { known: 0, total: 0 } };
  for (const [key, [freq, kind]] of Object.entries(units)) {
    occTotal += freq;
    kinds[kind].total++;
    if (k.has(key)) { occKnown += freq; kinds[kind].known++; }
  }
  const total = Object.keys(units).length;
  return {
    available: true,
    weighted: pct(occKnown, occTotal),
    distinct: { known: k.size, total, pct: pct(k.size, total) },
    byKind: {
      N: { ...kinds.N, pct: pct(kinds.N.known, kinds.N.total) },
      V: { ...kinds.V, pct: pct(kinds.V.known, kinds.V.total) },
      P: { ...kinds.P, pct: pct(kinds.P.known, kinds.P.total) },
    },
    occurrences: { known: occKnown, total: occTotal },
  };
}

// ── Dates ──────────────────────────────────────────────────────────────────

/** The learner's calendar date (YYYY-MM-DD) at an instant, in an IANA zone. */
export function localDate(at: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
  } catch {
    return at.toISOString().slice(0, 10);
  }
}

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export const weekdayLetter = (date: string) => "SMTWTFS"[new Date(`${date}T12:00:00Z`).getUTCDay()];

export function isValidZone(tz: string): boolean {
  try { new Intl.DateTimeFormat("en", { timeZone: tz }); return true; } catch { return false; }
}

// ── Streak ─────────────────────────────────────────────────────────────────

export interface Streak { current: number; best: number; today: boolean; firstDay: boolean }

/**
 * `dates` are the local dates with a qualifying activity. If today has none yet
 * but yesterday does, the streak still stands (through yesterday) and the app
 * prompts for today; a whole missed day resets it.
 */
export function streak(dates: Iterable<string>, today: string): Streak {
  const set = new Set(dates);
  const has = (d: string) => set.has(d);
  let current = 0;
  let d = has(today) ? today : addDays(today, -1);
  while (has(d)) { current++; d = addDays(d, -1); }
  let best = 0;
  for (const x of [...set].sort()) {
    if (has(addDays(x, -1))) continue; // not the start of a run
    let n = 0, y = x;
    while (has(y)) { n++; y = addDays(y, 1); }
    best = Math.max(best, n);
  }
  return { current, best, today: has(today), firstDay: set.size === 1 && has(today) };
}

/** The last `n` days ending today, oldest first. */
export function lastDays(today: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => addDays(today, i - n + 1));
}
