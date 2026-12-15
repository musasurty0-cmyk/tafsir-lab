/**
 * Flashcard review (spec §10). A session is a fixed queue saved on the server,
 * so leaving and coming back resumes the same cards. A scheduled grade updates
 * the FSRS card and writes an immutable review event in one transaction;
 * practice grades are recorded but never move the schedule. Undo restores the
 * card from the event's stored "before" state and marks the event undone.
 */
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { ALGORITHM, preview, review as fsrsReview, statusOf, learningScore, type CardState, type Grade3 } from "@/lib/arabic-course/fsrs";
import { localDate } from "@/lib/arabic-course/stats";
import * as Content from "./content";
import * as Learner from "./learner";
import { unitDisplay } from "@/lib/arabic-course/quran-pronouns";

type CardRow = NonNullable<Awaited<ReturnType<typeof db.arCard.findUnique>>>;
const toState = (c: CardRow): CardState => ({
  due: c.due, stability: c.stability, difficulty: c.difficulty, elapsedDays: c.elapsedDays, scheduledDays: c.scheduledDays,
  learningSteps: c.learningSteps, reps: c.reps, lapses: c.lapses, state: c.state, lastReview: c.lastReview, lastRating: c.lastRating, goodDates: c.goodDates,
});
const ser = (s: CardState) => ({ ...s, due: s.due.toISOString(), lastReview: s.lastReview?.toISOString() ?? null });
const de = (j: Record<string, unknown>): CardState => ({ ...(j as unknown as CardState), due: new Date(j.due as string), lastReview: j.lastReview ? new Date(j.lastReview as string) : null });

export type Direction = "ar-en" | "en-ar";

export interface StartScope { mode?: "scheduled" | "practice"; size?: number; direction?: Direction; topic?: number; items?: string[]; bookmarked?: boolean }

export async function start(userId: string, body: unknown, now = new Date()) {
  const b = (body ?? {}) as StartScope;
  const s = await Learner.settings(userId);
  const mode = b.mode === "practice" ? "practice" : "scheduled";
  const direction: Direction = b.direction === "en-ar" || b.direction === "ar-en" ? b.direction : s.prefs.reviewDirection;
  const size = [0, 10, 20].includes(b.size as number) ? (b.size as number) : s.prefs.sessionSize;
  const ws = await Learner.words(userId);
  let pool = ws;
  if (typeof b.topic === "number") pool = pool.filter((w) => w.topic === b.topic);
  if (b.bookmarked) pool = pool.filter((w) => w.bookmarked);
  if (Array.isArray(b.items)) { const want = new Set(b.items.filter((x) => typeof x === "string")); pool = pool.filter((w) => want.has(w.itemId)); }
  let queue: string[];
  if (mode === "scheduled") {
    // due now, oldest overdue first
    queue = pool.filter((w) => w.due && new Date(w.due) <= now).sort((a, b) => +new Date(a.due!) - +new Date(b.due!)).map((w) => w.itemId);
  } else {
    queue = pool.sort((a, b) => a.score - b.score).map((w) => w.itemId);
  }
  if (size) queue = queue.slice(0, size);
  if (!queue.length) return { session: null, reason: mode === "scheduled" ? "none_due" : "no_words" };
  // close any open session: one open session at a time
  await db.arSession.updateMany({ where: { userId, status: "open" }, data: { status: "done", endedAt: now } });
  const session = await db.arSession.create({ data: { userId, mode, direction, queue, scope: (b as object) ?? {} } });
  return { session: { id: session.id } };
}

export async function openSession(userId: string, sessionId?: string) {
  const sess = sessionId
    ? await db.arSession.findFirst({ where: { id: sessionId, userId } })
    : await db.arSession.findFirst({ where: { userId, status: "open" }, orderBy: { startedAt: "desc" } });
  if (!sess) return null;
  const [lex, cards, reviews, s] = await Promise.all([
    Content.lexicon(),
    db.arCard.findMany({ where: { userId, itemId: { in: sess.queue } } }),
    db.arReview.findMany({ where: { userId, sessionId: sess.id, undoneAt: null }, orderBy: { reviewedAt: "asc" } }),
    Learner.settings(userId),
  ]);
  const cardBy = new Map(cards.map((c) => [c.itemId, c]));
  const byUnit = new Map([...lex.values()].filter((x) => x.quran).map((x) => [x.quran!, x]));
  const graded = new Map(reviews.map((r) => [r.itemId, { id: r.id, rating: r.rating }]));
  const now = new Date();
  const items = sess.queue.map((id) => {
    const l = lex.get(id);
    const card = cardBy.get(id);
    const unitKey = id.startsWith("q:") ? id.slice(2) : l?.quran ?? null;
    const u = unitKey ? Learner.unitInfo(unitKey) : null;
    const st = card ? toState(card) : null;
    return {
      itemId: id,
      ar: l?.lemma ?? (unitKey ? unitDisplay(unitKey, "").ar : id),
      forms: l?.forms ?? [],
      gloss: l?.gloss ?? (unitKey && u ? unitDisplay(unitKey, u.gloss, byUnit.get(unitKey)?.gloss).gloss : ""),
      senses: l?.senses ?? [],
      tr: l?.tr ?? "",
      pos: l?.pos ?? (u?.kind === "V" ? "verb" : u?.kind === "P" ? "particle" : "noun"),
      chips: l ? [l.pos, ...l.chips] : [],
      root: l?.root ?? (unitKey?.split("|")[0] || null),
      quranCount: u?.freq ?? null,
      status: statusOf(st),
      score: learningScore(st),
      graded: graded.get(id) ?? null,
      next: st ? Object.fromEntries(Object.entries(preview(st, now, s.prefs.retention)).map(([k, d]) => [k, d.toISOString()])) : null,
    };
  });
  const c = await Learner.course(userId);
  return { id: sess.id, mode: sess.mode, direction: sess.direction, cursor: sess.cursor, status: sess.status, items, stagesDone: [...c.stagesDone], prefs: s.prefs };
}

export async function setCursor(userId: string, sessionId: string, cursor: number, direction?: string) {
  const sess = await db.arSession.findFirst({ where: { id: sessionId, userId } });
  if (!sess) throw new Learner.LearnerError("NOT_FOUND", "No such session");
  await db.arSession.update({ where: { id: sessionId }, data: { cursor: Math.max(0, Math.min(sess.queue.length, Math.floor(cursor))), ...(direction === "ar-en" || direction === "en-ar" ? { direction } : {}) } });
  return { ok: true };
}

/** Grade one card. Idempotent on idemKey; a card already graded in this session is refused. */
export async function grade(userId: string, body: unknown, now = new Date()) {
  const b = (body ?? {}) as { sessionId?: unknown; itemId?: unknown; rating?: unknown; idemKey?: unknown };
  const rating = b.rating === 1 || b.rating === 2 || b.rating === 3 ? (b.rating as Grade3) : null;
  const idemKey = typeof b.idemKey === "string" && b.idemKey.length >= 8 && b.idemKey.length <= 80 ? `${userId}:${b.idemKey}` : null;
  if (!rating || !idemKey || typeof b.sessionId !== "string" || typeof b.itemId !== "string") throw new Learner.LearnerError("INVALID", "Bad grade");
  const prior = await db.arReview.findUnique({ where: { idemKey } });
  if (prior) return { reviewId: prior.id, duplicate: true };
  const sess = await db.arSession.findFirst({ where: { id: b.sessionId, userId } });
  if (!sess || !sess.queue.includes(b.itemId)) throw new Learner.LearnerError("NOT_FOUND", "Card not in this session");
  const already = await db.arReview.findFirst({ where: { userId, sessionId: sess.id, itemId: b.itemId, undoneAt: null } });
  if (already) throw new Learner.LearnerError("CONFLICT", "Already graded in this session");
  const s = await Learner.settings(userId);
  const day = localDate(now, s.timeZone);
  try {
    return await db.$transaction(async (tx) => {
      if (sess.mode === "practice") {
        const r = await tx.arReview.create({ data: { userId, itemId: b.itemId as string, sessionId: sess.id, rating, mode: "practice", direction: sess.direction, algorithm: ALGORITHM, localDate: day, idemKey, reviewedAt: now } });
        return { reviewId: r.id, duplicate: false };
      }
      const card = await tx.arCard.findUnique({ where: { userId_itemId: { userId, itemId: b.itemId as string } } });
      if (!card) throw new Learner.LearnerError("NOT_FOUND", "No card");
      const before = toState(card);
      const after = fsrsReview(before, rating, now, day, s.prefs.retention);
      // optimistic lock: another tab grading the same card first makes this one fail
      const upd = await tx.arCard.updateMany({
        where: { userId, itemId: card.itemId, version: card.version },
        data: { due: after.due, stability: after.stability, difficulty: after.difficulty, elapsedDays: after.elapsedDays, scheduledDays: after.scheduledDays, learningSteps: after.learningSteps, reps: after.reps, lapses: after.lapses, state: after.state, lastReview: after.lastReview, lastRating: after.lastRating, goodDates: after.goodDates, version: { increment: 1 } },
      });
      if (upd.count !== 1) throw new Learner.LearnerError("CONFLICT", "This card was just graded somewhere else");
      const r = await tx.arReview.create({ data: { userId, itemId: card.itemId, sessionId: sess.id, rating, mode: "scheduled", direction: sess.direction, algorithm: ALGORITHM, prev: ser(before) as object, next: ser(after) as object, localDate: day, idemKey, reviewedAt: now } });
      const key = `${userId}:review:all:${day}`;
      await tx.arActivity.upsert({ where: { idemKey: key }, create: { userId, kind: "review", ref: "all", localDate: day, timeZone: s.timeZone, idemKey: key, at: now }, update: {} });
      return { reviewId: r.id, duplicate: false, due: after.due.toISOString(), status: statusOf(after) };
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      const again = await db.arReview.findUnique({ where: { idemKey } });
      if (again) return { reviewId: again.id, duplicate: true };
    }
    throw e;
  }
}

/** Undo the last grade: only the learner's latest non-undone review, and only if the card has not moved since. */
export async function undo(userId: string, body: unknown) {
  const b = (body ?? {}) as { reviewId?: unknown };
  if (typeof b.reviewId !== "string") throw new Learner.LearnerError("INVALID", "Bad review id");
  const r = await db.arReview.findFirst({ where: { id: b.reviewId, userId, undoneAt: null } });
  if (!r) throw new Learner.LearnerError("NOT_FOUND", "Nothing to undo");
  const latest = await db.arReview.findFirst({ where: { userId, undoneAt: null }, orderBy: { reviewedAt: "desc" } });
  if (latest?.id !== r.id) throw new Learner.LearnerError("CONFLICT", "Only the last grade can be undone");
  await db.$transaction(async (tx) => {
    if (r.mode === "scheduled" && r.prev && r.next) {
      const card = await tx.arCard.findUnique({ where: { userId_itemId: { userId, itemId: r.itemId } } });
      const next = de(r.next as Record<string, unknown>);
      if (!card || card.due.getTime() !== next.due.getTime()) throw new Learner.LearnerError("CONFLICT", "The card has changed since");
      const p = de(r.prev as Record<string, unknown>);
      await tx.arCard.update({ where: { userId_itemId: { userId, itemId: r.itemId } }, data: { due: p.due, stability: p.stability, difficulty: p.difficulty, elapsedDays: p.elapsedDays, scheduledDays: p.scheduledDays, learningSteps: p.learningSteps, reps: p.reps, lapses: p.lapses, state: p.state, lastReview: p.lastReview, lastRating: p.lastRating, goodDates: p.goodDates, version: { increment: 1 } } });
    }
    await tx.arReview.update({ where: { id: r.id }, data: { undoneAt: new Date() } });
  });
  return { ok: true, itemId: r.itemId };
}

export async function finish(userId: string, sessionId: string) {
  await db.arSession.updateMany({ where: { id: sessionId, userId, status: "open" }, data: { status: "done", endedAt: new Date() } });
  return summary(userId, sessionId);
}

/** Counts from the actual events only. Self-grades are "recall ratings", never an accuracy. */
export async function summary(userId: string, sessionId: string) {
  const sess = await db.arSession.findFirst({ where: { id: sessionId, userId } });
  if (!sess) throw new Learner.LearnerError("NOT_FOUND", "No such session");
  const rs = await db.arReview.findMany({ where: { userId, sessionId, undoneAt: null } });
  const lex = await Content.lexicon();
  const counts = { 1: 0, 2: 0, 3: 0 } as Record<number, number>;
  for (const r of rs) counts[r.rating]++;
  const end = sess.endedAt ?? rs.at(-1)?.reviewedAt ?? sess.startedAt;
  return {
    mode: sess.mode,
    reviewed: rs.length,
    queued: sess.queue.length,
    again: counts[1], hard: counts[2], good: counts[3],
    minutes: Math.max(0, Math.round((end.getTime() - sess.startedAt.getTime()) / 60000)),
    seconds: Math.max(0, Math.round((end.getTime() - sess.startedAt.getTime()) / 1000)),
    queue: sess.queue, direction: sess.direction,
    nextLesson: (await Learner.course(userId)).state.next,
    trouble: rs.filter((r) => r.rating === 1).map((r) => ({ itemId: r.itemId, ar: lex.get(r.itemId)?.lemma ?? r.itemId, gloss: lex.get(r.itemId)?.gloss ?? "" })),
    remainingDue: await Learner.dueCount(userId),
  };
}
