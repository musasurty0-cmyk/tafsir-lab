/**
 * The day's review, in the order that matters most, sized to the reader's
 * time rather than to everything that happens to be due.
 *
 *   1  memorisation at risk     a wording card once known, now missed or overdue
 *   2  recently acquired        new cards, and cards first right in the last two weeks
 *   3  due recall               everything else that is due
 *   4  established maintenance  due cards already established
 *
 * Unused time flows down the list. The session itself stops when the time is
 * up; whatever is left keeps its place for tomorrow, still in this order.
 */

import { WORDING, isEstablished, type CardKind, type CardState } from "./levels";

export interface QueueCard extends CardState {
  id: string;
  kind: CardKind;
  due: number;
}

const DAY = 86_400_000;

/** Rough seconds an answer takes, for filling the time budget. */
export const SECONDS: Record<CardKind, number> = {
  recognise: 12, meaning: 30, topic: 40, complete: 45, recite_topic: 60, recite_number: 60, recall: 45,
  event_what: 30, event_next: 15, event_context: 40, person_who: 20, person_name: 15,
  surah_purpose: 30, surah_explain: 150, surah_passage: 40, topic_what: 40, topic_ayat: 60,
  narrative_where: 40, narrative_telling: 50,
  topic_open: 60, topic_cross: 60, topic_all: 120, topic_multi: 90, situation_recall: 50, rediscover: 12,
};

/** Rediscovery (priority 5): at most this many a session, and only in time left over. */
export const REDISCOVER_PER_SESSION = 2;

/** Whether the queue leaves time for rediscovery, by the same estimate it was filled with. */
export function timeLeft(queue: QueueCard[], minutes: number): number {
  return minutes * 60 - queue.reduce((s, c) => s + SECONDS[c.kind], 0);
}

export function priority(c: QueueCard, now: number): 1 | 2 | 3 | 4 {
  if (WORDING.has(c.kind) && c.successes > 0 && (c.consecutiveLapses > 0 || now - c.due > DAY)) return 1;
  if (c.box === 0 || (c.firstSuccessAt != null && now - c.firstSuccessAt < 14 * DAY)) return 2;
  if (isEstablished(c)) return 4;
  return 3;
}

/**
 * The cards for one session, most important first, until roughly `minutes`
 * of answering (with a margin, since the session stops on the clock, not on
 * this estimate). New cards are capped per session so a fresh collection does
 * not bury what is already being learnt.
 */
export function buildQueue(
  cards: QueueCard[], now: number, opts: { minutes: number; maxNew: number },
): QueueCard[] {
  const due = cards.filter((c) => c.box === 0 || c.due <= now);
  const ordered = due
    .map((c) => ({ c, p: priority(c, now) }))
    .sort((a, b) => a.p - b.p || (a.c.box === 0 ? 1 : 0) - (b.c.box === 0 ? 1 : 0) || a.c.due - b.c.due || a.c.id.localeCompare(b.c.id));
  const out: QueueCard[] = [];
  let seconds = 0, fresh = 0;
  const limit = opts.minutes * 60 * 1.5;
  for (const { c } of ordered) {
    if (c.box === 0) { if (fresh >= opts.maxNew) continue; fresh++; }
    out.push(c);
    seconds += SECONDS[c.kind];
    if (seconds >= limit) break;
  }
  return out;
}

/** How many cards are waiting today, for "Review · N". New cards count up to the cap. */
export function dueCount(cards: QueueCard[], now: number, maxNew: number): number {
  let due = 0, fresh = 0;
  for (const c of cards) {
    if (c.box === 0) { if (fresh < maxNew) fresh++; }
    else if (c.due <= now) due++;
  }
  return due + fresh;
}
