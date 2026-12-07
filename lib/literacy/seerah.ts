/**
 * The Seerah timeline: the seeded milestones (data/seerah-milestones.json,
 * titles and order only) with the reader's own events placed among them, and
 * the drills that ask for it back.
 *
 * Order is explicit, never worked out from years: a milestone's place is its
 * place in the file, and an event the reader adds sits after the one they
 * added it beneath. Years are optional, may be approximate, and are shown,
 * not sorted on, so uncertain chronology never reorders anything.
 */

import raw from "@/data/seerah-milestones.json";

export interface Period { id: string; title: string; group: string }
export interface Milestone { id: string; period: string; title: string; ce?: number; ah?: number; approx?: boolean }

const doc = raw as unknown as { periods: Period[]; milestones: Milestone[] };
export const PERIODS: Period[] = doc.periods;
export const MILESTONES: Milestone[] = doc.milestones;

/** A place on the timeline, milestone or the reader's own. */
export interface TimelineEvent {
  ref: string;          // seerah:<id> or own:<uuid>
  period: string;
  title: string;
  own: boolean;
  ce?: number | null; ah?: number | null; approx?: boolean;
}

/** An event the reader added: where it goes and what it is. */
export interface OwnEvent {
  ref: string; title: string; period: string;
  /** The ref it was added beneath, or null for the top of its period. */
  after: string | null;
  createdAt: number;
  ce?: number | null; ah?: number | null; approx?: boolean;
}

export const milestoneRef = (id: string) => `seerah:${id}`;

/**
 * Every event in order. Own events go after the event they were added
 * beneath (and after any own events already there), and an own event whose
 * anchor has gone falls to the end of its period rather than disappearing.
 */
export function ordered(own: OwnEvent[]): TimelineEvent[] {
  const out: TimelineEvent[] = [];
  const byAfter = new Map<string, OwnEvent[]>();
  const known = new Set<string>([...MILESTONES.map((m) => milestoneRef(m.id)), ...own.map((o) => o.ref)]);
  const orphans = new Map<string, OwnEvent[]>();
  for (const o of [...own].sort((a, b) => a.createdAt - b.createdAt)) {
    const anchor = o.after && known.has(o.after) ? o.after : null;
    if (anchor) byAfter.set(anchor, [...(byAfter.get(anchor) ?? []), o]);
    else orphans.set(o.period, [...(orphans.get(o.period) ?? []), o]);
  }
  const emit = (e: TimelineEvent) => {
    out.push(e);
    for (const o of byAfter.get(e.ref) ?? []) emit({ ref: o.ref, period: o.period, title: o.title, own: true, ce: o.ce, ah: o.ah, approx: o.approx });
  };
  for (const p of PERIODS) {
    for (const m of MILESTONES.filter((x) => x.period === p.id)) {
      emit({ ref: milestoneRef(m.id), period: p.id, title: m.title, own: false, ce: m.ce ?? null, ah: m.ah ?? null, approx: m.approx });
    }
    for (const o of orphans.get(p.id) ?? []) emit({ ref: o.ref, period: o.period, title: o.title, own: true, ce: o.ce, ah: o.ah, approx: o.approx });
  }
  return out;
}

/** "622", "c. 570", "2 AH", "622 · 1 AH", or "". */
export function yearLabel(e: { ce?: number | null; ah?: number | null; approx?: boolean }): string {
  const parts = [e.ce ? `${e.approx ? "c. " : ""}${e.ce}` : "", e.ah ? `${!e.ce && e.approx ? "c. " : ""}${e.ah} AH` : ""].filter(Boolean);
  return parts.join(" · ");
}

/** The event before this one, for "what came after …?". */
export function previous(events: TimelineEvent[], ref: string): TimelineEvent | null {
  const i = events.findIndex((e) => e.ref === ref);
  return i > 0 ? events[i - 1] : null;
}

/** A seeded random number generator, so a drill can be rebuilt from its seed. */
export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 1_000_000) / 1_000_000; };
}

/** Put-in-order: `n` events from one stretch of the timeline, in their true order. */
export function sequenceDrill(events: TimelineEvent[], n: number, seed: number, within?: string[]): TimelineEvent[] {
  const pool = within ? events.filter((e) => within.includes(e.ref)) : events;
  if (pool.length <= n) return pool.slice();
  const r = rng(seed);
  // A window a little wider than n, so the events are related but not adjacent every time.
  const width = Math.min(pool.length, n + 3);
  const start = Math.floor(r() * (pool.length - width + 1));
  const window = pool.slice(start, start + width);
  const pick = new Set<number>();
  while (pick.size < n) pick.add(Math.floor(r() * window.length));
  return [...pick].sort((a, b) => a - b).map((i) => window[i]);
}

/** Shuffle for display, never returning the true order unchanged. */
export function shuffled<T>(items: T[], seed: number): T[] {
  if (items.length < 2) return items.slice();
  const r = rng(seed + 7);
  for (let tries = 0; tries < 8; tries++) {
    const a = items.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    if (a.some((x, i) => x !== items[i])) return a;
  }
  return [...items.slice(1), items[0]];
}

/** How a tapped order compares: which neighbouring pairs were right, and the whole. */
export function checkOrder(truth: string[], answer: string[]): { pairsRight: Set<string>; allRight: boolean } {
  const pos = new Map(truth.map((r, i) => [r, i]));
  const pairsRight = new Set<string>();
  for (let i = 0; i + 1 < answer.length; i++) {
    if ((pos.get(answer[i + 1]) ?? -1) === (pos.get(answer[i]) ?? -9) + 1) { pairsRight.add(answer[i]); pairsRight.add(answer[i + 1]); }
  }
  return { pairsRight, allRight: truth.length === answer.length && truth.every((r, i) => answer[i] === r) };
}

/** The events of a stretch, from one event to another inclusive, in order. */
export function span(events: TimelineEvent[], from: string, to: string): TimelineEvent[] {
  const a = events.findIndex((e) => e.ref === from), b = events.findIndex((e) => e.ref === to);
  if (a < 0 || b < 0) return [];
  return events.slice(Math.min(a, b), Math.max(a, b) + 1);
}

/** A stretch to narrate: 4 to 7 consecutive events, inside one group of periods. */
export function narrativeSpan(events: TimelineEvent[], seed: number): { from: TimelineEvent; to: TimelineEvent } | null {
  if (events.length < 3) return null;
  const r = rng(seed);
  const len = Math.min(events.length, 4 + Math.floor(r() * 4));
  const start = Math.floor(r() * (events.length - len + 1));
  return { from: events[start], to: events[start + len - 1] };
}
