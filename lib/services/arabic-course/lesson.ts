/**
 * Lessons and rule exercises: the draft that survives a reload, and the one
 * atomic, idempotent completion (spec §9 Results). The browser's own score is
 * never used: answers are regraded here from the stored content.
 */
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { grade, PASS_MARK, type Answer } from "@/lib/arabic-course/grade";
import { localDate } from "@/lib/arabic-course/stats";
import { newCard } from "@/lib/arabic-course/fsrs";
import type { Coverage } from "@/lib/arabic-course/stats";
import * as Content from "./content";
import * as Learner from "./learner";

export interface Draft {
  stage: string;                 // "start" | "concept-<n>" | "vocab" | "reading" | "quiz" | "done"
  card: number;                  // vocabulary card index
  seen: number[];                // vocabulary cards revealed
  answers: Record<string, Answer>;
  attempt: string;               // seed for stable option order; new on each retake
  version: number;               // lesson content hash it was started on
  active: number;                // active seconds in this attempt
  checked?: boolean;             // practice mode: answers already checked
}

const blankDraft = (version: number): Draft => ({ stage: "start", card: 0, seen: [], answers: {}, attempt: crypto.randomUUID(), version, active: 0 });

export async function open(userId: string, lessonId: string) {
  const c = await Learner.course(userId);
  const st = c.state.lessons.get(lessonId);
  if (!st) throw new Learner.LearnerError("NOT_FOUND", "No such lesson");
  const lesson = await Content.lesson(lessonId);
  const row = c.rows.get(lessonId);
  const full = row ? await db.arLessonProgress.findUnique({ where: { userId_lessonId: { userId, lessonId } } }) : null;
  let draft = (full?.draft as Draft | undefined) ?? null;
  const stale = !!draft && draft.version !== lesson.version;
  // a finished attempt reopens as a fresh one (a retake); its result is kept in ArAttempt
  if (!draft || !draft.attempt || draft.stage === "done") draft = blankDraft(lesson.version);
  // ... and so does a draft whose attempt was submitted but saved back afterwards (see saveDraft)
  else if (await db.arAttempt.findFirst({ where: { userId, ref: lessonId, idemKey: { startsWith: `${userId}:lesson:${lessonId}:${draft.attempt}` } }, select: { id: true } })) draft = blankDraft(lesson.version);
  const chapter = c.cat.chapters.find((ch) => ch.id === lesson.chapterId)!;
  const ws = await Learner.words(userId);
  // the dictionary details for every word the lesson shows, and nothing more
  const lex = await Content.lexicon();
  const ids = new Set<string>(lesson.words);
  for (const s of lesson.reading.sentences) for (const t of s.tokens) { if (t.lex) ids.add(t.lex); for (const g of t.seg ?? []) if (g.lex) ids.add(g.lex); }
  const words = Object.fromEntries([...ids].map((id) => lex.get(id)).filter(Boolean).map((l) => [l!.id, {
    id: l!.id, lemma: l!.lemma, gloss: l!.gloss, senses: l!.senses, tr: l!.tr, pos: l!.pos, chips: [l!.pos, ...l!.chips], forms: l!.forms,
    root: l!.root, pattern: l!.pattern, quranCount: l!.quran ? Learner.unitInfo(l!.quran)?.freq ?? null : null,
  }]));
  return {
    lesson,
    words,
    status: st,
    locked: st === "locked",
    draft,
    stale,
    passedBefore: full?.status === "passed",
    bestScore: full?.bestScore ?? null,
    chapter: { id: chapter.id, titleEn: chapter.titleEn, of: chapter.lessons.length },
    nextLessonId: nextAfter(c.cat.lessons, lessonId),
    stagesDone: [...c.stagesDone],
    wordStatus: Object.fromEntries(ws.map((w) => [w.itemId, w.status])),
    prefs: c.settings.prefs,
    bookmarked: !!(await db.arBookmark.findUnique({ where: { userId_kind_ref: { userId, kind: "lesson", ref: lessonId } } })),
  };
}

function nextAfter(ls: { id: string; globalOrder: number }[], id: string) {
  const sorted = [...ls].sort((a, b) => a.globalOrder - b.globalOrder);
  const i = sorted.findIndex((l) => l.id === id);
  return i >= 0 && i + 1 < sorted.length ? sorted[i + 1].id : null;
}

/** Save the draft. Only the shape is trusted, never a score. */
export async function saveDraft(userId: string, lessonId: string, body: unknown) {
  const c = await Learner.course(userId);
  const st = c.state.lessons.get(lessonId);
  if (!st || st === "locked") throw new Learner.LearnerError("INVALID", "This lesson is not open yet");
  const lesson = await Content.lesson(lessonId);
  const b = (body ?? {}) as Partial<Draft> & { restart?: boolean };
  // A page that closes after Submit still flushes its last draft (same attempt, stage "quiz").
  // Saving it would bring the finished attempt back, and the retake's Submit would then be
  // taken for a duplicate of it and dropped. A submitted attempt's drafts are ignored.
  if (!b.restart && typeof b.attempt === "string" && b.attempt) {
    const done = await db.arAttempt.findFirst({ where: { userId, ref: lessonId, idemKey: { startsWith: `${userId}:lesson:${lessonId}:${b.attempt}` } }, select: { id: true } });
    if (done) return { draft: null, ignored: true };
  }
  const draft: Draft = b.restart ? blankDraft(lesson.version) : {
    stage: typeof b.stage === "string" && /^(start|concept-\d+|vocab|reading|quiz|done)$/.test(b.stage) ? b.stage : "start",
    card: typeof b.card === "number" ? Math.max(0, Math.min(lesson.words.length, Math.floor(b.card))) : 0,
    seen: Array.isArray(b.seen) ? [...new Set(b.seen.filter((x): x is number => Number.isInteger(x) && x >= 0 && x < lesson.words.length))] : [],
    answers: b.answers && typeof b.answers === "object" ? pickAnswers(b.answers, lesson.quiz.map((q) => q.id)) : {},
    attempt: typeof b.attempt === "string" && b.attempt.length <= 64 ? b.attempt : crypto.randomUUID(),
    version: lesson.version,
    active: typeof b.active === "number" ? Math.max(0, Math.min(6 * 3600, Math.floor(b.active))) : 0,
  };
  await db.arLessonProgress.upsert({
    where: { userId_lessonId: { userId, lessonId } },
    create: { userId, lessonId, contentVersion: lesson.version, draft: draft as object, status: "started" },
    update: { draft: draft as object, contentVersion: lesson.version, updatedAt: new Date() },
  });
  return { draft };
}

function pickAnswers(a: object, ids: string[]): Record<string, Answer> {
  const out: Record<string, Answer> = {};
  for (const id of ids) {
    const v = (a as Record<string, unknown>)[id];
    if (typeof v === "number" || typeof v === "string") out[id] = typeof v === "string" ? v.slice(0, 400) : v;
    else if (Array.isArray(v) && v.length <= 40 && v.every((x) => typeof x === "number" || typeof x === "string")) out[id] = v as string[] | number[];
  }
  return out;
}

export interface CompletionMeta {
  newWords: string[];
  coverageBefore: Coverage;
  coverageAfter: Coverage;
  firstPass: boolean;
  totalWords: number;
}

/**
 * Submit the quiz. One transaction: the attempt, the lesson's status, the new
 * words and their review cards, the rule stages and the day's activity. The
 * client's idempotency key makes a double-click or retry return the first
 * result instead of recording twice; only the first passing attempt adds
 * words and opens the next lesson.
 */
export async function submit(userId: string, lessonId: string, body: unknown, now = new Date()) {
  const b = (body ?? {}) as { answers?: unknown; idemKey?: unknown; active?: unknown; hints?: unknown };
  const idemKey = typeof b.idemKey === "string" && b.idemKey.length >= 8 && b.idemKey.length <= 80 ? `${userId}:${b.idemKey}` : null;
  if (!idemKey) throw new Learner.LearnerError("INVALID", "Missing idempotency key");
  const prior = await db.arAttempt.findUnique({ where: { idemKey } });
  if (prior) return attemptView(prior);

  const c = await Learner.course(userId);
  const st = c.state.lessons.get(lessonId);
  if (!st || st === "locked") throw new Learner.LearnerError("INVALID", "This lesson is not open yet");
  const lesson = await Content.lesson(lessonId);
  const answers = b.answers && typeof b.answers === "object" ? pickAnswers(b.answers, lesson.quiz.map((q) => q.id)) : {};
  const g = grade(lesson.quiz, answers);
  const passed = g.score >= PASS_MARK;
  const before = await Learner.words(userId);
  const firstPass = passed && c.rows.get(lessonId)?.status !== "passed";
  const have = new Set(before.map((w) => w.itemId));
  const newWords = firstPass ? lesson.words.filter((w) => !have.has(w)) : [];
  const tz = c.settings.timeZone;

  let attemptId = "";
  try {
    await db.$transaction(async (tx) => {
      const a = await tx.arAttempt.create({
        data: {
          userId, kind: "lesson", ref: lessonId, contentVersion: lesson.version, answers: answers as object,
          results: { results: g.results } as object, earned: g.earned, possible: g.possible, score: g.score, passed,
          activeSeconds: typeof b.active === "number" ? Math.max(0, Math.min(6 * 3600, Math.floor(b.active))) : 0,
          hints: typeof b.hints === "number" ? Math.max(0, Math.floor(b.hints)) : 0, idemKey,
        },
      });
      attemptId = a.id;
      const cur = await tx.arLessonProgress.findUnique({ where: { userId_lessonId: { userId, lessonId } } });
      const draft = (cur?.draft as Draft | undefined) ?? blankDraft(lesson.version);
      await tx.arLessonProgress.upsert({
        where: { userId_lessonId: { userId, lessonId } },
        create: { userId, lessonId, contentVersion: lesson.version, draft: { ...draft, stage: "done" } as object, status: passed ? "passed" : "started", bestScore: g.score, firstPassAt: passed ? now : null },
        update: {
          draft: { ...draft, stage: "done" } as object,
          bestScore: Math.max(cur?.bestScore ?? 0, g.score),
          ...(firstPass ? { status: "passed", firstPassAt: now } : {}),
          updatedAt: now,
        },
      });
      if (firstPass) {
        for (const w of lesson.words) {
          const existing = await tx.arWord.findUnique({ where: { userId_itemId: { userId, itemId: w } } });
          if (!existing) await tx.arWord.create({ data: { userId, itemId: w, origin: "lesson", originRef: lessonId, introducedAt: now } });
          else if (existing.removedAt) await tx.arWord.update({ where: { userId_itemId: { userId, itemId: w } }, data: { removedAt: null } });
          const card = await tx.arCard.findUnique({ where: { userId_itemId: { userId, itemId: w } } });
          if (!card) {
            const nc = newCard(now);
            await tx.arCard.create({ data: { userId, itemId: w, due: nc.due, stability: 0, difficulty: 0, state: 0 } });
          }
        }
        for (const s of lesson.stages ?? []) {
          const [ruleId, k] = s.split("@");
          const rp = await tx.arRuleProgress.findUnique({ where: { userId_ruleId: { userId, ruleId } } });
          if (!rp) await tx.arRuleProgress.create({ data: { userId, ruleId, introducedAt: now, stagesDone: [k] } });
          else if (!rp.stagesDone.includes(k)) await tx.arRuleProgress.update({ where: { userId_ruleId: { userId, ruleId } }, data: { stagesDone: [...rp.stagesDone, k], introducedAt: rp.introducedAt ?? now, updatedAt: now } });
        }
      }
      if (passed) {
        const day = localDate(now, tz);
        const key = `${userId}:lesson:${lessonId}:${day}`;
        await tx.arActivity.upsert({ where: { idemKey: key }, create: { userId, kind: "lesson", ref: lessonId, localDate: day, timeZone: tz, idemKey: key, at: now }, update: {} });
      }
    });
  } catch (e) {
    // a concurrent request with the same key won the race: return its result
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      const again = await db.arAttempt.findUnique({ where: { idemKey } });
      if (again) return attemptView(again);
    }
    throw e;
  }
  const after = firstPass ? await Learner.words(userId) : before;
  const meta: CompletionMeta = {
    newWords, firstPass,
    coverageBefore: Learner.quranCoverage(before),
    coverageAfter: Learner.quranCoverage(after),
    totalWords: after.length,
  };
  const saved = await db.arAttempt.update({ where: { id: attemptId }, data: { results: { results: g.results, meta } as object } });
  return attemptView(saved);
}

type AttemptRow = Awaited<ReturnType<typeof db.arAttempt.findUnique>> & object;
function attemptView(a: AttemptRow) {
  const r = a.results as unknown as { results: unknown[]; meta?: CompletionMeta };
  return { attemptId: a.id, ref: a.ref, score: a.score, passed: a.passed, earned: a.earned, possible: a.possible, results: r.results, meta: r.meta ?? null, activeSeconds: a.activeSeconds, at: a.createdAt.toISOString() };
}

/** The results screen: the latest attempt (or a named one) and live word rows. Reopening never records anything. */
export async function results(userId: string, lessonId: string, attemptId?: string) {
  const a = attemptId
    ? await db.arAttempt.findFirst({ where: { id: attemptId, userId, kind: "lesson", ref: lessonId } })
    : await db.arAttempt.findFirst({ where: { userId, kind: "lesson", ref: lessonId }, orderBy: { createdAt: "desc" } });
  if (!a) throw new Learner.LearnerError("NOT_FOUND", "No attempt yet");
  const view = attemptView(a);
  const lesson = await Content.lesson(lessonId);
  const c = await Learner.course(userId);
  const [ws, act] = await Promise.all([Learner.words(userId), Learner.activity(userId, c.settings.timeZone)]);
  const byId = new Map(ws.map((w) => [w.itemId, w]));
  return {
    attempt: view,
    lesson: { id: lesson.id, titleEn: lesson.titleEn, titleAr: lesson.titleAr, quiz: lesson.quiz },
    words: lesson.words.map((id) => byId.get(id)).filter(Boolean),
    streak: act.streak,
    week: act.week,
    nextLessonId: c.state.next,
    nextAfterThis: nextAfter(c.cat.lessons, lessonId),
  };
}

// ── Rule exercises ─────────────────────────────────────────────────────────

export async function submitRule(userId: string, ruleId: string, body: unknown, now = new Date()) {
  const b = (body ?? {}) as { answers?: unknown; idemKey?: unknown; active?: unknown };
  const idemKey = typeof b.idemKey === "string" && b.idemKey.length >= 8 && b.idemKey.length <= 80 ? `${userId}:${b.idemKey}` : null;
  if (!idemKey) throw new Learner.LearnerError("INVALID", "Missing idempotency key");
  const prior = await db.arAttempt.findUnique({ where: { idemKey } });
  if (prior) return attemptView(prior);
  const rule = await Content.rule(ruleId);
  const answers = b.answers && typeof b.answers === "object" ? pickAnswers(b.answers, rule.exercises.map((q) => q.id)) : {};
  const g = grade(rule.exercises, answers);
  const a = await db.$transaction(async (tx) => {
    const att = await tx.arAttempt.create({
      data: { userId, kind: "rule", ref: ruleId, contentVersion: (rule as unknown as { version: number }).version ?? 0, answers: answers as object, results: { results: g.results } as object, earned: g.earned, possible: g.possible, score: g.score, passed: g.score >= 80, activeSeconds: 0, idemKey },
    });
    const rp = await tx.arRuleProgress.findUnique({ where: { userId_ruleId: { userId, ruleId } } });
    const best = Math.max(rp?.practiceBest ?? 0, g.score);
    const allStages = rule.stages.every((s) => rp?.stagesDone.includes(String(s.k)));
    // practice alone never introduces a rule or completes a stage (spec §11)
    await tx.arRuleProgress.upsert({
      where: { userId_ruleId: { userId, ruleId } },
      create: { userId, ruleId, practiceBest: g.score, stagesDone: [] },
      update: { practiceBest: best, ...(allStages && best >= 80 && !rp?.masteredAt ? { masteredAt: now } : {}), updatedAt: now },
    });
    return att;
  });
  return attemptView(a);
}
