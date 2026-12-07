/**
 * Reading the hadith books in a literacy workspace: where the reader is, the
 * next hadith, and "read" recorded once per hadith with a dated event, so the
 * week's count is what was actually read, never what was last touched.
 *
 * Reading is the default and costs one tap a hadith. Only what the reader
 * saves becomes review (through setIntent in literacy-review.service).
 */

import { db } from "@/lib/db";
import { gate, LiteracyError } from "@/lib/services/literacy.service";
import { parsePlan } from "@/lib/literacy/plan";
import { dayKey, weekRange } from "@/lib/literacy/time";
import { BOOK_TITLES, textFor } from "@/lib/literacy/content";
import { loadBook, inOrder, locate, chapterKey, gradeLine, isBookId, type BookId } from "@/lib/literacy/books";
import { demonstratedLevel, type CardKind, type CardState } from "@/lib/literacy/levels";

function book(id: string): BookId {
  if (!isBookId(id)) throw new LiteracyError("That book isn't here.", "NOT_FOUND");
  return id;
}

/** Hadith of this book the reader has met (read, placed or saved), by ref. */
async function met(workspaceId: string, userId: string, b: BookId) {
  const items = await db.litItem.findMany({
    where: { workspaceId, type: "hadith", ref: { startsWith: `${b}:` } }, select: { id: true, ref: true, fields: true },
  });
  const mine = await db.litUserItem.findMany({
    where: { userId, itemId: { in: items.map((i) => i.id) } }, select: { itemId: true, intent: true },
  });
  const byId = new Map(items.map((i) => [i.id, i]));
  const out = new Map<string, { itemId: string; intent: string | null; fields: Record<string, unknown> }>();
  for (const u of mine) {
    const it = byId.get(u.itemId);
    if (it) out.set(it.ref, { itemId: it.id, intent: u.intent, fields: (it.fields ?? {}) as Record<string, unknown> });
  }
  return out;
}

async function weekRead(workspaceId: string, userId: string) {
  const row = await db.litPlan.findUnique({ where: { workspaceId }, select: { plan: true } });
  const plan = parsePlan(row?.plan ?? null);
  const now = new Date();
  const [first, last] = weekRange(plan.startDate, dayKey(now, plan.timezone));
  const events = await db.litEvent.findMany({
    where: { userId, workspaceId, type: "READ", at: { gte: new Date(now.getTime() - 8 * 86_400_000) } }, select: { at: true },
  });
  return events.filter((e) => { const k = dayKey(e.at, plan.timezone); return k >= first && k <= last; }).length;
}

export async function bookIndex(workspaceId: string, userId: string, id: string) {
  await gate(workspaceId, userId);
  const b = book(id);
  const file = loadBook(b);
  const seen = await met(workspaceId, userId, b);
  const last = await db.litEvent.findFirst({
    where: { userId, workspaceId, type: "READ", data: { path: ["book"], equals: b } }, orderBy: { at: "desc" }, select: { data: true },
  });
  const order = inOrder(b);
  const lastRef = (last?.data as { ref?: string } | null)?.ref;
  const lastAt = lastRef ? order.findIndex((x) => `${b}:${x.hadith.id}` === lastRef) : -1;
  const resume = order.slice(lastAt + 1).find((x) => !seen.has(`${b}:${x.hadith.id}`)) ?? order.find((x) => !seen.has(`${b}:${x.hadith.id}`)) ?? null;
  return {
    id: b, title: file.title, titleAr: file.titleAr, provenance: file.provenance,
    total: order.length, read: seen.size, saved: [...seen.values()].filter((v) => v.intent).length,
    resume: resume ? resume.hadith.id : null,
    weekRead: await weekRead(workspaceId, userId),
    parts: file.books.map((p) => ({
      n: p.n, ar: p.ar,
      chapters: p.chapters.map((c) => ({
        key: chapterKey(p.n, c.n), n: c.n, ar: c.ar, count: c.hadith.length,
        read: c.hadith.filter((h) => seen.has(`${b}:${h.id}`)).length,
        saved: c.hadith.filter((h) => seen.get(`${b}:${h.id}`)?.intent).length,
      })),
    })),
  };
}

type ReviewRow = { cardId: string; box: number; reps: number; lapses: number; consecutiveLapses: number; successes: number; firstSuccessAt: Date | null; lastSuccessAt: Date | null };
const toState = (r?: ReviewRow): CardState => r
  ? { box: r.box, reps: r.reps, lapses: r.lapses, consecutiveLapses: r.consecutiveLapses, successes: r.successes, firstSuccessAt: r.firstSuccessAt?.getTime() ?? null, lastSuccessAt: r.lastSuccessAt?.getTime() ?? null }
  : { box: 0, reps: 0, lapses: 0, consecutiveLapses: 0, successes: 0, firstSuccessAt: null, lastSuccessAt: null };

/** One hadith in reading mode, with what comes before and after it. */
export async function reader(workspaceId: string, userId: string, id: string, at: number | null) {
  await gate(workspaceId, userId);
  const b = book(id);
  const order = inOrder(b);
  let here = at != null ? locate(b, at) : null;
  if (!here) {
    const idx = await bookIndex(workspaceId, userId, b);
    here = idx.resume != null ? locate(b, idx.resume) : order[0];
  }
  if (!here) throw new LiteracyError("This book is empty.", "NOT_FOUND");
  const ref = `${b}:${here.hadith.id}`;
  const item = await db.litItem.findUnique({ where: { workspaceId_type_ref: { workspaceId, type: "hadith", ref } }, select: { id: true, fields: true } });
  const u = item ? await db.litUserItem.findUnique({ where: { userId_itemId: { userId, itemId: item.id } }, select: { intent: true } }) : null;
  let level: string | null = null;
  if (item) {
    const cards = await db.litCard.findMany({ where: { itemId: item.id }, select: { id: true, kind: true } });
    const reviews = await db.litReview.findMany({ where: { userId, cardId: { in: cards.map((c) => c.id) } } });
    const rev = new Map(reviews.map((r) => [r.cardId, r]));
    level = demonstratedLevel("hadith", cards.map((c) => ({ kind: c.kind as CardKind, state: toState(rev.get(c.id)) })), { encountered: !!u });
  }
  const f = (item?.fields ?? {}) as { meaning?: string; topic?: string };
  const file = loadBook(b);
  return {
    book: { id: b, title: BOOK_TITLES[b], titleAr: file.titleAr, total: order.length },
    index: here.index,
    hadith: {
      ref, id: here.hadith.id, n: here.hadith.n, sanad: here.hadith.sanad, matn: here.hadith.matn,
      grade: gradeLine(here.hadith.grades), url: here.hadith.url,
      part: here.part.ar, chapter: here.chapter.ar, chapterKey: chapterKey(here.part.n, here.chapter.n),
    },
    prev: here.index > 0 ? order[here.index - 1].hadith.id : null,
    next: here.index + 1 < order.length ? order[here.index + 1].hadith.id : null,
    read: !!u, intent: u?.intent ?? null, level,
    meaning: f.meaning ?? "", topic: f.topic ?? "",
    weekRead: await weekRead(workspaceId, userId),
  };
}

/** "Read": once per hadith, ever. Makes the item and the reader's link to it, so it counts as met. */
export async function markRead(workspaceId: string, userId: string, input: unknown) {
  await gate(workspaceId, userId);
  const b = (input ?? {}) as { ref?: unknown };
  const ref = typeof b.ref === "string" ? b.ref : "";
  const [bk] = ref.split(":");
  if (!isBookId(bk) || !textFor(ref)) throw new LiteracyError("That hadith isn't in the book.", "NOT_FOUND");
  const item = await db.litItem.upsert({
    where: { workspaceId_type_ref: { workspaceId, type: "hadith", ref } },
    create: { workspaceId, type: "hadith", ref, status: "primary", createdById: userId },
    update: {}, select: { id: true },
  });
  await db.litUserItem.upsert({ where: { userId_itemId: { userId, itemId: item.id } }, create: { userId, itemId: item.id }, update: {} });
  await db.litEvent.create({
    data: { userId, workspaceId, itemId: item.id, type: "READ", idemKey: `read:${userId}:${workspaceId}:${ref}`, data: { ref, book: bk } },
  }).catch(() => { /* already read: counted once */ });
  return { weekRead: await weekRead(workspaceId, userId) };
}
