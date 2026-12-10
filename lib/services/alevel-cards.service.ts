/**
 * A-level flashcards: decks, cards, the day's review queue (FSRS), cards made
 * from marks lost on a paper, and the server half of an Anki import.
 * Pure rules are in lib/alevel/cards.ts.
 */

import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { ALevelError, gate, curriculum, context, savePrefs, state } from "./alevel.service";
import { unitStatus } from "@/lib/alevel/school";
import { cardText, fromAnki, fromPlain, intervals, newState, review, sanitizeCard, type CardState, type Grade4 } from "@/lib/alevel/cards";
import { objectiveName } from "@/lib/alevel/curriculum";

const FLAGS = ["incorrect", "confusing", "duplicate", "edit", "outside"] as const;
type Flag = (typeof FLAGS)[number];

function idem(v: unknown): string {
  if (typeof v !== "string" || v.length < 8 || v.length > 100) throw new ALevelError("A request key is needed.", "INVALID");
  return v;
}
const text = (v: unknown, what: string, max: number) => {
  if (typeof v !== "string" || !v.trim()) throw new ALevelError(`${what} is needed.`, "INVALID");
  if (v.length > max) throw new ALevelError(`${what} is too long.`, "INVALID");
  return v.trim();
};

async function deckFor(workspaceId: string, userId: string, name: string, source = "own", subject: string | null = null) {
  return db.alDeck.upsert({
    where: { workspaceId_userId_name: { workspaceId, userId, name } },
    create: { workspaceId, userId, name, source, subject },
    update: {},
  });
}

const stateOf = (c: { due: Date; stability: number; difficulty: number; scheduledDays: number; learningSteps: number; reps: number; lapses: number; state: number; lastReview: Date | null }): CardState => ({
  due: c.due, stability: c.stability, difficulty: c.difficulty, scheduledDays: c.scheduledDays, learningSteps: c.learningSteps,
  reps: c.reps, lapses: c.lapses, state: c.state, lastReview: c.lastReview,
});

/**
 * Decks in specification order, each with where it sits in the spec, its
 * counts, and whether its new cards are in play yet (and why).
 */
export async function decks(workspaceId: string, userId: string) {
  return (await overview(workspaceId, userId)).decks;
}

/** Decks and the day's counts, from one read of the context. */
export async function overview(workspaceId: string, userId: string) {
  const c = await context(workspaceId, userId);
  const counts = await db.$queryRaw<{ deckId: string; total: bigint; due: bigint; fresh: bigint; learning: bigint; young: bigint; mature: bigint; suspended: bigint; flagged: bigint }[]>`
      SELECT "deckId",
             count(*) AS total,
             count(*) FILTER (WHERE NOT "suspended" AND "state" <> 0 AND "due" <= ${c.now}) AS due,
             count(*) FILTER (WHERE NOT "suspended" AND "state" = 0) AS fresh,
             count(*) FILTER (WHERE NOT "suspended" AND "state" IN (1, 3)) AS learning,
             count(*) FILTER (WHERE NOT "suspended" AND "state" = 2 AND "scheduledDays" < 21) AS young,
             count(*) FILTER (WHERE NOT "suspended" AND "state" = 2 AND "scheduledDays" >= 21) AS mature,
             count(*) FILTER (WHERE "suspended") AS suspended,
             count(*) FILTER (WHERE "flag" IS NOT NULL) AS flagged
        FROM "AlCard" WHERE "workspaceId" = ${workspaceId}::uuid AND "userId" = ${userId}::uuid
       GROUP BY "deckId"`;
  const by = new Map(counts.map((x) => [x.deckId, x]));
  const n = (v: bigint | undefined) => Number(v ?? 0);
  return { due: c.cards, decks: c.decks.map((d) => {
    const k = by.get(d.id), u = d.place.unit ? c.ix.unit.get(d.place.unit) : null, o = d.place.objective ? c.ix.objective.get(d.place.objective) : null;
    const pr = d.place.practical ? c.ix.subject.get(d.place.subject!)?.practicals.find((x) => x.id === d.place.practical) : null;
    return {
      id: d.id, name: d.name, label: d.place.label, source: d.source, subject: d.place.subject,
      unit: u ? { id: u.id, code: u.code, title: u.title, module: u.module ?? null, section: u.section ?? null, school: unitStatus(c.ix, c.school, u.id) } : null,
      point: o ? o.code : pr ? pr.id.split("/")[1] : null,
      open: d.open,
      manual: d.place.unit && c.prefs.cardsOpen.includes(d.place.unit) ? "open" : d.place.unit && c.prefs.cardsClosed.includes(d.place.unit) ? "closed" : null,
      total: n(k?.total), due: n(k?.due), fresh: n(k?.fresh), learning: n(k?.learning), young: n(k?.young), mature: n(k?.mature), suspended: n(k?.suspended), flagged: n(k?.flagged),
    };
  }) };
}

/** Reviews due now, today's share of new cards (from topics you've learnt), and how many wait for topics you haven't. */
export async function dueCount(workspaceId: string, userId: string) {
  return (await context(workspaceId, userId)).cards;
}

/** The review queue: learning and due cards first, then today's new ones, in specification order, from topics you've learnt. */
export async function queue(workspaceId: string, userId: string, deckId: string | null = null, limit = 60) {
  const c = await context(workspaceId, userId);
  const now = c.now;
  const where = { workspaceId, userId, suspended: false, ...(deckId ? { deckId } : {}) };
  const open = c.decks.filter((d) => d.open && (!deckId || d.id === deckId));
  const due = await db.alCard.findMany({ where: { ...where, state: { not: 0 }, due: { lte: now } }, orderBy: [{ state: "asc" }, { due: "asc" }], take: limit });
  const news: typeof due = [];
  for (const d of open) {
    const want = Math.min(c.cards.fresh, limit) - news.length;
    if (want <= 0) break;
    news.push(...await db.alCard.findMany({ where: { ...where, deckId: d.id, state: 0 }, orderBy: { createdAt: "asc" }, take: want }));
  }
  const ix = c.ix;
  const place = new Map(c.decks.map((d) => [d.id, d.place]));
  return [...due, ...news].slice(0, limit).map((card) => {
    const o = card.objectiveId ? ix.objective.get(card.objectiveId) : place.get(card.deckId)?.objective ? ix.objective.get(place.get(card.deckId)!.objective!) : null;
    return {
      id: card.id, deckId: card.deckId, front: card.front, back: card.back, tags: card.tags, flag: card.flag, state: card.state,
      objective: o ? { id: o.id, code: o.code, name: objectiveName(o, 60) } : null,
      intervals: intervals(stateOf(card), now),
    };
  });
}

/** Switch a unit's new cards on or off by hand, or back to automatic (null). */
export async function setUnitCards(workspaceId: string, userId: string, body: unknown) {
  await gate(workspaceId, userId);
  const b = (body ?? {}) as { unit?: unknown; open?: unknown };
  const ix = await curriculum();
  if (typeof b.unit !== "string" || !ix.unit.has(b.unit)) throw new ALevelError("No such topic.", "INVALID");
  const unit = b.unit;
  const { prefs } = await state(workspaceId, userId);
  const cardsOpen = prefs.cardsOpen.filter((u) => u !== unit), cardsClosed = prefs.cardsClosed.filter((u) => u !== unit);
  if (b.open === true) cardsOpen.push(unit);
  else if (b.open === false) cardsClosed.push(unit);
  await savePrefs(workspaceId, userId, { cardsOpen, cardsClosed });
  return { ok: true };
}

export async function reviewCard(workspaceId: string, userId: string, cardId: string, body: unknown) {
  await gate(workspaceId, userId);
  const b = (body ?? {}) as { rating?: unknown; idem?: unknown };
  const key = idem(b.idem);
  const rating = Number(b.rating);
  if (![1, 2, 3, 4].includes(rating)) throw new ALevelError("Rate it Again, Hard, Good or Easy.", "INVALID");
  return db.$transaction(async (tx) => {
    if (await tx.alCardReview.findUnique({ where: { idemKey: key } })) return { ok: true };
    const c = await tx.alCard.findFirst({ where: { id: cardId, workspaceId, userId } });
    if (!c) throw new ALevelError("That card isn't here.", "NOT_FOUND");
    const next = review(stateOf(c), rating as Grade4, new Date());
    await tx.alCard.update({ where: { id: c.id }, data: { ...next, updatedAt: new Date() } });
    await tx.alCardReview.create({ data: { cardId: c.id, userId, rating, state: c.state, scheduledDays: next.scheduledDays, idemKey: key } });
    return { ok: true, due: next.due.toISOString() };
  });
}

export async function createCard(workspaceId: string, userId: string, body: unknown) {
  await gate(workspaceId, userId);
  const ix = await curriculum();
  const b = (body ?? {}) as { deck?: unknown; front?: unknown; back?: unknown; objectiveId?: unknown; origin?: unknown };
  const front = fromPlain(text(b.front, "The front", 4000));
  const back = fromPlain(text(b.back, "The back", 8000));
  const objectiveId = typeof b.objectiveId === "string" && ix.objective.has(b.objectiveId) ? b.objectiveId : null;
  const subject = objectiveId ? ix.subjectOf.get(objectiveId) ?? null : null;
  const deckName = typeof b.deck === "string" && b.deck.trim() ? b.deck.trim().slice(0, 200) : subject ? `${ix.subject.get(subject)!.name}` : "My cards";
  const deck = await deckFor(workspaceId, userId, deckName, "own", subject);
  /* The same question twice in a deck is a duplicate, whatever its formatting. */
  const same = await db.alCard.findMany({ where: { deckId: deck.id }, select: { front: true } });
  if (same.some((c) => cardText(c.front).toLowerCase() === cardText(front).toLowerCase())) throw new ALevelError("That deck already has a card with this front.", "CONFLICT");
  const origin = typeof b.origin === "string" && /^mistake:[0-9a-f-]{36}:[\w()–-]{1,20}$/.test(b.origin) ? b.origin : null;
  const card = await db.alCard.create({ data: { deckId: deck.id, workspaceId, userId, front, back, objectiveId, origin, ...newState() } });
  return { id: card.id, deck: deck.name };
}

export async function updateCard(workspaceId: string, userId: string, cardId: string, body: unknown) {
  await gate(workspaceId, userId);
  const c = await db.alCard.findFirst({ where: { id: cardId, workspaceId, userId } });
  if (!c) throw new ALevelError("That card isn't here.", "NOT_FOUND");
  const b = (body ?? {}) as { front?: unknown; back?: unknown; flag?: unknown; suspended?: unknown };
  const data: Prisma.AlCardUpdateInput = { updatedAt: new Date() };
  if (b.front !== undefined) data.front = fromPlain(text(b.front, "The front", 4000));
  if (b.back !== undefined) data.back = fromPlain(text(b.back, "The back", 8000));
  if (b.flag !== undefined) {
    if (b.flag !== null && !FLAGS.includes(b.flag as Flag)) throw new ALevelError("Unknown flag.", "INVALID");
    data.flag = b.flag as Flag | null;
  }
  if (typeof b.suspended === "boolean") data.suspended = b.suspended;
  await db.alCard.update({ where: { id: c.id }, data });
  return { ok: true };
}

/** Delete a card for good. The page asks first; suspending is the gentler option it offers. */
export async function deleteCard(workspaceId: string, userId: string, cardId: string) {
  await gate(workspaceId, userId);
  const r = await db.alCard.deleteMany({ where: { id: cardId, workspaceId, userId } });
  if (!r.count) throw new ALevelError("That card isn't here.", "NOT_FOUND");
  return { ok: true };
}

/** Cards in a deck, for browsing and fixing. */
export async function browse(workspaceId: string, userId: string, deckId: string, q = "") {
  await gate(workspaceId, userId);
  const deck = await db.alDeck.findFirst({ where: { id: deckId, workspaceId, userId } });
  if (!deck) throw new ALevelError("That deck isn't here.", "NOT_FOUND");
  const cards = await db.alCard.findMany({ where: { deckId }, orderBy: { createdAt: "asc" }, take: 2000 });
  const needle = q.trim().toLowerCase();
  const list = cards
    .map((c) => ({ id: c.id, front: cardText(c.front).slice(0, 160), back: cardText(c.back).slice(0, 160), flag: c.flag, suspended: c.suspended, state: c.state, due: c.due.toISOString(), reps: c.reps, lapses: c.lapses }))
    .filter((c) => !needle || c.front.toLowerCase().includes(needle) || c.back.toLowerCase().includes(needle));
  return { deck: { id: deck.id, name: deck.name, source: deck.source }, cards: list.slice(0, 300), total: list.length };
}

/* ── Anki import (the client reads the file; this stores what it found) ── */

interface ImportCard {
  front: string; back: string; tags?: string[]; origin: string;
  anki: { type: number; queue: number; ivl: number; factor: number; reps: number; lapses: number; due: number; data?: string };
}

/** One batch of an Anki deck. Cards already imported (same note and card) are left as they are. */
export async function importBatch(workspaceId: string, userId: string, body: unknown) {
  await gate(workspaceId, userId);
  const b = (body ?? {}) as { deck?: unknown; created?: unknown; cards?: unknown };
  const name = text(b.deck, "A deck name", 160);
  const created = typeof b.created === "number" && b.created > 0 ? b.created : Math.floor(Date.now() / 1000);
  const cards = Array.isArray(b.cards) ? (b.cards as ImportCard[]).slice(0, 400) : [];
  if (!cards.length) throw new ALevelError("No cards in this batch.", "INVALID");
  const deck = await deckFor(workspaceId, userId, name, "anki");
  const now = new Date();
  const rows: Prisma.AlCardCreateManyInput[] = [];
  let skipped = 0;
  for (const c of cards) {
    if (typeof c?.origin !== "string" || !/^anki:\d+:\d+$/.test(c.origin)) { skipped++; continue; }
    const front = sanitizeCard(String(c.front ?? "")).slice(0, 200_000);
    const back = sanitizeCard(String(c.back ?? "")).slice(0, 200_000);
    if (!cardText(front) && !front.includes("<img")) { skipped++; continue; }
    const a = c.anki ?? { type: 0, queue: 0, ivl: 0, factor: 0, reps: 0, lapses: 0, due: 0 };
    const s = fromAnki({ type: +a.type || 0, queue: +a.queue || 0, ivl: +a.ivl || 0, factor: +a.factor || 0, reps: +a.reps || 0, lapses: +a.lapses || 0, due: +a.due || 0, data: typeof a.data === "string" ? a.data : undefined }, created, now);
    const { suspended, ...state } = s;
    rows.push({
      deckId: deck.id, workspaceId, userId, front, back, origin: c.origin, suspended,
      tags: Array.isArray(c.tags) ? c.tags.filter((t) => typeof t === "string").slice(0, 30).map((t) => t.slice(0, 80)) : [],
      ...state,
    });
  }
  const r = await db.alCard.createMany({ data: rows, skipDuplicates: true });
  return { deck: deck.name, added: r.count, already: rows.length - r.count, skipped };
}
