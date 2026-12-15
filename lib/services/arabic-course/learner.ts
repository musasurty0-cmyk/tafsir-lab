/**
 * One learner's Arabic course state. Every figure on home, progress, results
 * and the banks comes from here, so two screens cannot disagree. Nothing is a
 * stored counter: totals are derived from the learner's own rows on read.
 */
import { db } from "@/lib/db";
import unitsFile from "@/lib/arabic-course/quran-units.json";
import { coverage, isValidZone, lastDays, localDate, streak, type Coverage, type UnitTable } from "@/lib/arabic-course/stats";
import { courseState, rings, type CourseState } from "@/lib/arabic-course/progress";
import { learningScore, statusOf, type WordStatus } from "@/lib/arabic-course/fsrs";
import { unitDisplay } from "@/lib/arabic-course/quran-pronouns";
import * as Content from "./content";

export class LearnerError extends Error {
  constructor(readonly code: "INVALID" | "NOT_FOUND" | "CONFLICT", message: string) { super(message); }
}

// ── Preferences ────────────────────────────────────────────────────────────

export interface Prefs {
  fontScale: number;          // Arabic text size: 0.9–1.4
  lineHeight: number;         // 1.6–2.4
  translit: boolean;          // show transliteration in the inspector and on cards
  translation: boolean;       // show English under reading lines by default
  quranUnderline: boolean;    // status underlines on Qur'an words
  advancedChips: boolean;     // show every analysis, marked as advanced
  reviewDirection: "ar-en" | "en-ar";
  sessionSize: number;        // 10 | 20 | 0 = all due
  retention: number;          // FSRS desired retention 0.80–0.97
  audioRate: number;          // 0.75 | 1
  unlockAll: boolean;         // explicit override: open every lesson
}

export const DEFAULT_PREFS: Prefs = {
  fontScale: 1, lineHeight: 2, translit: true, translation: false, quranUnderline: true, advancedChips: false,
  reviewDirection: "ar-en", sessionSize: 10, retention: 0.9, audioRate: 1, unlockAll: false,
};

export interface Settings { startLevel: number; dailyGoal: number; timeZone: string; onboarded: boolean; prefs: Prefs }

export async function settings(userId: string): Promise<Settings> {
  const p = await db.arPref.findUnique({ where: { userId } });
  return {
    startLevel: p?.startLevel ?? 2,
    dailyGoal: p?.dailyGoal ?? 45,
    timeZone: p?.timeZone ?? "UTC",
    onboarded: !!p?.onboardedAt,
    prefs: { ...DEFAULT_PREFS, ...((p?.prefs as Partial<Prefs>) ?? {}) },
  };
}

const clamp = (x: unknown, lo: number, hi: number, d: number) => (typeof x === "number" && isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d);

/** Validate an untrusted settings patch field by field; unknown keys are dropped. */
export async function saveSettings(userId: string, body: unknown): Promise<Settings> {
  const b = (body ?? {}) as Record<string, unknown>;
  const cur = await settings(userId);
  const pIn = (b.prefs ?? {}) as Record<string, unknown>;
  const prefs: Prefs = {
    fontScale: clamp(pIn.fontScale, 0.9, 1.4, cur.prefs.fontScale),
    lineHeight: clamp(pIn.lineHeight, 1.6, 2.4, cur.prefs.lineHeight),
    translit: typeof pIn.translit === "boolean" ? pIn.translit : cur.prefs.translit,
    translation: typeof pIn.translation === "boolean" ? pIn.translation : cur.prefs.translation,
    quranUnderline: typeof pIn.quranUnderline === "boolean" ? pIn.quranUnderline : cur.prefs.quranUnderline,
    advancedChips: typeof pIn.advancedChips === "boolean" ? pIn.advancedChips : cur.prefs.advancedChips,
    reviewDirection: pIn.reviewDirection === "en-ar" || pIn.reviewDirection === "ar-en" ? pIn.reviewDirection : cur.prefs.reviewDirection,
    sessionSize: [0, 10, 20].includes(pIn.sessionSize as number) ? (pIn.sessionSize as number) : cur.prefs.sessionSize,
    retention: clamp(pIn.retention, 0.8, 0.97, cur.prefs.retention),
    audioRate: [0.75, 1].includes(pIn.audioRate as number) ? (pIn.audioRate as number) : cur.prefs.audioRate,
    unlockAll: typeof pIn.unlockAll === "boolean" ? pIn.unlockAll : cur.prefs.unlockAll,
  };
  const startLevel = [1, 2, 3, 4, 5, 6].includes(b.startLevel as number) ? (b.startLevel as number) : cur.startLevel;
  const dailyGoal = clamp(b.dailyGoal, 5, 240, cur.dailyGoal);
  const timeZone = typeof b.timeZone === "string" && isValidZone(b.timeZone) ? b.timeZone : cur.timeZone;
  const onboard = b.onboard === true;
  await db.arPref.upsert({
    where: { userId },
    create: { userId, startLevel, dailyGoal, timeZone, prefs: prefs as object, onboardedAt: onboard ? new Date() : null },
    update: { startLevel, dailyGoal, timeZone, prefs: prefs as object, updatedAt: new Date(), ...(onboard ? { onboardedAt: new Date() } : {}) },
  });
  return settings(userId);
}

// ── Course state ───────────────────────────────────────────────────────────

export async function course(userId: string) {
  const [cat, s, rows, ruleRows] = await Promise.all([
    Content.catalog(),
    settings(userId),
    db.arLessonProgress.findMany({ where: { userId }, select: { lessonId: true, status: true, bestScore: true, updatedAt: true } }),
    db.arRuleProgress.findMany({ where: { userId }, select: { ruleId: true, stagesDone: true, introducedAt: true, practiceBest: true, masteredAt: true } }),
  ]);
  const byId = new Map(rows.map((r) => [r.lessonId, r]));
  const state: CourseState = courseState(cat, byId, s.startLevel, s.prefs.unlockAll);
  const stagesDone = new Set(ruleRows.flatMap((r) => r.stagesDone.map((k) => `${r.ruleId}@${k}`)));
  return { cat, settings: s, state, rows: byId, rules: new Map(ruleRows.map((r) => [r.ruleId, r])), stagesDone };
}

// ── Words ──────────────────────────────────────────────────────────────────

const UNITS = (unitsFile as unknown as { units: Record<string, [number, "N" | "V" | "P", string]> }).units;
export const UNIT_TABLE: UnitTable = UNITS as unknown as UnitTable;
export const unitInfo = (key: string) => UNITS[key] ? { freq: UNITS[key][0], kind: UNITS[key][1], gloss: UNITS[key][2] } : null;

export interface WordRow {
  itemId: string; ar: string; gloss: string; tr: string; pos: string; chips: string[];
  quran: string | null; quranCount: number | null; status: WordStatus; score: number;
  due: string | null; introducedAt: string; origin: string; bookmarked: boolean; topic: number | null; root: string | null; lessons: string[];
}

/** Every word in the learner's vocabulary (not removed), with its status. */
export async function words(userId: string): Promise<WordRow[]> {
  const [lex, ws, cards] = await Promise.all([
    Content.lexicon(),
    db.arWord.findMany({ where: { userId, removedAt: null } }),
    db.arCard.findMany({ where: { userId } }),
  ]);
  const cardBy = new Map(cards.map((c) => [c.itemId, c]));
  const byUnit = new Map([...lex.values()].filter((l) => l.quran).map((l) => [l.quran!, l]));
  const lexByUnit = () => byUnit;
  const out: WordRow[] = [];
  for (const w of ws) {
    const c = cardBy.get(w.itemId) ?? null;
    let row: Omit<WordRow, "status" | "score" | "due" | "introducedAt" | "origin" | "bookmarked" | "itemId"> | null = null;
    if (w.itemId.startsWith("q:")) {
      const key = w.itemId.slice(2);
      const u = unitInfo(key);
      if (!u) continue;
      const d = unitDisplay(key, u.gloss, lexByUnit().get(key)?.gloss);
      row = { ar: d.ar, gloss: d.gloss, tr: "", pos: d.pronoun ? "noun" : u.kind === "V" ? "verb" : u.kind === "P" ? "particle" : "noun", chips: [], quran: key, quranCount: u.freq, topic: null, root: key.split("|")[0] || null, lessons: [] };
    } else {
      const l = lex.get(w.itemId);
      if (!l) continue; // retired content: kept in the database, not shown
      row = { ar: l.lemma, gloss: l.gloss, tr: l.tr, pos: l.pos, chips: [l.pos, ...l.chips], quran: l.quran ?? null, quranCount: l.quran ? unitInfo(l.quran)?.freq ?? null : null, topic: l.topic, root: l.root, lessons: l.lessons };
    }
    out.push({ ...row, itemId: w.itemId, status: statusOf(c), score: learningScore(c), due: c?.due.toISOString() ?? null, introducedAt: w.introducedAt.toISOString(), origin: w.origin, bookmarked: w.bookmarked });
  }
  return out;
}

export function statusCounts(ws: Pick<WordRow, "status">[]) {
  const c = { new: 0, needs_practice: 0, learning: 0, mastered: 0 };
  for (const w of ws) c[w.status]++;
  return { ...c, total: ws.length };
}

/** Qur'an units the learner has met (every introduced or saved word, mapped). */
export function knownUnits(ws: Pick<WordRow, "quran" | "status">[], masteredOnly = false): string[] {
  return ws.filter((w) => w.quran && (!masteredOnly || w.status === "mastered")).map((w) => w.quran!) ;
}

export const quranCoverage = (ws: Pick<WordRow, "quran" | "status">[], masteredOnly = false): Coverage =>
  coverage(UNIT_TABLE, knownUnits(ws, masteredOnly));

export async function dueCount(userId: string, now = new Date()): Promise<number> {
  const r = await db.$queryRaw<{ n: bigint }[]>`
    SELECT count(*) AS n FROM "ArCard" c
    JOIN "ArWord" w ON w."userId" = c."userId" AND w."itemId" = c."itemId"
    WHERE c."userId" = ${userId}::uuid AND w."removedAt" IS NULL AND c."due" <= ${now}`;
  return Number(r[0]?.n ?? 0);
}

// ── Time and streak ────────────────────────────────────────────────────────

export async function activity(userId: string, timeZone: string, now = new Date()) {
  const today = localDate(now, timeZone);
  const since = lastDays(today, 30)[0];
  const [events, active, totalActive] = await Promise.all([
    db.arActivity.findMany({ where: { userId }, select: { localDate: true } }),
    db.arActive.groupBy({ by: ["localDate"], where: { userId, localDate: { gte: since } }, _sum: { seconds: true } }),
    db.arActive.aggregate({ where: { userId }, _sum: { seconds: true } }),
  ]);
  const dates = new Set(events.map((e) => e.localDate));
  const minutes = new Map(active.map((a) => [a.localDate, Math.round((a._sum.seconds ?? 0) / 60)]));
  const st = streak(dates, today);
  return {
    today,
    streak: st,
    week: lastDays(today, 7).map((d) => ({ date: d, done: dates.has(d), minutes: minutes.get(d) ?? 0 })),
    month: lastDays(today, 30).map((d) => ({ date: d, done: dates.has(d), minutes: minutes.get(d) ?? 0 })),
    todayMinutes: minutes.get(today) ?? 0,
    totalMinutes: Math.round((totalActive._sum.seconds ?? 0) / 60),
  };
}

/** Quiz accuracy: points earned over points possible across every submitted lesson quiz and rule exercise set, retakes included. */
export async function accuracy(userId: string) {
  const a = await db.arAttempt.aggregate({ where: { userId }, _sum: { earned: true, possible: true }, _count: true });
  const possible = a._sum.possible ?? 0;
  return { pct: possible ? Math.round((100 * (a._sum.earned ?? 0)) / possible) : null, attempts: a._count };
}

/**
 * Active study time (D7). One row per minute: a repeat or a second tab writing
 * the same minute keeps the larger count instead of adding.
 */
export async function heartbeat(userId: string, body: unknown, now = new Date()) {
  const b = (body ?? {}) as { slot?: unknown; seconds?: unknown; area?: unknown };
  const slot = typeof b.slot === "number" ? Math.floor(b.slot) : NaN;
  const nowSlot = Math.floor(now.getTime() / 60000);
  if (!(slot >= nowSlot - 2 && slot <= nowSlot)) throw new LearnerError("INVALID", "stale or future slot");
  const seconds = Math.round(clamp(b.seconds, 1, 60, 0));
  const area = ["lesson", "review", "reading", "quran", "other"].includes(b.area as string) ? (b.area as string) : "other";
  const { timeZone } = await settings(userId);
  const day = localDate(new Date(slot * 60000), timeZone);
  await db.$executeRaw`
    INSERT INTO "ArActive" ("userId", "slot", "seconds", "area", "localDate")
    VALUES (${userId}::uuid, ${slot}, ${seconds}, ${area}, ${day})
    ON CONFLICT ("userId", "slot") DO UPDATE SET "seconds" = GREATEST("ArActive"."seconds", EXCLUDED."seconds")`;
  return { ok: true };
}

// ── Home ───────────────────────────────────────────────────────────────────

export async function home(userId: string, now = new Date()) {
  const c = await course(userId);
  const [ws, act, due, acc] = await Promise.all([words(userId), activity(userId, c.settings.timeZone, now), dueCount(userId, now), accuracy(userId)]);
  const nextId = c.state.next;
  const next = nextId ? c.cat.lessons.find((l) => l.id === nextId)! : null;
  const chapter = next ? c.cat.chapters.find((ch) => ch.id === next.chapterId)! : null;
  return {
    settings: c.settings,
    next: next && chapter ? { id: next.id, titleEn: next.titleEn, titleAr: next.titleAr, order: next.order, of: chapter.lessons.length, chapterTitle: chapter.titleEn, started: c.state.lessons.get(next.id) === "started" } : null,
    courseDone: !next && c.cat.lessons.some((l) => c.state.required.has(l.id)),
    streak: act.streak,
    week: act.week,
    month: act.month,
    todayMinutes: act.todayMinutes,
    coverage: quranCoverage(ws),
    due,
    words: statusCounts(ws),
    books: c.cat.books.filter((b) => b.availability !== "unavailable").length,
    rings: rings(c.cat, c.state, nextId),
    accuracy: acc.pct,
    // the level being worked on, for the home "Progress" card (the reference's "Student A1")
    level: (() => { const l = c.cat.lessons.find((x) => x.id === nextId) ?? [...c.cat.lessons].reverse().find((x) => c.state.lessons.get(x.id) === "passed"); return l?.levelId ?? null; })(),
  };
}

// ── Saving words by hand ───────────────────────────────────────────────────

async function validItem(itemId: string): Promise<boolean> {
  if (itemId.startsWith("q:")) return !!unitInfo(itemId.slice(2));
  return (await Content.lexicon()).has(itemId);
}

/**
 * add: put a word in the vocabulary now (a review card, due now).
 * remove: take back a word saved by hand; its review history is kept, and a
 *   word a lesson introduced cannot be removed this way.
 * bookmark / unbookmark: a flag only.
 */
export async function wordAction(userId: string, body: unknown, now = new Date()) {
  const b = (body ?? {}) as { action?: unknown; itemId?: unknown };
  const itemId = typeof b.itemId === "string" ? b.itemId : "";
  if (!itemId || itemId.length > 200 || !(await validItem(itemId))) throw new LearnerError("INVALID", "Unknown word");
  const existing = await db.arWord.findUnique({ where: { userId_itemId: { userId, itemId } } });
  switch (b.action) {
    case "add": {
      if (!existing) await db.arWord.create({ data: { userId, itemId, origin: "manual", introducedAt: now } });
      else if (existing.removedAt) await db.arWord.update({ where: { userId_itemId: { userId, itemId } }, data: { removedAt: null } });
      const card = await db.arCard.findUnique({ where: { userId_itemId: { userId, itemId } } });
      if (!card) await db.arCard.create({ data: { userId, itemId, due: now } });
      return { inVocab: true };
    }
    case "remove": {
      if (!existing || existing.removedAt) return { inVocab: false };
      if (existing.origin !== "manual") throw new LearnerError("CONFLICT", "A word from a lesson stays in your vocabulary");
      await db.arWord.update({ where: { userId_itemId: { userId, itemId } }, data: { removedAt: now } });
      return { inVocab: false };
    }
    case "bookmark":
    case "unbookmark": {
      if (!existing || existing.removedAt) throw new LearnerError("INVALID", "Add the word to your vocabulary first");
      await db.arWord.update({ where: { userId_itemId: { userId, itemId } }, data: { bookmarked: b.action === "bookmark" } });
      return { bookmarked: b.action === "bookmark" };
    }
  }
  throw new LearnerError("INVALID", "Unknown action");
}

/** Bookmarks for lessons, rules and readings (words use the flag above). */
export async function bookmark(userId: string, body: unknown) {
  const b = (body ?? {}) as { kind?: unknown; ref?: unknown; on?: unknown };
  const kind = ["lesson", "rule", "reading"].includes(b.kind as string) ? (b.kind as string) : null;
  const ref = typeof b.ref === "string" && b.ref.length <= 120 ? b.ref : null;
  if (!kind || !ref) throw new LearnerError("INVALID", "Bad bookmark");
  if (b.on) await db.arBookmark.upsert({ where: { userId_kind_ref: { userId, kind, ref } }, create: { userId, kind, ref }, update: {} });
  else await db.arBookmark.deleteMany({ where: { userId, kind, ref } });
  return { on: !!b.on };
}

/** Explicit feedback from the learner: their own words and what it is about, nothing captured automatically. */
export async function feedback(userId: string, body: unknown) {
  const b = (body ?? {}) as { route?: unknown; ref?: unknown; text?: unknown };
  const text = typeof b.text === "string" ? b.text.trim().slice(0, 2000) : "";
  if (!text) throw new LearnerError("INVALID", "Write what is wrong first");
  await db.arFeedback.create({ data: { userId, route: String(b.route ?? "").slice(0, 200), ref: typeof b.ref === "string" ? b.ref.slice(0, 200) : null, text } });
  return { ok: true };
}

// ── Progress page ──────────────────────────────────────────────────────────

export async function progress(userId: string, now = new Date()) {
  const c = await course(userId);
  const [ws, act, acc, reviews, lex, allReviews, sessions, member, learners] = await Promise.all([
    words(userId), activity(userId, c.settings.timeZone, now), accuracy(userId),
    db.arReview.findMany({ where: { userId, undoneAt: null, mode: "scheduled" }, select: { itemId: true, rating: true, reviewedAt: true } }),
    Content.lexicon(),
    db.arReview.findMany({ where: { userId, undoneAt: null }, select: { rating: true, reviewedAt: true, sessionId: true, localDate: true }, orderBy: { reviewedAt: "asc" } }),
    db.arSession.findMany({ where: { userId }, select: { id: true, startedAt: true } }),
    db.arPref.findUnique({ where: { userId }, select: { onboardedAt: true } }),
    // everyone's vocabulary size, for the rank
    db.arWord.groupBy({ by: ["userId"], where: { removedAt: null }, _count: { _all: true } }),
  ]);
  const st = c.state;
  const r = rings(c.cat, st, st.next);
  // recall ratings: share of scheduled reviews graded Hard or Good (self-assessed)
  const recall = reviews.length ? Math.round((100 * reviews.filter((x) => x.rating >= 2).length) / reviews.length) : null;
  const per = new Map<string, { n: number; again: number }>();
  for (const x of reviews) { const p = per.get(x.itemId) ?? { n: 0, again: 0 }; p.n++; if (x.rating === 1) p.again++; per.set(x.itemId, p); }
  const enough = [...per].filter(([, p]) => p.n >= 3).map(([id, p]) => ({ id, rate: p.again / p.n, n: p.n }));
  const label = (id: string) => ({ itemId: id, ar: lex.get(id)?.lemma ?? id.replace(/^q:[^|]*\|/, ""), gloss: lex.get(id)?.gloss ?? "" });
  const hardest = [...enough].sort((a, b) => b.rate - a.rate)[0];
  const easiest = [...enough].sort((a, b) => a.rate - b.rate)[0];
  const passed = c.cat.lessons.filter((l) => st.lessons.get(l.id) === "passed");
  const chapterDone = c.cat.chapters.some((ch) => ch.lessons.length > 0 && ch.lessons.every((id) => st.lessons.get(id) === "passed"));
  const courseWords = [...lex.values()].filter((l) => l.topic).length;
  // ── flashcard figures, as the reference's progress page ──
  const tz = c.settings.timeZone;
  const today = localDate(now, tz);
  const started = new Map(sessions.map((x) => [x.id, x.startedAt]));
  const bySession = new Map<string, typeof allReviews>();
  for (const x of allReviews) if (x.sessionId) { const l = bySession.get(x.sessionId) ?? []; l.push(x); bySession.set(x.sessionId, l); }
  const gaps: number[] = []; let longest = 0, perfect = 0, finished = 0;
  for (const [sid, rs] of bySession) {
    let prev = started.get(sid)?.getTime() ?? rs[0].reviewedAt.getTime();
    for (const x of rs) { const g = (x.reviewedAt.getTime() - prev) / 1000; if (g > 0 && g < 120) gaps.push(g); prev = x.reviewedAt.getTime(); }
    longest = Math.max(longest, rs.at(-1)!.reviewedAt.getTime() - (started.get(sid)?.getTime() ?? rs[0].reviewedAt.getTime()));
    finished++; if (rs.every((x) => x.rating === 3)) perfect++;
  }
  const month = today.slice(0, 7);
  const monthWords = ws.filter((w) => localDate(new Date(w.introducedAt), tz).startsWith(month));
  const dayOfMonth = Number(today.slice(8, 10));
  const weeks = Array.from({ length: Math.ceil(new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate() / 7) }, (_, k) =>
    monthWords.filter((w) => Math.floor((Number(localDate(new Date(w.introducedAt), tz).slice(8, 10)) - 1) / 7) === k).length);
  const mine = ws.length;
  const rank = 1 + learners.filter((x) => x._count._all > mine).length;
  const n = learners.length + (learners.some((x) => x.userId === userId) ? 0 : 1);   // count yourself even with no words yet
  const cov = quranCoverage(ws).weighted;
  return {
    flash: {
      reviewed: allReviews.length,
      today: allReviews.filter((x) => x.localDate === today).length,
      wordsPerDay: monthWords.length ? Math.round((10 * monthWords.length) / dayOfMonth) / 10 : null,
      perfect, perfectPct: finished ? Math.round((100 * perfect) / finished) : null,
      longestMin: Math.round(longest / 60000),
      quizAvg: allReviews.length ? Math.round((100 * allReviews.filter((x) => x.rating === 3).length) / allReviews.length) : null,
      responseSec: gaps.length ? Math.round((10 * gaps.reduce((a2, b2) => a2 + b2, 0)) / gaps.length) / 10 : null,
    },
    monthWeeks: weeks, thisWeek: Math.floor((dayOfMonth - 1) / 7),
    memberSince: member?.onboardedAt?.toISOString() ?? null,
    rank: { n: rank, top: Math.min(100, Math.max(0.1, Math.round((1000 * rank) / n) / 10)) },
    rings: r,
    focus: (() => { const l = c.cat.lessons.find((x) => x.id === st.next); const ch = c.cat.chapters.find((x) => x.id === l?.chapterId); return l && ch ? { chapter: ch.titleEn, level: l.levelId } : null; })(),
    totalWords: ws.length,
    courseWords,
    streak: act.streak,
    totalMinutes: act.totalMinutes,
    accuracy: acc,
    coverage: quranCoverage(ws),
    week: act.week,
    month: act.month,
    dailyGoal: c.settings.dailyGoal,
    recall: { pct: recall, n: reviews.length },
    hardest: hardest ? { ...label(hardest.id), pct: Math.round(100 * (1 - hardest.rate)) } : null,
    easiest: easiest ? { ...label(easiest.id), pct: Math.round(100 * (1 - easiest.rate)) } : null,
    // the reference's six, each with how far along it is
    milestones: [
      { id: "first-word", icon: "trophy", label: "First Word", note: "Review your first Arabic word", pct: allReviews.length > 0 ? 100 : 0 },
      { id: "streak-5", icon: "flame", label: "5 Day Streak", note: "Study 5 days in a row", pct: Math.min(100, Math.round((100 * act.streak.best) / 5)) },
      { id: "words-100", icon: "books", label: "100 Words", note: "Learn 100 vocabulary words", pct: Math.min(100, Math.round((100 * ws.length) / 100)) },
      { id: "words-500", icon: "star", label: "500 Words", note: "Learn 500 vocabulary words", pct: Math.min(100, Math.round((100 * ws.length) / 500)) },
      { id: "quran-50", icon: "book", label: "Half the Quran", note: "Understand 50% of the Quran", pct: Math.min(100, Math.round((100 * cov) / 50)) },
      { id: "quran-80", icon: "moon", label: "Most of the Quran", note: "Understand 80% of the Quran", pct: Math.min(100, Math.round((100 * cov) / 80)) },
    ],
    lessonsPassed: passed.length, chapterDone,
  };
}

// ── Reading ────────────────────────────────────────────────────────────────

/** Save where the learner is in a chapter, or mark it read (explicit Done / Next chapter only). */
export async function reading(userId: string, body: unknown, now = new Date()) {
  const b = (body ?? {}) as { bookId?: unknown; chapterId?: unknown; anchor?: unknown; complete?: unknown };
  const cat = await Content.catalog();
  const book = cat.books.find((x) => x.id === b.bookId);
  const ch = book?.chapters.find((x) => x.id === b.chapterId);
  if (!book || !ch) throw new LearnerError("NOT_FOUND", "No such chapter");
  const ref = `${book.id}/${ch.id}`;
  const anchor = typeof b.anchor === "string" ? b.anchor.slice(0, 80) : null;
  const complete = b.complete === true;
  await db.arReading.upsert({
    where: { userId_ref: { userId, ref } },
    create: { userId, ref, anchor, completeAt: complete ? now : null },
    update: { ...(anchor ? { anchor } : {}), ...(complete ? { completeAt: now } : {}), updatedAt: now },
  });
  if (complete) {
    const { timeZone } = await settings(userId);
    const { localDate: ld } = await import("@/lib/arabic-course/stats");
    const day = ld(now, timeZone);
    const key = `${userId}:reading:${ref}:${day}`;
    await db.arActivity.upsert({ where: { idemKey: key }, create: { userId, kind: "reading", ref, localDate: day, timeZone, idemKey: key, at: now }, update: {} });
  }
  return { ok: true };
}

export async function readingState(userId: string, bookId?: string) {
  const rows = await db.arReading.findMany({ where: { userId, ...(bookId ? { ref: { startsWith: `${bookId}/` } } : {}) }, orderBy: { updatedAt: "desc" } });
  return rows.map((r) => ({ ref: r.ref, anchor: r.anchor, complete: !!r.completeAt, at: r.updatedAt.toISOString() }));
}
