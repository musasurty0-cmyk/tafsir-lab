/**
 * Learning in the literacy workspace: what the reader aims to know, the cards
 * that show it, the day's review, and the daily adhkār.
 *
 * Items for the vendored collections (Nawawī, the adhkār) are made the first
 * time the reader does anything with them, so an untouched collection costs
 * no rows. Cards are made for the reader's intention and never deleted when
 * they aim lower: the queue simply leaves out the cards above the intention,
 * and aiming higher again picks their history back up.
 */

import { db } from "@/lib/db";
import { gate, idem, LiteracyError } from "@/lib/services/literacy.service";
import { parsePlan } from "@/lib/literacy/plan";
import { dayKey, addDays } from "@/lib/literacy/time";
import {
  INTENTS, applyAnswer, cardsForIntent, activeKinds, demonstratedLevel, TICKED, levelEstablished, DEPENDS_ON,
  type CardKind, type CardState, type LitSubject,
} from "@/lib/literacy/levels";
import { PLACEMENTS, startBox, startDue, type Placement } from "@/lib/literacy/placement";
import { buildQueue, dueCount, timeLeft, SECONDS, REDISCOVER_PER_SESSION, type QueueCard } from "@/lib/literacy/budget";
import { COLLECTIONS, collectionTexts, chapterTexts, textFor, textForAsync, primeRefs, hisnTextsFor, collectionOf, type Collection, type Text } from "@/lib/literacy/content";
import type { BookId } from "@/lib/literacy/books";
import { hisnIndex, HISN_ADHKAR_CHAPTER } from "@/lib/literacy/hisn";
import { ordered, previous, yearLabel, PERIODS, type OwnEvent } from "@/lib/literacy/seerah";
import { cardEntry } from "@/lib/services/literacy-quran.service";
import { heldFor, practiseCardIds, topicName, CREDIT_KIND } from "@/lib/services/literacy-topics.service";
import { gradeTicks, askable, promptText, type PromptRule } from "@/lib/literacy/prompts";

const SUBJECT_SOURCE: Partial<Record<LitSubject, string>> = { surah: "Qurʾān overview", topic: "Theme", narrative: "Story" };
import type { Rating } from "@/lib/arabic/srs";

const MAX_NEW = 10;
export const ITEM_TYPE: Record<LitSubject, string> = { hadith: "hadith", dua: "dua", seerah: "event", person: "person", surah: "surah", topic: "topic", narrative: "narrative" };
export const SUBJECT_OF: Record<string, LitSubject> = { hadith: "hadith", dua: "dua", event: "seerah", person: "person", surah: "surah", topic: "topic", narrative: "narrative" };

type ReviewRow = {
  cardId: string; box: number; due: Date; reps: number; lapses: number; consecutiveLapses: number;
  successes: number; firstSuccessAt: Date | null; lastSuccessAt: Date | null;
};

function stateOf(r: ReviewRow | undefined): CardState & { due: number } {
  if (!r) return { box: 0, successes: 0, firstSuccessAt: null, lastSuccessAt: null, consecutiveLapses: 0, reps: 0, lapses: 0, due: Date.now() };
  return {
    box: r.box, successes: r.successes, consecutiveLapses: r.consecutiveLapses, reps: r.reps, lapses: r.lapses,
    firstSuccessAt: r.firstSuccessAt?.getTime() ?? null, lastSuccessAt: r.lastSuccessAt?.getTime() ?? null,
    due: r.due.getTime(),
  };
}

async function timezoneOf(workspaceId: string) {
  const row = await db.litPlan.findUnique({ where: { workspaceId }, select: { plan: true } });
  return parsePlan(row?.plan ?? null);
}

/** Days in the last 30 the adhkār were said, for "practised". */
async function practisedDays(userId: string, tz: string): Promise<{ morning: number; evening: number; either: number }> {
  const today = dayKey(new Date(), tz);
  const since = addDays(today, -29);
  const rows = await db.litAdhkarDay.findMany({
    where: { userId, day: { gte: new Date(`${since}T00:00:00Z`) } },
    select: { morning: true, evening: true },
  });
  return {
    morning: rows.filter((r) => r.morning).length,
    evening: rows.filter((r) => r.evening).length,
    either: rows.filter((r) => r.morning || r.evening).length,
  };
}

// ── A collection, as the reader stands in it ─────────────────────────────

export interface CollectionRow {
  ref: string; n: number; title: string; arabic: string; english: string | null; source: string; link: string | null;
  when?: string; count?: number; sanad?: string; grade?: string;
  intent: string | null; placement: Placement | null; level: string | null; established: boolean;
  meaning: string; due: boolean;
}

export async function collection(workspaceId: string, userId: string, name: Collection): Promise<CollectionRow[]> {
  return rowsFor(workspaceId, userId, collectionTexts(name), COLLECTIONS[name].subject);
}

/** The occasions of Ḥiṣn al-Muslim, with how many of each the reader has in review. */
export async function hisnOccasions(workspaceId: string, userId: string) {
  await gate(workspaceId, userId);
  const list = await hisnIndex();
  const items = await db.litItem.findMany({ where: { workspaceId, type: "dua", ref: { startsWith: "hisn:" } }, select: { id: true, ref: true } });
  const aimed = await db.litUserItem.findMany({ where: { userId, itemId: { in: items.map((i) => i.id) }, intent: { not: null } }, select: { itemId: true } });
  const aimedIds = new Set(aimed.map((a) => a.itemId));
  const per = new Map<number, number>();
  for (const it of items) if (aimedIds.has(it.id)) { const c = Number(it.ref.split(":")[1]); per.set(c, (per.get(c) ?? 0) + 1); }
  return list.map((c) => ({ ...c, aimed: per.get(c.id) ?? 0, morningEvening: c.id === HISN_ADHKAR_CHAPTER }));
}

/** One occasion of Ḥiṣn al-Muslim, as a collection (read from hisnmuslim.com, never stored). */
export async function hisnCollection(workspaceId: string, userId: string, chapter: number): Promise<CollectionRow[]> {
  await gate(workspaceId, userId);
  const texts = await hisnTextsFor(chapter);
  if (!texts.length) throw new LiteracyError("That occasion isn't in Ḥiṣn al-Muslim.", "NOT_FOUND");
  return rowsFor(workspaceId, userId, texts, "dua");
}

/** One chapter (bāb) of a hadith book, as a collection: the same aims, placement and levels. */
export async function bookChapter(workspaceId: string, userId: string, book: BookId, key: string): Promise<CollectionRow[]> {
  const texts = chapterTexts(book, key);
  if (!texts.length) throw new LiteracyError("That chapter isn't in the book.", "NOT_FOUND");
  return rowsFor(workspaceId, userId, texts, "hadith");
}

async function rowsFor(workspaceId: string, userId: string, texts: Text[], subject: LitSubject): Promise<CollectionRow[]> {
  await gate(workspaceId, userId);
  const { timezone } = await timezoneOf(workspaceId);
  const items = await db.litItem.findMany({
    where: { workspaceId, type: ITEM_TYPE[subject], ref: { in: texts.map((t) => t.ref) } },
    select: { id: true, ref: true, fields: true },
  });
  const itemIds = items.map((i) => i.id);
  const [userItems, cards, practised] = await Promise.all([
    db.litUserItem.findMany({ where: { userId, itemId: { in: itemIds } }, select: { itemId: true, intent: true, placement: true } }),
    db.litCard.findMany({ where: { itemId: { in: itemIds } }, select: { id: true, itemId: true, kind: true } }),
    subject === "dua" ? practisedDays(userId, timezone) : Promise.resolve(null),
  ]);
  const reviews = await db.litReview.findMany({ where: { userId, cardId: { in: cards.map((c) => c.id) } } });
  const rev = new Map(reviews.map((r) => [r.cardId, r]));
  const byRef = new Map(items.map((i) => [i.ref, i]));
  const ui = new Map(userItems.map((u) => [u.itemId, u]));
  const now = Date.now();

  return texts.map((t) => {
    const item = byRef.get(t.ref);
    const u = item ? ui.get(item.id) : undefined;
    const intent = u?.intent ?? null;
    const mine = item ? cards.filter((c) => c.itemId === item.id) : [];
    const active = intent ? new Set(cardsForIntent(subject, intent)) : new Set<CardKind>();
    const states = mine.map((c) => ({ kind: c.kind as CardKind, state: stateOf(rev.get(c.id)) }));
    const pd = t.when === "morning" ? practised?.morning : t.when === "evening" ? practised?.evening : practised?.either;
    const level = demonstratedLevel(subject, states, { encountered: !!u, practisedDays: pd ?? 0 });
    const f = (item?.fields ?? {}) as { meaning?: string; topic?: string };
    return {
      ref: t.ref, n: t.n, title: f.topic || t.title, arabic: t.arabic, english: t.english, source: t.source, link: t.link,
      when: t.when, count: t.count, sanad: t.sanad, grade: t.grade,
      intent, placement: (u?.placement as Placement | null) ?? null,
      level, established: levelEstablished(subject, level, states),
      meaning: f.meaning ?? "",
      due: mine.some((c) => active.has(c.kind as CardKind) && (rev.get(c.id)?.due.getTime() ?? 0) <= now),
    };
  });
}

// ── Aiming and placing ───────────────────────────────────────────────────

async function ensureItem(workspaceId: string, userId: string, t: Text) {
  const type = ITEM_TYPE[t.subject];
  return db.litItem.upsert({
    where: { workspaceId_type_ref: { workspaceId, type, ref: t.ref } },
    create: { workspaceId, type, ref: t.ref, status: "primary", createdById: userId },
    update: {},
    select: { id: true, fields: true },
  });
}

/**
 * Set how well the reader means to know an item, and optionally what they
 * already know (placement). Makes the cards the intention needs. A placement
 * sets where untouched cards start; cards already answered keep their history.
 */
export async function setIntent(workspaceId: string, userId: string, input: unknown) {
  await gate(workspaceId, userId);
  const b = (input ?? {}) as { ref?: unknown; intent?: unknown; placement?: unknown; spread?: unknown };
  const t = typeof b.ref === "string" ? await textForAsync(b.ref) : null;
  if (!t) throw new LiteracyError("That isn't in a collection here.", "NOT_FOUND");
  const intent = b.intent === null ? null : String(b.intent ?? "");
  if (intent !== null && !INTENTS[t.subject].includes(intent)) throw new LiteracyError("Choose how well you want to know it.", "INVALID");
  const placement = b.placement == null ? null : String(b.placement);
  if (placement !== null && !(PLACEMENTS as readonly string[]).includes(placement)) throw new LiteracyError("Choose how well you know it now.", "INVALID");
  const spread = typeof b.spread === "number" ? b.spread : 0;

  const item = await ensureItem(workspaceId, userId, t);
  await db.litUserItem.upsert({
    where: { userId_itemId: { userId, itemId: item.id } },
    create: { userId, itemId: item.id, intent, placement },
    update: { intent, ...(placement ? { placement } : {}) },
  });
  if (!intent) return { ok: true };

  const kinds = cardsForIntent(t.subject, intent);
  const now = Date.now();
  for (const kind of kinds) {
    const key = `${item.id}:${kind}`;
    const card = await db.litCard.upsert({
      where: { key }, create: { workspaceId, itemId: item.id, kind, key, dependsOn: DEPENDS_ON[kind] }, update: {}, select: { id: true },
    });
    const existing = await db.litReview.findUnique({ where: { userId_cardId: { userId, cardId: card.id } }, select: { reps: true } });
    const box = placement ? startBox(placement as Placement, kind) : 0;
    if (!existing) {
      await db.litReview.create({ data: { userId, cardId: card.id, workspaceId, box, due: new Date(startDue(box, now, spread)) } });
    } else if (existing.reps === 0 && placement) {
      await db.litReview.update({ where: { userId_cardId: { userId, cardId: card.id } }, data: { box, due: new Date(startDue(box, now, spread)) } });
    }
  }
  await db.litEvent.create({
    data: { userId, workspaceId, itemId: item.id, type: "INTENT_SET", idemKey: `intent:${userId}:${item.id}:${now}`, data: { intent, placement } },
  }).catch(() => {});
  return { ok: true };
}

/**
 * The reader's own meaning. When it replaces an answer a card has already
 * tested, the page asks whether the change alters the answer; if the reader
 * says it does, those cards start again from box 2 with no evidence.
 */
export async function saveMeaning(workspaceId: string, userId: string, input: unknown) {
  await gate(workspaceId, userId);
  const b = (input ?? {}) as { ref?: unknown; meaning?: unknown; topic?: unknown; resetCards?: unknown };
  const t = typeof b.ref === "string" ? await textForAsync(b.ref) : null;
  if (!t) throw new LiteracyError("That isn't in a collection here.", "NOT_FOUND");
  if (b.meaning !== undefined && (typeof b.meaning !== "string" || b.meaning.length > 4000)) throw new LiteracyError("Keep the meaning under 4,000 characters.", "INVALID");
  if (b.topic !== undefined && (typeof b.topic !== "string" || b.topic.length > 200)) throw new LiteracyError("Keep the topic short.", "INVALID");
  const item = await ensureItem(workspaceId, userId, t);
  const fields = {
    ...((item.fields ?? {}) as Record<string, unknown>),
    ...(typeof b.meaning === "string" ? { meaning: b.meaning.trim() } : {}),
    ...(typeof b.topic === "string" ? { topic: b.topic.trim() } : {}),
  };
  await db.litItem.update({ where: { id: item.id }, data: { fields } });
  await db.litEvent.create({
    data: { userId, workspaceId, itemId: item.id, type: "NOTE_UPDATED", idemKey: `note:${userId}:${item.id}:${Date.now()}`, data: { field: "meaning", reset: b.resetCards === true } },
  }).catch(() => {});
  if (b.resetCards === true) {
    const cards = await db.litCard.findMany({ where: { itemId: item.id, dependsOn: { has: "meaning" } }, select: { id: true } });
    const rows = await db.litReview.findMany({ where: { userId, cardId: { in: cards.map((c) => c.id) } }, select: { cardId: true, box: true } });
    for (const r of rows) {
      await db.litReview.update({
        where: { userId_cardId: { userId, cardId: r.cardId } },
        data: { box: Math.min(r.box, 2), successes: 0, firstSuccessAt: null, lastSuccessAt: null, consecutiveLapses: 0, due: new Date() },
      });
    }
  }
  return { ok: true };
}

/** Whether the meaning card has been answered, so the page knows to ask before a change resets it. */
export async function meaningTested(workspaceId: string, userId: string, ref: string): Promise<boolean> {
  const item = await db.litItem.findFirst({ where: { workspaceId, ref }, select: { id: true } });
  if (!item) return false;
  const cards = await db.litCard.findMany({ where: { itemId: item.id, dependsOn: { has: "meaning" } }, select: { id: true } });
  const n = await db.litReview.count({ where: { userId, cardId: { in: cards.map((c) => c.id) }, successes: { gt: 0 } } });
  return n > 0;
}

// ── The day's review ─────────────────────────────────────────────────────

export interface ReviewCard {
  cardId: string; kind: CardKind; subject: LitSubject; box: number; isNew: boolean;
  text: Text; meaning: string;
  /** The reader's own notes on a Seerah event or a person: the reference to check an answer against. */
  entry?: Record<string, string>;
}

/** The reader's cards in this workspace that their intentions put in play.
 *  `anyKind` keeps every card, for practising one topic in full. */
async function activeCards(workspaceId: string, userId: string, anyKind = false) {
  const userItems = await db.litUserItem.findMany({
    where: { userId, intent: { not: null } }, select: { itemId: true, intent: true },
  });
  if (!userItems.length) return [];
  const items = await db.litItem.findMany({
    where: { workspaceId, id: { in: userItems.map((u) => u.itemId) } }, select: { id: true, type: true, ref: true, fields: true },
  });
  const intentOf = new Map(userItems.map((u) => [u.itemId, u.intent!]));
  const cards = await db.litCard.findMany({ where: { itemId: { in: items.map((i) => i.id) } }, select: { id: true, itemId: true, kind: true } });
  const reviews = await db.litReview.findMany({ where: { userId, cardId: { in: cards.map((c) => c.id) } } });
  const rev = new Map(reviews.map((r) => [r.cardId, r]));
  const itemById = new Map(items.map((i) => [i.id, i]));
  return cards.flatMap((c) => {
    const item = itemById.get(c.itemId)!;
    const subject = SUBJECT_OF[item.type];
    if (!subject) return [];
    if (!anyKind && !activeKinds(subject, intentOf.get(item.id)!).includes(c.kind as CardKind)) return [];
    return [{ card: c, item, subject, state: stateOf(rev.get(c.id)) }];
  });
}

export async function reviewQueue(workspaceId: string, userId: string, opts: { minutes?: number; topic?: string } = {}) {
  await gate(workspaceId, userId);
  const plan = await timezoneOf(workspaceId);
  /* "Practise this topic": that topic's prompts, due or not. */
  const only = opts.topic ? new Set(await practiseCardIds(workspaceId, userId, opts.topic)) : null;
  const all = (await activeCards(workspaceId, userId, !!only)).filter((a) => !only || only.has(a.card.id));
  const now = Date.now();
  const q: QueueCard[] = all.map((a) => ({ id: a.card.id, kind: a.card.kind as CardKind, ...a.state }));
  const picked = only
    ? q.sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind))
    : buildQueue(q, now, { minutes: opts.minutes ?? plan.reviewMinutes, maxNew: MAX_NEW });
  const byId = new Map(all.map((a) => [a.card.id, a]));
  await primeRefs(picked.map((p) => byId.get(p.id)?.item.ref ?? ""));
  /* Seerah cards need the timeline (what came before) and people their names. */
  const needsTimeline = picked.some((p) => byId.get(p.id)?.subject === "seerah");
  const timeline = needsTimeline ? await timelineOrder(workspaceId) : null;
  const cards: ReviewCard[] = [];
  for (const p of picked) {
    const a = byId.get(p.id)!;
    const f = (a.item.fields ?? {}) as Record<string, unknown>;
    const s = (k: string) => (typeof f[k] === "string" ? (f[k] as string) : "");
    if (a.subject === "seerah" || a.subject === "person") {
      const ev = timeline?.find((e) => e.ref === a.item.ref);
      const prev = timeline && ev ? previous(timeline, ev.ref) : null;
      const title = a.subject === "person" ? s("name") : ev?.title ?? s("title");
      if (!title) continue;
      cards.push({
        cardId: p.id, kind: p.kind, subject: a.subject, box: p.box, isNew: p.box === 0, meaning: "",
        text: {
          ref: a.item.ref, subject: a.subject, n: 0, title, arabic: "", english: null,
          source: a.subject === "person" ? "People" : `${PERIODS.find((x) => x.id === ev?.period)?.title ?? "Seerah"}${ev && yearLabel(ev) ? ` · ${yearLabel(ev)}` : ""}`,
          link: null,
        },
        entry: {
          what: s("what"), why: s("why"), followed: s("followed"), significance: s("significance"), sources: s("sources"),
          prev: prev?.title ?? "", name: s("name"), role: s("role"), whyMatters: s("why"),
        },
      });
      continue;
    }
    if (TICKED.has(p.kind)) {
      const held = await heldFor(workspaceId, a.item.id);
      const rule = RULE[p.kind]!;
      if (!askable(rule, held)) continue;
      const name = topicName(a.item.fields);
      cards.push({
        cardId: p.id, kind: p.kind, subject: "topic", box: p.box, isNew: p.box === 0, meaning: "",
        text: { ref: a.item.ref, subject: "topic", n: 0, title: name, arabic: "", english: null, source: (a.item.fields as { kind?: string })?.kind === "situation" ? "Recall from a situation" : "Recall from a theme", link: null },
        entry: { prompt: promptText(rule, name, held), held: JSON.stringify(held) },
      });
      continue;
    }
    if (a.subject === "surah" || a.subject === "topic" || a.subject === "narrative") {
      const c = await cardEntry(workspaceId, a.item, p.kind);
      if (!c.title) continue;
      cards.push({
        cardId: p.id, kind: p.kind, subject: a.subject, box: p.box, isNew: p.box === 0, meaning: "",
        text: { ref: a.item.ref, subject: a.subject, n: 0, title: c.title, arabic: "", english: null, source: SUBJECT_SOURCE[a.subject] ?? "", link: null },
        entry: c.entry,
      });
      continue;
    }
    const found = textFor(a.item.ref);
    if (!found) continue;
    /* A book hadith is asked about by the topic the reader gave it, or its chapter. */
    const text = s("topic") ? { ...found, title: s("topic") } : found;
    cards.push({
      cardId: p.id, kind: p.kind, subject: a.subject, box: p.box, isNew: p.box === 0,
      text, meaning: s("meaning"),
    });
  }
  /* Priority 5: a hadith read but never saved, while time is left. Unused
     time flows down the list, so this only fills what the rest did not. */
  if (!only && timeLeft(picked, opts.minutes ?? plan.reviewMinutes) > SECONDS.rediscover) {
    for (const r of await rediscoverable(workspaceId, userId, REDISCOVER_PER_SESSION)) {
      const text = textFor(r.ref);
      if (text) cards.push({ cardId: `rediscover:${r.ref}`, kind: "rediscover", subject: "hadith", box: 0, isNew: false, text, meaning: "" });
    }
  }
  return { cards, minutes: opts.minutes ?? plan.reviewMinutes, waiting: dueCount(q, now, MAX_NEW) };
}

export async function reviewSummary(workspaceId: string, userId: string) {
  const all = await activeCards(workspaceId, userId);
  const now = Date.now();
  return { due: dueCount(all.map((a) => ({ id: a.card.id, kind: a.card.kind as CardKind, ...a.state })), now, MAX_NEW) };
}

const RATINGS: readonly Rating[] = ["again", "hard", "good", "easy"];

/** Hadith the reader has read (met, no aim) and not been asked about in 30 days, read longest ago first. */
async function rediscoverable(workspaceId: string, userId: string, n: number) {
  const met = await db.litUserItem.findMany({ where: { userId, intent: null }, select: { itemId: true } });
  if (!met.length) return [];
  const items = await db.litItem.findMany({ where: { workspaceId, type: "hadith", id: { in: met.map((m) => m.itemId) } }, select: { id: true, ref: true } });
  if (!items.length) return [];
  const since = new Date(Date.now() - 30 * 86_400_000);
  const asked = new Set((await db.litEvent.findMany({
    where: { userId, workspaceId, type: "REDISCOVERED", at: { gte: since }, itemId: { in: items.map((i) => i.id) } }, select: { itemId: true },
  })).map((e) => e.itemId));
  const reads = await db.litEvent.findMany({ where: { userId, workspaceId, type: "READ", itemId: { in: items.map((i) => i.id) } }, select: { itemId: true, at: true } });
  const readAt = new Map(reads.map((r) => [r.itemId, r.at.getTime()]));
  return items.filter((i) => !asked.has(i.id))
    .sort((a, b) => (readAt.get(a.id) ?? 0) - (readAt.get(b.id) ?? 0))
    .slice(0, n);
}

/** "Do you still know this?" Yes aims it at Familiar (its recognition counted); not yet waits 30 days. */
async function rediscover(workspaceId: string, userId: string, ref: string, known: boolean, key: string) {
  const item = await db.litItem.findFirst({ where: { workspaceId, type: "hadith", ref }, select: { id: true } });
  if (!item) throw new LiteracyError("That hadith hasn't been read here.", "NOT_FOUND");
  try {
    await db.litEvent.create({ data: { userId, workspaceId, itemId: item.id, type: "REDISCOVERED", idemKey: key, data: { known } } });
  } catch { return { ok: true, repeated: true }; }
  if (known) {
    await setIntent(workspaceId, userId, { ref, intent: "familiar" });
    const card = await db.litCard.findUnique({ where: { key: `${item.id}:recognise` }, select: { id: true, itemId: true, kind: true } });
    if (card) await credit(workspaceId, userId, card, "good", false, `${key}:recognise`, "REVIEWED");
  }
  return { ok: true, known };
}

/** One answer. Its key makes a retried request count once. */
export async function answer(workspaceId: string, userId: string, input: unknown) {
  await gate(workspaceId, userId);
  const r = (input ?? {}) as { rediscover?: unknown; known?: unknown; key?: unknown };
  if (typeof r.rediscover === "string") return rediscover(workspaceId, userId, r.rediscover, r.known === true, `redis:${userId}:${idem(r.key)}`);
  const b = (input ?? {}) as { cardId?: unknown; rating?: unknown; hinted?: unknown; key?: unknown };
  const key = `rev:${userId}:${idem(b.key)}`;
  if (typeof b.cardId !== "string") throw new LiteracyError("Which card?", "INVALID");
  if (b.rating !== undefined && !RATINGS.includes(b.rating as Rating)) throw new LiteracyError("Grade it again, hard, good or easy.", "INVALID");
  const card = await db.litCard.findFirst({ where: { id: b.cardId, workspaceId }, select: { id: true, itemId: true, kind: true } });
  if (!card) throw new LiteracyError("That card isn't in this workspace.", "NOT_FOUND");

  /* A ticked prompt is graded here from the ticks, not by the reader's own
     grade, and every ticked item gets credit on its own recall card too. */
  if (TICKED.has(card.kind as CardKind)) {
    const ticks = Array.isArray((input as { ticks?: unknown }).ticks) ? ((input as { ticks: unknown[] }).ticks).filter((x): x is string => typeof x === "string") : [];
    const held = await heldFor(workspaceId, card.itemId, false);
    const rating = gradeTicks(RULE[card.kind as CardKind]!, held, ticks);
    const r = await credit(workspaceId, userId, card, rating, false, key, "REVIEWED");
    const ticked = held.filter((h) => ticks.includes(h.ref));
    for (const h of ticked) {
      const kind = CREDIT_KIND[h.kind];
      if (!kind) continue;
      const item = await db.litItem.findFirst({ where: { workspaceId, ref: h.ref }, select: { id: true } });
      const own = item ? await db.litCard.findFirst({ where: { itemId: item.id, kind }, select: { id: true, itemId: true, kind: true } }) : null;
      const has = own ? await db.litReview.findUnique({ where: { userId_cardId: { userId, cardId: own.id } }, select: { reps: true } }) : null;
      if (own && has) await credit(workspaceId, userId, own, "good", false, `${key}:${h.ref}`, "REVIEWED");
    }
    return { ...r, rating, ticked: ticked.length, held: held.length };
  }
  return credit(workspaceId, userId, card, b.rating as Rating, b.hinted === true, key, "REVIEWED");
}

/** Practising a topic goes from one thing, to an āyah and a hadith, to three, to everything. */
const ORDER: CardKind[] = ["situation_recall", "topic_open", "topic_cross", "topic_multi", "topic_all"];

const RULE: Partial<Record<CardKind, PromptRule>> = {
  topic_open: { type: "open" }, topic_cross: { type: "cross", kinds: ["ayah", "hadith"] },
  topic_all: { type: "comprehensive" }, topic_multi: { type: "multiple", n: 3 }, situation_recall: { type: "contextual" },
};

/**
 * Apply one graded answer to one card: the schedule, the evidence, and a
 * dated event. Used by review and by the Seerah drills, which credit each
 * event they ask about. The caller has checked the card is in the workspace.
 */
export async function credit(
  workspaceId: string, userId: string, card: { id: string; itemId: string; kind: string },
  rating: Rating, hinted: boolean, key: string, eventType: "REVIEWED" | "DRILLED",
) {
  if (await db.litEvent.findUnique({ where: { idemKey: key }, select: { id: true } })) return { ok: true, repeated: true };
  const b = { rating, hinted };
  const row = await db.litReview.findUnique({ where: { userId_cardId: { userId, cardId: card.id } } });
  const before = stateOf(row ?? undefined);
  const now = Date.now();
  const s = applyAnswer(card.kind as CardKind, before, b.rating as Rating, b.hinted === true, now);
  const data = {
    box: s.box, due: new Date(s.due), reps: s.reps, lapses: s.lapses, consecutiveLapses: s.consecutiveLapses,
    successes: s.successes, firstSuccessAt: s.firstSuccessAt ? new Date(s.firstSuccessAt) : null,
    lastSuccessAt: s.lastSuccessAt ? new Date(s.lastSuccessAt) : null, lastAt: new Date(now),
  };
  await db.$transaction([
    db.litReview.upsert({ where: { userId_cardId: { userId, cardId: card.id } }, create: { userId, cardId: card.id, workspaceId, ...data }, update: data }),
    db.litEvent.create({
      data: {
        userId, workspaceId, itemId: card.itemId, type: eventType, idemKey: key,
        data: { kind: card.kind, rating: b.rating as string, hinted: b.hinted === true, wasNew: before.reps === 0 },
      },
    }),
  ]);
  return { ok: true, box: s.box, due: s.due };
}

/** The workspace's Seerah timeline in order: milestones plus the reader's own events. */
export async function timelineOrder(workspaceId: string) {
  const own = await db.litItem.findMany({
    where: { workspaceId, type: "event", ref: { startsWith: "own:" } },
    select: { ref: true, fields: true, createdAt: true },
  });
  return ordered(own.map((o) => ownEvent(o)));
}

export function ownEvent(o: { ref: string; fields: unknown; createdAt: Date }): OwnEvent {
  const f = (o.fields ?? {}) as Record<string, unknown>;
  const num = (v: unknown) => (typeof v === "number" ? v : null);
  return {
    ref: o.ref, title: typeof f.title === "string" ? f.title : "Untitled", period: typeof f.period === "string" ? f.period : "before",
    after: typeof f.after === "string" ? f.after : null, createdAt: o.createdAt.getTime(),
    ce: num(f.ce), ah: num(f.ah), approx: f.approx === true,
  };
}

// ── Adhkār, day by day ───────────────────────────────────────────────────

export async function adhkarToday(workspaceId: string, userId: string) {
  const { timezone } = await timezoneOf(workspaceId);
  const day = dayKey(new Date(), timezone);
  const row = await db.litAdhkarDay.findUnique({ where: { userId_day: { userId, day: new Date(`${day}T00:00:00Z`) } } });
  return { day, morning: !!row?.morning, evening: !!row?.evening };
}

export async function setAdhkar(workspaceId: string, userId: string, input: unknown) {
  await gate(workspaceId, userId);
  const b = (input ?? {}) as { time?: unknown; done?: unknown };
  if (b.time !== "morning" && b.time !== "evening") throw new LiteracyError("Morning or evening?", "INVALID");
  const { timezone } = await timezoneOf(workspaceId);
  const day = new Date(`${dayKey(new Date(), timezone)}T00:00:00Z`);
  const done = b.done !== false;
  const field = b.time === "morning" ? { morning: done } : { evening: done };
  await db.litAdhkarDay.upsert({
    where: { userId_day: { userId, day } }, create: { userId, day, ...field }, update: field,
  });
  if (done) {
    await db.litEvent.create({
      data: { userId, workspaceId, type: "ADHKAR_DONE", idemKey: `adhkar:${userId}:${day.toISOString().slice(0, 10)}:${b.time}`, data: { time: b.time } },
    }).catch(() => {});
  }
  return adhkarToday(workspaceId, userId);
}

export { collectionOf };
