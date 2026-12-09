/**
 * Flashcards: FSRS scheduling (ts-fsrs, a maintained implementation, not one
 * of our own), the strict HTML allowlist cards are kept in, and the pieces
 * an Anki import needs (cloze rendering, carrying over scheduling).
 *
 * Remembering a card is not mastering an objective: card reviews never
 * become objective evidence.
 */

import { createEmptyCard, fsrs, generatorParameters, Rating, State, type Card as FsrsCard, type Grade } from "ts-fsrs";

export const RETENTION = 0.9;
/** New cards introduced per day, so an import never becomes a wall. */
export const NEW_PER_DAY = 20;

export interface CardState {
  due: Date; stability: number; difficulty: number; scheduledDays: number;
  learningSteps: number; reps: number; lapses: number; state: number; lastReview: Date | null;
}

const scheduler = fsrs(generatorParameters({ request_retention: RETENTION, enable_fuzz: true }));

function toFsrs(c: CardState): FsrsCard {
  return {
    due: c.due, stability: c.stability, difficulty: c.difficulty, elapsed_days: 0, scheduled_days: c.scheduledDays,
    learning_steps: c.learningSteps, reps: c.reps, lapses: c.lapses, state: c.state as State, last_review: c.lastReview ?? undefined,
  };
}
function fromFsrs(c: FsrsCard): CardState {
  return {
    due: c.due, stability: c.stability, difficulty: c.difficulty, scheduledDays: c.scheduled_days,
    learningSteps: c.learning_steps, reps: c.reps, lapses: c.lapses, state: c.state, lastReview: c.last_review ?? null,
  };
}

export function newState(now = new Date()): CardState { return fromFsrs(createEmptyCard(now)); }

export type Grade4 = 1 | 2 | 3 | 4;
export function review(c: CardState, rating: Grade4, now = new Date()): CardState {
  return fromFsrs(scheduler.next(toFsrs(c), now, rating as Grade).card);
}

/** "1m", "10m", "3d", "2mo": when each answer would bring the card back. */
export function intervals(c: CardState, now = new Date()): Record<Grade4, string> {
  const all = scheduler.repeat(toFsrs(c), now);
  const out = {} as Record<Grade4, string>;
  for (const g of [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy] as const) out[g as Grade4] = span(all[g].card.due.getTime() - now.getTime());
  return out;
}
function span(ms: number): string {
  const m = Math.max(1, Math.round(ms / 60_000));
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.round(h / 24);
  if (d < 31) return `${d}d`;
  const mo = Math.round(d / 30);
  return mo < 12 ? `${mo}mo` : `${(d / 365).toFixed(1)}y`;
}

/* ── HTML: an allowlist, never a blocklist ── */

const TAGS = new Set(["b", "strong", "i", "em", "u", "s", "sub", "sup", "br", "p", "div", "span", "ul", "ol", "li",
  "table", "thead", "tbody", "tr", "td", "th", "hr", "code", "pre", "img", "small", "big", "font", "blockquote", "h1", "h2", "h3", "h4"]);
const DROP_WITH_CONTENT = /<\s*(script|style|iframe|object|embed|svg|math|template|noscript|textarea|select|button|form)\b[\s\S]*?<\s*\/\s*\1\s*>/gi;
const IMG_SRC = /^data:image\/(png|jpe?g|gif|webp);base64,[a-z0-9+/=\s]+$/i;

/** Keep formatting and inline images; drop everything that could run or load. */
export function sanitizeCard(html: string): string {
  return html
    .replace(DROP_WITH_CONTENT, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<\s*(\/?)\s*([a-z0-9]+)([^>]*)>/gi, (_m, close: string, tag: string, attrs: string) => {
      const t = tag.toLowerCase();
      if (!TAGS.has(t)) return "";
      if (close) return t === "br" || t === "img" || t === "hr" ? "" : `</${t === "font" ? "span" : t}>`;
      if (t === "img") {
        const src = /\ssrc\s*=\s*("([^"]*)"|'([^']*)')/i.exec(attrs);
        const v = src ? (src[2] ?? src[3] ?? "") : "";
        return IMG_SRC.test(v) ? `<img src="${v.replace(/\s/g, "")}" alt="">` : "";
      }
      if (t === "td" || t === "th") {
        const span = /\s(colspan|rowspan)\s*=\s*["']?(\d{1,2})/gi;
        let keep = "", m: RegExpExecArray | null;
        while ((m = span.exec(attrs))) keep += ` ${m[1].toLowerCase()}="${m[2]}"`;
        return `<${t}${keep}>`;
      }
      return `<${t === "font" ? "span" : t}>`;
    })
    .trim();
}

/** Plain text of a card, for search and duplicate checks. */
export function cardText(html: string): string {
  return html.replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();
}

/** Text typed into the app's own card form: escaped, with line breaks kept. */
export function fromPlain(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\r?\n/g, "<br>").trim();
}

/* ── Anki ── */

/** A cloze note's card number `ord` (0-based), front or back. */
export function cloze(text: string, ord: number, side: "front" | "back"): string {
  const n = ord + 1;
  return text.replace(/\{\{c(\d+)::([\s\S]*?)(?:::([\s\S]*?))?\}\}/g, (_m, k: string, answer: string, hint?: string) => {
    if (Number(k) !== n) return answer;
    return side === "front" ? `<b>[${hint ? hint : "…"}]</b>` : `<b>${answer}</b>`;
  });
}

/** How many cards a cloze note makes: one per distinct cN. */
export function clozeCount(text: string): number {
  const seen = new Set<number>();
  for (const m of text.matchAll(/\{\{c(\d+)::/g)) seen.add(Number(m[1]));
  return seen.size;
}

/**
 * Carry an Anki card's scheduling across. Anki's own FSRS memory state is
 * used when the deck had FSRS on; otherwise the SM-2 interval stands in for
 * stability and the ease for difficulty (documented approximations, not
 * exact). New cards stay new; suspended stay suspended.
 */
export function fromAnki(a: { type: number; queue: number; ivl: number; factor: number; reps: number; lapses: number; due: number; data?: string },
                         collectionCreated: number, now = new Date()): CardState & { suspended: boolean } {
  const suspended = a.queue === -1;
  if (a.type === 0) return { ...newState(now), suspended };
  let s = Math.max(0.5, a.ivl), d = 5;
  try {
    const j = a.data ? JSON.parse(a.data) as { s?: number; d?: number } : {};
    if (typeof j.s === "number") s = j.s;
    if (typeof j.d === "number") d = j.d;
    else if (a.factor) d = Math.min(10, Math.max(1, 11 - (a.factor / 1000) * 3));
  } catch { /* plain SM-2 card */ }
  let due: Date;
  if (a.type === 2) due = new Date((collectionCreated + a.due * 86_400) * 1000); // review: days since the collection began
  else due = a.due > 1e9 ? new Date(a.due * 1000) : now;                          // learning: a timestamp
  if (!Number.isFinite(due.getTime())) due = now;
  const state = a.type === 1 ? State.Learning : a.type === 3 ? State.Relearning : State.Review;
  return {
    due, stability: s, difficulty: d, scheduledDays: Math.max(0, a.ivl), learningSteps: 0,
    reps: a.reps, lapses: a.lapses, state, lastReview: a.type === 2 ? new Date(due.getTime() - a.ivl * 86_400_000) : now, suspended,
  };
}
