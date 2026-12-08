/**
 * What it means to know something, per subject, and the evidence for it.
 *
 * The reader chooses an INTENTION (how well they want to know a hadith or a
 * duʿāʾ). What they have DEMONSTRATED is worked out from their answers, never
 * set by hand, and the two are kept apart: wanting to memorise a hadith is
 * not having memorised it, and a placement ("I memorised this years ago") is
 * a starting point for the schedule, not evidence.
 *
 *   hadith   encountered → familiar → recall → memorised
 *   duʿāʾ    encountered → understood → memorised → practised
 *   Seerah   encountered → understood → recalled → contextualised
 *   person   encountered → recognised → recalled
 *   sūrah    overviewed → understood → explains it unaided
 *   theme    encountered → understood → finds the āyāt
 *   story    encountered → located → understood
 *
 * Nothing tests the wording of the reader's own notes: a Seerah card asks
 * what happened and why, and the reader's note is the reference they check
 * their answer against, not a text to recite.
 *
 * Each level is shown by cards of its own kind. A card is PASSED once it has
 * been answered right without a hint (a topic prompt twice, on different
 * days), and ESTABLISHED once it has been right three times across at least
 * three weeks. A single miss on an established card brings it back for
 * reinforcement without taking the level away; two misses in a row do.
 */

import { WAIT, TOP, nextBox, type Rating } from "@/lib/arabic/srs";

export type LitSubject = "hadith" | "dua" | "seerah" | "person" | "surah" | "topic" | "narrative";
export type CardKind =
  | "recognise"      // hadith: the Arabic, "do you know this?"
  | "meaning"        // the Arabic → its meaning
  | "topic"          // hadith: its subject → its substance
  | "complete"       // the opening words → the rest, word for word
  | "recite_topic"   // hadith: "recite the hadith on intentions"
  | "recite_number"  // hadith: "recite Nawawī 1"
  | "recall"         // duʿāʾ: its meaning → the Arabic
  | "event_what"     // Seerah: what happened at …?
  | "event_next"     // Seerah: what came after …?
  | "event_context"  // Seerah: why did it happen, and what followed?
  | "person_who"     // who was …?
  | "person_name"    // who was the Companion who … ?
  | "surah_purpose"  // the central purpose of Sūrat …?
  | "surah_explain"  // the two-minute drill: explain the sūrah unaided
  | "surah_passage"  // the place of āyāt x–y in their sūrah
  | "topic_what"     // what does the Qurʾān say about …?
  | "topic_ayat"     // which āyāt speak of …? (the Qurʾān, recalled from a theme)
  | "narrative_where"   // where does the Qurʾān tell the story of …?
  | "narrative_telling" // what does this sūrah's telling bring out?
  | "topic_open"     // what do you know about …? (any one thing linked counts)
  | "topic_cross"    // an āyah and a hadith about …
  | "topic_all"      // everything you hold on … (practise this topic)
  | "topic_multi"    // recall three things about … (practise this topic)
  | "situation_recall" // a situation: what applies?
  | "rediscover";    // a hadith read but not saved: do you still know it?

export const LEVELS: Record<LitSubject, readonly string[]> = {
  hadith: ["encountered", "familiar", "recall", "memorised"],
  dua:    ["encountered", "understood", "memorised", "practised"],
  seerah: ["encountered", "understood", "recalled", "contextualised"],
  person: ["encountered", "recognised", "recalled"],
  surah:  ["overviewed", "understood", "explains"],
  topic:  ["encountered", "understood", "retrieves"],
  narrative: ["encountered", "located", "understood"],
};

export const LEVEL_LABEL: Record<string, string> = {
  encountered: "Encountered", familiar: "Familiar", recall: "Can recall", memorised: "Memorised",
  understood: "Understood", practised: "Practised",
  recalled: "Recalled", contextualised: "In context", recognised: "Recognised",
  overviewed: "Overviewed", explains: "Explains it", retrieves: "Finds the āyāt", located: "Located",
};

/** The cards that show each level, cumulatively from the lowest. */
const CARDS: Record<LitSubject, Record<string, CardKind[]>> = {
  hadith: { familiar: ["recognise", "meaning"], recall: ["topic"], memorised: ["complete", "recite_topic", "recite_number"] },
  dua:    { understood: ["meaning"], memorised: ["complete", "recall"] },
  seerah: { understood: ["event_what"], recalled: ["event_next"], contextualised: ["event_context"] },
  person: { recognised: ["person_who"], recalled: ["person_name"] },
  surah:  { understood: ["surah_purpose"], explains: ["surah_explain"] },
  topic:  { understood: ["topic_what"], retrieves: ["topic_ayat"] },
  narrative: { located: ["narrative_where"], understood: ["narrative_telling"] },
};

/** Cards that are reviewed whenever they exist but do not decide a level
 *  (a sūrah without its divisions written can still be understood). */
const EXTRA: Partial<Record<LitSubject, CardKind[]>> = {
  surah: ["surah_passage"],
  topic: ["topic_open", "topic_cross", "situation_recall"],
};

/** Prompts answered by ticking what was recalled; graded by lib/literacy/prompts, not by the reader. */
export const TICKED: ReadonlySet<CardKind> = new Set(["topic_open", "topic_cross", "topic_all", "topic_multi", "situation_recall"]);

/** Every card an intention puts in the queue: its levels' cards and the extras. */
export function activeKinds(subject: LitSubject, intent: string): CardKind[] {
  return [...cardsForIntent(subject, intent), ...(EXTRA[subject] ?? [])];
}

/** What the reader can aim for, per subject (Practised is earned by the
 *  daily check-ins, not aimed at with cards). */
export const INTENTS: Record<LitSubject, readonly string[]> = {
  hadith: ["familiar", "recall", "memorised"],
  dua:    ["understood", "memorised"],
  seerah: ["understood", "recalled", "contextualised"],
  person: ["recognised", "recalled"],
  surah:  ["understood", "explains"],
  topic:  ["understood", "retrieves"],
  narrative: ["located", "understood"],
};

/** The cards an intention needs: its own and every level below it. */
export function cardsForIntent(subject: LitSubject, intent: string): CardKind[] {
  const out: CardKind[] = [];
  for (const level of LEVELS[subject]) {
    out.push(...(CARDS[subject][level] ?? []));
    if (level === intent) return out;
  }
  return [];
}

/** Cards that test wording: a hint makes a right answer not count. */
export const WORDING: ReadonlySet<CardKind> = new Set(["complete", "recite_topic", "recite_number", "recall"]);

/** Recognition and meaning come back half as often: familiarity, not memory. */
const LIGHT: ReadonlySet<CardKind> = new Set(["recognise"]);

/** The fields of the reader's own notes each card shows as its answer, so an
 *  edit to one can be checked against the cards that rely on it. */
export const DEPENDS_ON: Record<CardKind, string[]> = {
  recognise: [], meaning: ["meaning"], topic: [], complete: [], recite_topic: [], recite_number: [], recall: [],
  event_what: ["what"], event_next: [], event_context: ["why", "followed"],
  person_who: ["role", "why"], person_name: ["role"],
  surah_purpose: ["objective"], surah_explain: ["objective"], surah_passage: ["structure"],
  topic_what: ["summary"], topic_ayat: [], narrative_where: ["passages"], narrative_telling: ["passages"],
  topic_open: [], topic_cross: [], topic_all: [], topic_multi: [], situation_recall: [], rediscover: [],
};

export interface CardState {
  box: number;
  successes: number;
  firstSuccessAt: number | null;
  lastSuccessAt: number | null;
  consecutiveLapses: number;
  reps: number;
  lapses: number;
}

export const NEW_CARD: CardState = { box: 0, successes: 0, firstSuccessAt: null, lastSuccessAt: null, consecutiveLapses: 0, reps: 0, lapses: 0 };

const DAY = 86_400_000;

export function isPassed(kind: CardKind, s: CardState): boolean {
  if (kind === "topic") {
    return s.successes >= 2 && s.firstSuccessAt != null && s.lastSuccessAt != null && s.lastSuccessAt - s.firstSuccessAt >= 20 * 3_600_000;
  }
  return s.successes >= 1;
}

export function isEstablished(s: CardState): boolean {
  return s.successes >= 3 && s.firstSuccessAt != null && s.lastSuccessAt != null && s.lastSuccessAt - s.firstSuccessAt >= 21 * DAY;
}

/** When a card comes back after an answer, and what it now holds as evidence. */
export function applyAnswer(
  kind: CardKind, s: CardState, rating: Rating, hinted: boolean, now: number,
): CardState & { due: number } {
  const next: CardState = { ...s, reps: s.reps + 1 };
  let box: number;
  if (rating === "again") {
    next.lapses = s.lapses + 1;
    next.consecutiveLapses = s.consecutiveLapses + 1;
    // Established knowledge is reinforced, not relearnt from nothing.
    box = isEstablished(s) ? 2 : 1;
    if (next.consecutiveLapses >= 2) {
      next.successes = 0; next.firstSuccessAt = null; next.lastSuccessAt = null;
    }
  } else {
    next.consecutiveLapses = 0;
    // A hint helps you get there; it is scheduled as a hard answer and is not evidence of wording.
    const r: Rating = hinted ? "hard" : rating;
    box = nextBox(s.box, r);
    if (!hinted) {
      next.successes = s.successes + 1;
      next.firstSuccessAt = s.firstSuccessAt ?? now;
      next.lastSuccessAt = now;
    }
  }
  next.box = box;
  const wait = WAIT[Math.max(0, Math.min(TOP, box))] * (LIGHT.has(kind) && rating !== "again" ? 2 : 1);
  return { ...next, due: now + wait };
}

/**
 * The highest level the evidence shows. A level needs its own cards and every
 * lower level's cards passed. Encountered needs only that the reader has met
 * it (read it, placed it, or answered any card). Practised (duʿāʾ) needs
 * memorised plus the adhkār said on at least 20 of the last 30 days.
 */
export function demonstratedLevel(
  subject: LitSubject,
  cards: { kind: CardKind; state: CardState }[],
  opts: { encountered: boolean; practisedDays?: number },
): string | null {
  const byKind = new Map(cards.map((c) => [c.kind, c.state]));
  let reached: string | null = opts.encountered || cards.some((c) => c.state.reps > 0) ? LEVELS[subject][0] : null;
  for (const level of LEVELS[subject].slice(1)) {
    if (level === "practised") {
      if (reached === "memorised" && (opts.practisedDays ?? 0) >= 20) reached = "practised";
      break;
    }
    const need = CARDS[subject][level] ?? [];
    if (!need.length || !need.every((k) => { const s = byKind.get(k); return !!s && isPassed(k, s); })) break;
    reached = level;
  }
  return reached;
}

/** Whether every card of the demonstrated level is established. */
export function levelEstablished(subject: LitSubject, level: string | null, cards: { kind: CardKind; state: CardState }[]): boolean {
  if (!level || level === LEVELS[subject][0]) return false;
  const need = cardsForIntent(subject, level === "practised" ? "memorised" : level);
  const byKind = new Map(cards.map((c) => [c.kind, c.state]));
  return need.every((k) => { const s = byKind.get(k); return !!s && isEstablished(s); });
}
