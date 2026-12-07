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
  INTENTS, applyAnswer, cardsForIntent, demonstratedLevel, levelEstablished, DEPENDS_ON,
  type CardKind, type CardState, type LitSubject,
} from "@/lib/literacy/levels";
import { PLACEMENTS, startBox, startDue, type Placement } from "@/lib/literacy/placement";
import { buildQueue, dueCount, type QueueCard } from "@/lib/literacy/budget";
import { COLLECTIONS, collectionTexts, textFor, collectionOf, type Collection, type Text } from "@/lib/literacy/content";
import type { Rating } from "@/lib/arabic/srs";

const MAX_NEW = 10;
const ITEM_TYPE: Record<LitSubject, string> = { hadith: "hadith", dua: "dua" };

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
  when?: string; count?: number;
  intent: string | null; placement: Placement | null; level: string | null; established: boolean;
  meaning: string; due: boolean;
}

export async function collection(workspaceId: string, userId: string, name: Collection): Promise<CollectionRow[]> {
  await gate(workspaceId, userId);
  const { timezone } = await timezoneOf(workspaceId);
  const texts = collectionTexts(name);
  const subject = COLLECTIONS[name].subject;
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
    const f = (item?.fields ?? {}) as { meaning?: string };
    return {
      ref: t.ref, n: t.n, title: t.title, arabic: t.arabic, english: t.english, source: t.source, link: t.link,
      when: t.when, count: t.count,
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
  const t = typeof b.ref === "string" ? textFor(b.ref) : null;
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
  const b = (input ?? {}) as { ref?: unknown; meaning?: unknown; resetCards?: unknown };
  const t = typeof b.ref === "string" ? textFor(b.ref) : null;
  if (!t) throw new LiteracyError("That isn't in a collection here.", "NOT_FOUND");
  if (typeof b.meaning !== "string" || b.meaning.length > 4000) throw new LiteracyError("Keep the meaning under 4,000 characters.", "INVALID");
  const item = await ensureItem(workspaceId, userId, t);
  const fields = { ...((item.fields ?? {}) as Record<string, unknown>), meaning: b.meaning.trim() };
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
}

async function activeCards(workspaceId: string, userId: string) {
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
    const subject = item.type as LitSubject;
    if (!cardsForIntent(subject, intentOf.get(item.id)!).includes(c.kind as CardKind)) return [];
    return [{ card: c, item, subject, state: stateOf(rev.get(c.id)) }];
  });
}

export async function reviewQueue(workspaceId: string, userId: string, opts: { minutes?: number } = {}) {
  await gate(workspaceId, userId);
  const plan = await timezoneOf(workspaceId);
  const all = await activeCards(workspaceId, userId);
  const now = Date.now();
  const q: QueueCard[] = all.map((a) => ({ id: a.card.id, kind: a.card.kind as CardKind, ...a.state }));
  const picked = buildQueue(q, now, { minutes: opts.minutes ?? plan.reviewMinutes, maxNew: MAX_NEW });
  const byId = new Map(all.map((a) => [a.card.id, a]));
  const cards: ReviewCard[] = [];
  for (const p of picked) {
    const a = byId.get(p.id)!;
    const text = textFor(a.item.ref);
    if (!text) continue;
    cards.push({
      cardId: p.id, kind: p.kind, subject: a.subject, box: p.box, isNew: p.box === 0,
      text, meaning: ((a.item.fields ?? {}) as { meaning?: string }).meaning ?? "",
    });
  }
  return { cards, minutes: opts.minutes ?? plan.reviewMinutes, waiting: dueCount(q, now, MAX_NEW) };
}

export async function reviewSummary(workspaceId: string, userId: string) {
  const all = await activeCards(workspaceId, userId);
  const now = Date.now();
  return { due: dueCount(all.map((a) => ({ id: a.card.id, kind: a.card.kind as CardKind, ...a.state })), now, MAX_NEW) };
}

const RATINGS: readonly Rating[] = ["again", "hard", "good", "easy"];

/** One answer. Its key makes a retried request count once. */
export async function answer(workspaceId: string, userId: string, input: unknown) {
  await gate(workspaceId, userId);
  const b = (input ?? {}) as { cardId?: unknown; rating?: unknown; hinted?: unknown; key?: unknown };
  const key = `rev:${userId}:${idem(b.key)}`;
  if (typeof b.cardId !== "string") throw new LiteracyError("Which card?", "INVALID");
  if (!RATINGS.includes(b.rating as Rating)) throw new LiteracyError("Grade it again, hard, good or easy.", "INVALID");
  const card = await db.litCard.findFirst({ where: { id: b.cardId, workspaceId }, select: { id: true, itemId: true, kind: true } });
  if (!card) throw new LiteracyError("That card isn't in this workspace.", "NOT_FOUND");
  if (await db.litEvent.findUnique({ where: { idemKey: key }, select: { id: true } })) return { ok: true, repeated: true };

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
        userId, workspaceId, itemId: card.itemId, type: "REVIEWED", idemKey: key,
        data: { kind: card.kind, rating: b.rating as string, hinted: b.hinted === true, wasNew: before.reps === 0 },
      },
    }),
  ]);
  return { ok: true, box: s.box, due: s.due };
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
