/**
 * The A-level study workspace (kind 'alevel'): curriculum, school position,
 * evidence, sessions and the day's plan. Pure rules live in lib/alevel; this
 * file reads and writes the database and checks access.
 *
 * Sessions are dynamic: a session keeps a log of what was done, and the next
 * task is worked out fresh after each one, for the time that is left.
 */

import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { getWorkspaceWithRole } from "@/lib/services/workspaces.service";
import { asCurriculum, index, objectiveName, type Index, type SubjectId } from "@/lib/alevel/curriculum";
import { masteryMap, EMPTY, isSecure, type Dimension, type Evidence, type Mastery, type State } from "@/lib/alevel/mastery";
import { asSchool, objectiveStatus, unitStatus, hasPosition, teachersOf, type School, type SchoolStatus, type Teacher, type Assessment } from "@/lib/alevel/school";
import { candidates, keepsTopic, plan, BASE, DEFAULT_PREFS, type Energy, type Mode, type Prefs, type Task } from "@/lib/alevel/scheduler";
import { NEW_PER_DAY } from "@/lib/alevel/cards";
import { LAB, labFor } from "@/lib/alevel/lab";
import { pageKeyOf, specOf } from "@/lib/alevel/spec";
import { byPlacement, openReason, placeDeck } from "@/lib/alevel/deck-place";
import { hasNotes, introFor, notesFor } from "@/lib/alevel/notes";
import { QUAL, estimate, fullSets, gradePapers, seriesLabel, type Boundaries, type OfficialAttempt } from "@/lib/alevel/grades";
import { resources as listResources, byObjective, bundleId, bundleParts, questionKeys, type Resource } from "@/lib/alevel/resources";
import { asCatalog, type Catalog } from "@/lib/dunya/catalog";
import { isCategory, categoryLabel } from "@/lib/alevel/mistakes";
import { PLAN_ID } from "@/lib/dunya/gate";

export class ALevelError extends Error {
  constructor(message: string, public readonly code: "NOT_FOUND" | "FORBIDDEN" | "INVALID" | "UNAVAILABLE" | "CONFLICT") {
    super(message);
    this.name = "ALevelError";
  }
}

export async function gate(workspaceId: string, userId: string) {
  const g = await getWorkspaceWithRole(workspaceId, userId);
  if (g.workspace.kind !== "alevel") throw new ALevelError("This isn't an A-level workspace.", "NOT_FOUND");
  return g;
}

/* ── The curriculum and the paper list, cached by version ── */

let cached: { version: number; ix: Index; checked: number } | null = null;
export async function curriculum(): Promise<Index> {
  const now = Date.now();
  if (cached && now - cached.checked < 60_000) return cached.ix;
  const head = await db.alCurriculum.findUnique({ where: { id: "alevel" }, select: { version: true } });
  if (!head) throw new ALevelError("The curriculum hasn't been loaded yet.", "UNAVAILABLE");
  if (cached && cached.version === head.version) { cached.checked = now; return cached.ix; }
  const row = await db.alCurriculum.findUnique({ where: { id: "alevel" } });
  const c = asCurriculum(row?.data);
  if (!row || !c) throw new ALevelError("The curriculum couldn't be read.", "UNAVAILABLE");
  cached = { version: row.version, ix: index(c), checked: now };
  return cached.ix;
}

let catalogCache: { at: number; catalog: Catalog } | null = null;
export async function catalog(): Promise<Catalog> {
  if (catalogCache && Date.now() - catalogCache.at < 300_000) return catalogCache.catalog;
  const row = await db.dunyaPlan.findUnique({ where: { id: PLAN_ID }, select: { catalog: true } }).catch(() => null);
  catalogCache = { at: Date.now(), catalog: asCatalog(row?.catalog) };
  return catalogCache.catalog;
}

/* ── State ── */

const MODES: Mode[] = ["recommended", "catch_up", "get_ahead", "exam", "review", "weakness", "maintenance"];
const ENERGY: Energy[] = ["low", "normal", "high"];
const SUBJECTS: SubjectId[] = ["biology", "chemistry", "maths"];

const unitList = (v: unknown) => Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string" && /^(H432|9BN0|9MA0)\/[\w.-]{1,30}$/.test(x)))].slice(0, 400) : [];

export function asPrefs(raw: unknown): Prefs {
  const p = (raw ?? {}) as Partial<Prefs>;
  return {
    minutes: p.minutes === null ? null : typeof p.minutes === "number" && p.minutes >= 5 && p.minutes <= 600 ? Math.round(p.minutes) : DEFAULT_PREFS.minutes,
    energy: ENERGY.includes(p.energy as Energy) ? p.energy as Energy : "normal",
    mode: MODES.includes(p.mode as Mode) ? p.mode as Mode : "recommended",
    subject: SUBJECTS.includes(p.subject as SubjectId) ? p.subject as SubjectId : null,
    ahead: typeof p.ahead === "number" && p.ahead >= 1 && p.ahead <= 4 ? Math.round(p.ahead) : 1,
    cardsOpen: unitList(p.cardsOpen), cardsClosed: unitList(p.cardsClosed),
  };
}

export async function state(workspaceId: string, userId: string) {
  const row = await db.alState.findUnique({ where: { workspaceId_userId: { workspaceId, userId } } });
  return { school: asSchool(row?.school), prefs: asPrefs(row?.prefs), onboardedAt: row?.onboardedAt ?? null };
}

async function evidenceOf(workspaceId: string, userId: string): Promise<Evidence[]> {
  const rows = await db.alEvidence.findMany({
    where: { workspaceId, userId },
    select: { objectiveId: true, dimension: true, source: true, ref: true, score: true, independent: true, selfMarked: true, unseen: true, at: true },
    orderBy: { at: "asc" },
  });
  return rows.map((r) => ({ ...r, dimension: r.dimension as Dimension }));
}

/* ── Flashcards in the plan ── */

/** Reviews due now, and today's share of new cards (lib/alevel/cards.ts NEW_PER_DAY). */
async function cardsDue(workspaceId: string, userId: string, now: Date, openDecks: string[]) {
  const day = new Date(now); day.setHours(0, 0, 0, 0);
  const [due, introduced, fresh, waiting] = await Promise.all([
    db.alCard.count({ where: { workspaceId, userId, suspended: false, state: { not: 0 }, due: { lte: now } } }),
    db.alCardReview.count({ where: { userId, state: 0, at: { gte: day }, source: "app" } }),
    db.alCard.count({ where: { workspaceId, userId, suspended: false, state: 0, deckId: { in: openDecks } } }),
    db.alCard.count({ where: { workspaceId, userId, suspended: false, state: 0, deckId: { notIn: openDecks } } }),
  ]);
  return { due, fresh: Math.min(fresh, Math.max(0, NEW_PER_DAY - introduced)), waiting };
}

/** Every deck: where it sits in the specification, and whether its new cards are in play yet. */
async function deckPlan(workspaceId: string, userId: string, ix: Index, school: School, prefs: Prefs, mastery: Map<string, Mastery>) {
  const decks = await db.alDeck.findMany({ where: { workspaceId, userId }, select: { id: true, name: true, source: true, createdAt: true } });
  return decks
    .map((d) => { const p = placeDeck(ix, d.name); return { ...d, place: p, open: openReason(ix, school, mastery, prefs, p.unit) }; })
    .sort((a, b) => byPlacement(a.place, b.place) || a.createdAt.getTime() - b.createdAt.getTime());
}

/** Due flashcards as a task: first in a session, about eight seconds a review, longer for new cards. */
function cardsTask(cards: { due: number; fresh: number }, now: Date): Task | null {
  const n = cards.due + cards.fresh;
  if (!n) return null;
  const mins = Math.min(25, Math.max(3, Math.ceil((cards.due * 8 + cards.fresh * 20) / 60)));
  return {
    key: `cards:${now.toISOString().slice(0, 10)}`, kind: "cards", reason: "cards",
    why: `${cards.due ? `${cards.due} due` : ""}${cards.due && cards.fresh ? " and " : ""}${cards.fresh ? `${cards.fresh} new` : ""}. They come back just before you'd forget them.`,
    subject: "maths", unit: "", focus: [], objectives: [], resource: null,
    minutes: [Math.max(2, Math.round(mins * 0.7)), Math.round(mins * 1.3)], score: BASE.cards,
  };
}

/** Everything the scheduler needs, read once. */
export async function context(workspaceId: string, userId: string, now = new Date()) {
  await gate(workspaceId, userId);
  const [ix, cat, st, ev, attempts, sessions] = await Promise.all([
    curriculum(), catalog(), state(workspaceId, userId), evidenceOf(workspaceId, userId),
    db.alAttempt.findMany({ where: { workspaceId, userId }, select: { ref: true, at: true }, orderBy: { at: "asc" } }),
    db.alSession.findMany({ where: { workspaceId, userId, startedAt: { gte: new Date(now.getTime() - 2 * 86_400_000) } }, orderBy: { startedAt: "desc" }, take: 10 }),
  ]);
  const mastery = masteryMap(ev, now);
  const decks = await deckPlan(workspaceId, userId, ix, st.school, st.prefs, mastery);
  const cards = await cardsDue(workspaceId, userId, now, decks.filter((d) => d.open).map((d) => d.id));
  const res = listResources(ix, cat);
  const used = new Map<string, Date>();
  for (const a of attempts) used.set(a.ref, a.at);
  const recent: { unit: string; at: Date }[] = [];
  for (const s of sessions) for (const t of asLog(s.tasks)) if (t.doneAt) recent.push({ unit: t.task.unit, at: new Date(t.doneAt) });
  return { ix, catalog: cat, ...st, evidence: ev, mastery, resources: res, byObj: byObjective(res), used, recent, sessions, now, cards, decks };
}
type Ctx = Awaited<ReturnType<typeof context>>;

/* ── Resources by id, question sets included ── */

/** A resource by id; a question set ("qs:…") becomes one resource holding its questions. */
function resolveRes(list: Resource[], id: string | null): (Resource & { items?: Resource[] }) | null {
  if (!id) return null;
  if (!id.startsWith("qs:")) return list.find((r) => r.id === id) ?? null;
  const items = bundleParts(id).map((q) => list.find((r) => r.id === q)).filter(Boolean) as Resource[];
  if (!items.length) return null;
  return {
    ...items[0], id, kind: "question", title: items.map((r) => r.title).join("; "), items,
    objectives: [...new Set(items.flatMap((r) => r.objectives))], marks: items.reduce((n, r) => n + (r.marks ?? 0), 0),
    minutes: items.reduce((n, r) => n + (r.minutes ?? 0), 0), files: [], paperQuestions: items.flatMap((r) => r.paperQuestions ?? []),
  };
}

/* ── Sessions ── */

export interface LogEntry { task: Task; status: "doing" | "done" | "skipped"; startedAt: string; doneAt?: string }
function asLog(raw: unknown): LogEntry[] {
  return Array.isArray(raw) ? (raw as LogEntry[]).filter((e) => e && e.task && typeof e.task.key === "string") : [];
}

/** The session still going, if any: started in the last 12 hours and not ended. */
async function openSession(workspaceId: string, userId: string) {
  return db.alSession.findFirst({
    where: { workspaceId, userId, endedAt: null, updatedAt: { gte: new Date(Date.now() - 12 * 3_600_000) } },
    orderBy: { startedAt: "desc" },
  });
}

function inputFor(c: Ctx, prefs: Prefs, skip?: Set<string>) {
  return { ix: c.ix, school: c.school, mastery: c.mastery, resources: c.byObj, prefs, now: c.now, recent: c.recent, used: c.used, skip };
}

/** A session's mode column holds "unit:<id>" when it was started on one topic. */
const UNIT_SCOPE = "unit:";
/** The prefs a session runs on: a topic session stays on its unit, under the plain recommended mode. */
function sessionPrefs(base: Prefs, energy: string, mode: string): Prefs {
  if (mode.startsWith(UNIT_SCOPE)) return { ...asPrefs({ ...base, energy, mode: "recommended" }), unit: mode.slice(UNIT_SCOPE.length), subject: null };
  return asPrefs({ ...base, energy, mode });
}

/** Minutes spent on a log so far, counting finished tasks at their estimate. */
const spent = (log: LogEntry[]) => log.filter((e) => e.status === "done").reduce((n, e) => n + (e.task.minutes[0] + e.task.minutes[1]) / 2, 0);

/** The next task for a session: worked out fresh, for the time that is left. */
function nextTask(c: Ctx, prefs: Prefs, log: LogEntry[], minutes: number | null): Task | null {
  /* A topic session stays on the topic and on the work you chose: no flashcards, no reviews slipped in.
     They wait in the plan for a session you start without picking a topic. */
  const topic = !!prefs.unit;
  if (!topic && !log.some((e) => e.task.kind === "cards")) {
    const ct = cardsTask(c.cards, c.now);
    if (ct) return ct;
  }
  const skip = new Set(log.map((e) => e.task.key));
  const usedRes = new Set(log.map((e) => e.task.resource).filter(Boolean) as string[]);
  const left = minutes == null ? null : Math.max(0, minutes - spent(log));
  if (left != null && left < 5) return null;
  const all = candidates(inputFor(c, { ...prefs, minutes: left }, skip)).filter((t) => t.kind !== "setup" && !(t.resource && usedRes.has(t.resource)) && keepsTopic(t, prefs));
  const fits = left == null ? all : all.filter((t) => t.minutes[0] <= left + 10);
  /* Keep the subjects turning: lean away from the one just studied. */
  const last = log.at(-1)?.task.subject;
  const scored = fits.map((t) => ({ t, s: t.score - (t.subject === last && t.reason !== "review" ? 12 : 0) })).sort((a, b) => b.s - a.s);
  return scored[0]?.t ?? null;
}

export async function startSession(workspaceId: string, userId: string, body: unknown) {
  const c = await context(workspaceId, userId);
  const b = (body ?? {}) as { minutes?: unknown; energy?: unknown; mode?: unknown; subject?: unknown; task?: unknown };
  const prefs = asPrefs({ ...c.prefs, ...("minutes" in b ? { minutes: b.minutes } : {}), energy: b.energy ?? c.prefs.energy, mode: b.mode ?? c.prefs.mode, subject: "subject" in b ? b.subject : c.prefs.subject });
  const open = await openSession(workspaceId, userId);
  if (open) await db.alSession.update({ where: { id: open.id }, data: { endedAt: new Date() } });
  /* Starting from a chosen task (from the plan or the curriculum), or the best one. */
  let first: Task | null = null;
  if (typeof b.task === "string") first = candidates(inputFor(c, prefs)).find((t) => t.key === b.task) ?? null;
  if (!first && typeof b.task === "string" && b.task.startsWith("cards:")) first = cardsTask(c.cards, c.now);
  if (!first) first = cardsTask(c.cards, c.now) ?? plan(inputFor(c, prefs)).tasks[0] ?? null;
  if (!first || first.kind === "setup") throw new ALevelError("Tell me where your classes are first.", "INVALID");
  const log: LogEntry[] = [{ task: first, status: "doing", startedAt: new Date().toISOString() }];
  /* Picking a task (not flashcards, not catching up) makes this a session on that task's topic: Next keeps to it. */
  const chosen = typeof b.task === "string" && first.key === b.task && first.kind !== "cards" && first.unit && prefs.mode !== "catch_up";
  const s = await db.alSession.create({
    data: { workspaceId, userId, minutes: prefs.minutes, energy: prefs.energy, mode: chosen ? `${UNIT_SCOPE}${first.unit}` : prefs.mode, tasks: log as object[] },
  });
  return { id: s.id };
}

/** Start a session on one objective or unit from the curriculum: learn it, practise it, or test it. */
export async function startOn(workspaceId: string, userId: string, body: unknown) {
  const c = await context(workspaceId, userId);
  const b = (body ?? {}) as { unit?: unknown; action?: unknown; objectives?: unknown };
  const unitId = typeof b.unit === "string" ? b.unit : "";
  const unit = c.ix.unit.get(unitId);
  if (!unit) throw new ALevelError("That unit isn't in the curriculum.", "NOT_FOUND");
  const action = b.action === "practise" || b.action === "test" ? b.action : "learn";
  /* A notes page names its own spec points; they must be of this unit's subject. */
  const chosen = Array.isArray(b.objectives) ? b.objectives.filter((x): x is string => typeof x === "string" && c.ix.subjectOf.get(x) === c.ix.unitSubject.get(unitId)).slice(0, 12) : [];
  const objs = chosen.length ? chosen : (c.ix.inUnit.get(unitId) ?? []).map((o) => o.id);
  const focus = action === "learn" ? (chosen.length ? chosen.slice(0, 6) : objs.filter((id) => !isSecure((c.mastery.get(id) ?? EMPTY).state)).slice(0, 4)) : objs;
  const pool = new Map<string, Resource>();
  for (const id of objs) for (const r of c.byObj.get(id) ?? []) pool.set(r.id, r);
  /* Practice is a few unseen questions when the topic has any; a test is a whole paper. */
  const qs = action === "practise" ? [...pool.values()].filter((r) => r.kind === "question").sort((x, y) => (c.used.has(x.id) ? 1 : 0) - (c.used.has(y.id) ? 1 : 0) || x.id.localeCompare(y.id, undefined, { numeric: true })) : [];
  let picked: Resource[] = [], marksSoFar = 0;
  for (const q of qs) { if (picked.length >= 4 || marksSoFar >= 14) break; picked.push(q); marksSoFar += q.marks ?? 0; }
  const res = action === "learn" ? null
    : picked.length ? resolveRes(c.resources, bundleId(picked.map((r) => r.id)))
    : [...pool.values()].filter((r) => r.kind !== "question").sort((x, y) => (action === "test" ? (y.kind === "paper" ? 1 : 0) - (x.kind === "paper" ? 1 : 0) : (y.kind === "booklet" ? 1 : 0) - (x.kind === "booklet" ? 1 : 0)) || ((c.used.has(x.id) ? 1 : 0) - (c.used.has(y.id) ? 1 : 0)))[0] ?? null;
  const mins = res ? (res.kind === "paper" || res.kind === "question" ? res.minutes ?? 60 : 30) : Math.min(45, Math.max(15, (focus.length || 1) * 20));
  const task: Task = {
    key: `${action === "learn" ? "learn" : action === "test" ? "check" : "practise"}:chosen:${res?.id ?? (focus.join(",") || unitId)}`,
    kind: action === "learn" ? "learn" : action === "test" ? "check" : "practise", reason: "current",
    why: "You chose this.", subject: c.ix.unitSubject.get(unitId) as SubjectId, unit: unitId,
    focus: focus.length ? focus : objs, objectives: res ? [...new Set([...focus, ...res.objectives])] : (focus.length ? focus : objs),
    resource: res?.id ?? null, minutes: [Math.round(mins * 0.8), Math.round(mins * 1.2)], score: 0,
  };
  const open = await openSession(workspaceId, userId);
  if (open) await db.alSession.update({ where: { id: open.id }, data: { endedAt: new Date() } });
  const s = await db.alSession.create({
    /* The session remembers its topic, so every task after this one stays on it (see sessionPrefs). */
    data: { workspaceId, userId, minutes: c.prefs.minutes, energy: c.prefs.energy, mode: `${UNIT_SCOPE}${unitId}`, tasks: [{ task, status: "doing", startedAt: new Date().toISOString() }] as object[] },
  });
  return { id: s.id };
}

async function ownSession(workspaceId: string, userId: string, id: string) {
  const s = await db.alSession.findFirst({ where: { id, workspaceId, userId } });
  if (!s) throw new ALevelError("That session isn't here.", "NOT_FOUND");
  return s;
}

/** Finish (or skip) the current task and move to the next one worked out fresh. */
export async function advance(workspaceId: string, userId: string, id: string, body: unknown) {
  const s = await ownSession(workspaceId, userId, id);
  if (s.endedAt) throw new ALevelError("This session has ended.", "CONFLICT");
  const b = (body ?? {}) as { key?: unknown; status?: unknown; minutes?: unknown };
  const log = asLog(s.tasks);
  const cur = log.find((e) => e.status === "doing");
  if (!cur || cur.task.key !== b.key) throw new ALevelError("That task isn't the current one.", "CONFLICT");
  cur.status = b.status === "skipped" ? "skipped" : "done";
  cur.doneAt = new Date().toISOString();
  let minutes = s.minutes;
  if (typeof b.minutes === "number" && b.minutes >= 5 && b.minutes <= 600) minutes = spent(log) + Math.round(b.minutes);
  const c = await context(workspaceId, userId);
  const prefs = sessionPrefs(c.prefs, s.energy, s.mode);
  const next = b.status === "stop" ? null : nextTask(c, prefs, log, minutes);
  if (next) log.push({ task: next, status: "doing", startedAt: new Date().toISOString() });
  await db.alSession.update({ where: { id }, data: { tasks: log as object[], minutes, updatedAt: new Date() } });
  return { next: !!next };
}

export async function endSession(workspaceId: string, userId: string, id: string) {
  const s = await ownSession(workspaceId, userId, id);
  const log = asLog(s.tasks).map((e) => (e.status === "doing" ? { ...e, status: "skipped" as const, doneAt: new Date().toISOString() } : e));
  await db.alSession.update({ where: { id }, data: { endedAt: s.endedAt ?? new Date(), tasks: log as object[] } });
  return { ok: true };
}

/* ── Evidence ── */

function idem(v: unknown): string {
  if (typeof v !== "string" || v.length < 8 || v.length > 100) throw new ALevelError("A request key is needed.", "INVALID");
  return v;
}

/** "I've studied these": exposure only. Learning has started; nothing is shown yet. */
export async function recordStudy(workspaceId: string, userId: string, body: unknown) {
  await gate(workspaceId, userId);
  const ix = await curriculum();
  const b = (body ?? {}) as { objectives?: unknown; sessionId?: unknown; idem?: unknown; confidence?: unknown };
  const key = idem(b.idem);
  const ids = Array.isArray(b.objectives) ? (b.objectives as unknown[]).filter((x): x is string => typeof x === "string" && ix.objective.has(x)).slice(0, 40) : [];
  if (!ids.length) throw new ALevelError("Nothing to record.", "INVALID");
  const sessionId = typeof b.sessionId === "string" ? b.sessionId : null;
  /* Optional self-rating per objective: kept, but as self-report ("self"), never as evidence. */
  const conf = (b.confidence ?? {}) as Record<string, unknown>;
  const rows: Prisma.AlEvidenceCreateManyInput[] = ids.flatMap((id, i) => {
    const out: Prisma.AlEvidenceCreateManyInput[] = [{ workspaceId, userId, objectiveId: id, dimension: "exposure", source: "lesson", score: null, sessionId, idemKey: `${key}:${i}` }];
    const c = conf[id];
    if (c === 0 || c === 0.5 || c === 1) out.push({ workspaceId, userId, objectiveId: id, dimension: "self", source: "lesson", score: c, sessionId, idemKey: `${key}:${i}:self` });
    return out;
  });
  await db.alEvidence.createMany({ data: rows, skipDuplicates: true });
  return { ok: true };
}

/**
 * Blank-page recall: written or drawn from memory, then ticked against the
 * specification's points. Self-marked recall evidence, one row per objective,
 * scored by the share of its points remembered.
 */
export async function recordRecall(workspaceId: string, userId: string, body: unknown) {
  await gate(workspaceId, userId);
  const ix = await curriculum();
  const b = (body ?? {}) as { scores?: unknown; sessionId?: unknown; idem?: unknown };
  const key = idem(b.idem);
  const scores = (b.scores && typeof b.scores === "object" ? b.scores : {}) as Record<string, unknown>;
  const rows = Object.entries(scores)
    .filter(([id, v]) => ix.objective.has(id) && typeof v === "number" && v >= 0 && v <= 1)
    .slice(0, 40)
    .map(([id, v], i) => ({
      workspaceId, userId, objectiveId: id, dimension: "recall", source: "recall", score: v as number,
      independent: true, selfMarked: true, unseen: true, sessionId: typeof b.sessionId === "string" ? b.sessionId : null, idemKey: `${key}:${i}`,
    }));
  if (!rows.length) throw new ALevelError("Nothing to record.", "INVALID");
  await db.alEvidence.createMany({ data: rows, skipDuplicates: true });
  return { ok: true };
}

/**
 * An answer the laboratory checked itself: a molecule's shape, a gradient, a
 * titration's concentration. Independent, not self-marked, one objective at a
 * time, only for objectives the module is tied to.
 */
export async function recordLab(workspaceId: string, userId: string, body: unknown) {
  await gate(workspaceId, userId);
  const b = (body ?? {}) as { module?: unknown; results?: unknown; sessionId?: unknown; idem?: unknown };
  const key = idem(b.idem);
  const mod = LAB.find((m) => m.id === b.module);
  if (!mod) throw new ALevelError("Unknown lab module.", "NOT_FOUND");
  const results = Array.isArray(b.results) ? (b.results as { objective?: unknown; correct?: unknown }[]).slice(0, 20) : [];
  const rows = results
    .filter((r) => typeof r.objective === "string" && mod.objectives.includes(r.objective) && typeof r.correct === "boolean")
    .map((r, i) => ({
      workspaceId, userId, objectiveId: r.objective as string, dimension: "understanding", source: "lab", ref: `lab:${mod.id}`,
      score: r.correct ? 1 : 0, independent: true, selfMarked: false, unseen: true,
      sessionId: typeof b.sessionId === "string" ? b.sessionId : null, idemKey: `${key}:${i}`,
    }));
  if (!rows.length) throw new ALevelError("Nothing to record.", "INVALID");
  await db.alEvidence.createMany({ data: rows, skipDuplicates: true });
  return { ok: true };
}

const RATING: Record<string, number> = { all: 1, most: 0.75, half: 0.5, little: 0.2 };

/**
 * A paper or booklet section, marked. A paper is marked as a total out of
 * its marks (and so counts for every objective it tests, at the stricter
 * whole-paper thresholds); a booklet section, which comes without answers,
 * is rated by the student.
 */
export async function recordAttempt(workspaceId: string, userId: string, body: unknown) {
  await gate(workspaceId, userId);
  const [ix, cat] = await Promise.all([curriculum(), catalog()]);
  const b = (body ?? {}) as { resource?: unknown; marks?: unknown; maxMarks?: unknown; parts?: unknown; mistakes?: unknown; rating?: unknown; assisted?: unknown; unseen?: unknown; minutes?: unknown; focus?: unknown; sessionId?: unknown; idem?: unknown };
  const key = idem(b.idem);
  const res = listResources(ix, cat).find((r) => r.id === b.resource);
  if (!res) throw new ALevelError("That paper or booklet isn't on the list.", "NOT_FOUND");
  const assisted = b.assisted === true, unseen = b.unseen !== false;
  const sessionId = typeof b.sessionId === "string" ? b.sessionId : null;
  const dimension = res.kind === "booklet" ? "standard" : "exam";

  let marks: number | null = null, maxMarks: number | null = null, score: number;
  /* Evidence by objective: the marks it got out of the marks it could have got. */
  const per = new Map<string, { got: number; max: number; parts: string[] }>();
  let questions: object[] = [];
  const partsIn = b.parts && typeof b.parts === "object" ? b.parts as Record<string, unknown> : null;

  if ((res.kind === "paper" || res.kind === "question") && partsIn && res.paperQuestions) {
    /* Marked question by question. Every part needs a mark. */
    const mistakes = (b.mistakes && typeof b.mistakes === "object" ? b.mistakes : {}) as Record<string, unknown>;
    let got = 0, max = 0;
    const rows: { id: string; label: string; marks: number; max: number; category: string | null; objectives: string[] }[] = [];
    for (const q of res.paperQuestions) for (const p of q.parts) {
      const m = partsIn[p.id];
      if (typeof m !== "number" || !Number.isFinite(m) || m < 0 || m > p.marks) throw new ALevelError(`Question ${p.label} needs a mark from 0 to ${p.marks}.`, "INVALID");
      got += m; max += p.marks;
      const category = m < p.marks && isCategory(res.subject, mistakes[p.id]) ? String(mistakes[p.id]) : null;
      rows.push({ id: p.id, label: p.label, marks: m, max: p.marks, category, objectives: p.objectives });
      for (const o of p.objectives) {
        if (!ix.objective.has(o)) continue;
        const e = per.get(o) ?? { got: 0, max: 0, parts: [] };
        e.got += m; e.max += p.marks; e.parts.push(p.id);
        per.set(o, e);
      }
    }
    marks = got; maxMarks = max; score = max ? got / max : 0;
    questions = rows;
  } else if (res.kind === "paper" || res.kind === "question") {
    maxMarks = typeof b.maxMarks === "number" && b.maxMarks > 0 ? b.maxMarks : res.marks;
    if (!maxMarks || typeof b.marks !== "number" || b.marks < 0 || b.marks > maxMarks) throw new ALevelError(`Enter a mark between 0 and ${maxMarks ?? "the total"}.`, "INVALID");
    marks = b.marks;
    score = marks / maxMarks;
  } else {
    const r = RATING[String(b.rating)];
    if (r == null) throw new ALevelError("Say how it went.", "INVALID");
    score = r;
    questions = [{ rating: String(b.rating) }];
  }
  const focus = Array.isArray(b.focus) ? (b.focus as unknown[]).filter((x): x is string => typeof x === "string" && res.objectives.includes(x)) : [];
  /* A paper marked as a total tests its whole range; a booklet rating is about what was practised. */
  const targets = res.kind === "booklet" ? (focus.length ? focus : res.objectives) : res.objectives;

  return db.$transaction(async (tx) => {
    const existing = await tx.alAttempt.findUnique({ where: { idemKey: key } });
    if (existing) return { id: existing.id, score };
    const a = await tx.alAttempt.create({
      data: {
        workspaceId, userId, kind: res.kind, ref: res.id, marks, maxMarks, unseen, assisted, selfMarked: true,
        minutes: typeof b.minutes === "number" ? Math.round(b.minutes) : null, sessionId, idemKey: key, questions,
      },
    });
    const data: Prisma.AlEvidenceCreateManyInput[] = per.size
      ? [...per].map(([id, e], i) => ({
          workspaceId, userId, objectiveId: id, dimension, source: res.kind, ref: `${res.id}#q${e.parts.join(",")}`, score: e.got / e.max,
          independent: !assisted, selfMarked: true, unseen, attemptId: a.id, sessionId, idemKey: `${key}:${i}`,
        }))
      : targets.map((id, i) => ({
          workspaceId, userId, objectiveId: id, dimension, source: res.kind, ref: res.id, score,
          independent: !assisted, selfMarked: true, unseen, attemptId: a.id, sessionId, idemKey: `${key}:${i}`,
        }));
    await tx.alEvidence.createMany({ data, skipDuplicates: true });
    return { id: a.id, score };
  });
}

/* ── School and preferences ── */

const STATUSES: SchoolStatus[] = ["not_taught", "current", "taught", "missed", "unsure"];

export async function saveSchool(workspaceId: string, userId: string, body: unknown) {
  await gate(workspaceId, userId);
  const ix = await curriculum();
  const st = await state(workspaceId, userId);
  const school: School = { ...st.school, teachers: { ...st.school.teachers }, units: { ...st.school.units }, assessments: [...st.school.assessments] };
  const b = (body ?? {}) as { teachers?: Record<string, unknown>; units?: Record<string, unknown>; addAssessment?: unknown; removeAssessment?: unknown };
  /* Teachers: each on any topic of their subject. Moving one on marks the topic left behind as taught. */
  for (const [subject, list] of Object.entries(b.teachers ?? {})) {
    const subj = ix.subject.get(subject);
    if (!subj || subj.id === "prior" || !Array.isArray(list)) throw new ALevelError("Unknown subject.", "INVALID");
    const before = teachersOf(school, subject);
    const inSubject = (u: unknown) => typeof u === "string" && ix.unitSubject.get(u) === subject;
    const next: Teacher[] = before.map((t, i) => {
      const p = (list[i] ?? null) as Partial<Teacher> | null;
      if (!p) return t;
      if (p.unit != null && !inSubject(p.unit)) throw new ALevelError("That topic isn't in this subject.", "INVALID");
      if (p.next != null && !inSubject(p.next)) throw new ALevelError("That topic isn't in this subject.", "INVALID");
      const unit = p.unit === undefined ? t.unit : (p.unit as string | null);
      const nxt = p.next === undefined ? t.next : (p.next as string | null);
      const name = typeof p.name === "string" ? p.name.trim().slice(0, 40) : t.name;
      if (t.unit && unit !== t.unit && !school.units[t.unit]) school.units[t.unit] = "taught";
      if (unit && unit !== t.unit && school.units[unit] !== "missed") delete school.units[unit];
      return { id: t.id, name, unit, next: nxt === unit ? null : nxt, at: unit !== t.unit ? new Date().toISOString() : t.at };
    });
    school.teachers[subject] = next;
  }
  for (const [uid, v] of Object.entries(b.units ?? {})) {
    if (!ix.unit.has(uid)) throw new ALevelError("Unknown unit.", "INVALID");
    if (v === null) delete school.units[uid];
    else if (STATUSES.includes(v as SchoolStatus)) school.units[uid] = v as SchoolStatus;
    else throw new ALevelError("Unknown status.", "INVALID");
  }
  if (b.addAssessment) {
    const a = b.addAssessment as Partial<Assessment>;
    if (typeof a.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(a.date) || typeof a.title !== "string" || !a.title.trim())
      throw new ALevelError("An assessment needs a title and a date.", "INVALID");
    const units = Array.isArray(a.units) ? a.units.filter((u): u is string => typeof u === "string" && ix.unit.has(u)) : [];
    school.assessments.push({ id: crypto.randomUUID(), subject: String(a.subject ?? ""), date: a.date, title: a.title.trim().slice(0, 120), units });
  }
  if (typeof b.removeAssessment === "string") school.assessments = school.assessments.filter((a) => a.id !== b.removeAssessment);
  await db.alState.upsert({
    where: { workspaceId_userId: { workspaceId, userId } },
    create: { workspaceId, userId, school: school as object, onboardedAt: new Date() },
    update: { school: school as object, updatedAt: new Date(), onboardedAt: st.onboardedAt ?? new Date() },
  });
  return { school };
}

export async function savePrefs(workspaceId: string, userId: string, body: unknown) {
  await gate(workspaceId, userId);
  const st = await state(workspaceId, userId);
  const prefs = asPrefs({ ...st.prefs, ...(body as object) });
  await db.alState.upsert({
    where: { workspaceId_userId: { workspaceId, userId } },
    create: { workspaceId, userId, prefs: prefs as object },
    update: { prefs: prefs as object, updatedAt: new Date() },
  });
  return { prefs };
}

/* ── Views ── */

export interface TaskView extends Task {
  unitTitle: string; unitCode: string; subjectName: string;
  focusNames: string[];
  resourceView: { title: string; kind: string; provenance: string; marks: number | null; pages: string | null } | null;
}

export function taskView(c: { ix: Index; resources: Resource[] }, t: Task): TaskView {
  const u = c.ix.unit.get(t.unit);
  const r = resolveRes(c.resources, t.resource);
  return {
    ...t,
    unitTitle: u?.title ?? "", unitCode: u?.code ?? "", subjectName: t.kind === "cards" ? "Flashcards" : c.ix.subject.get(t.subject)?.name ?? "",
    focusNames: t.focus.slice(0, 6).map((id) => {
      const o = c.ix.objective.get(id);
      if (!o) return id;
      /* Science objectives lead with their code, since many share a stem ("explanation of:"). */
      const n = objectiveName(o, 70);
      return o.title ? n : `${o.code.replace(/^.*?\(/, "(")} ${n.charAt(0).toLowerCase()}${n.slice(1)}`;
    }),
    resourceView: r ? { title: r.title, kind: r.kind, provenance: r.provenance, marks: r.marks, pages: r.pages } : null,
  };
}

const COUNTED: State[] = ["unassessed", "learning", "developing", "secure", "mastered", "retained"];

/** Today: the one thing to do, the plan behind it, and where each subject stands. */
export async function today(workspaceId: string, userId: string, override: unknown = null) {
  const c = await context(workspaceId, userId);
  const prefs = override ? asPrefs({ ...c.prefs, ...(override as object) }) : c.prefs;
  const p = plan(inputFor(c, prefs));
  /* Due flashcards open the day, unless setup comes first. */
  const ct = p.tasks[0]?.kind === "setup" ? null : cardsTask(c.cards, c.now);
  if (ct) { p.tasks.unshift(ct); p.minutes += Math.round((ct.minutes[0] + ct.minutes[1]) / 2); }
  const open = await openSession(workspaceId, userId);
  const openLog = open ? asLog(open.tasks) : [];
  const current = openLog.find((e) => e.status === "doing");
  const subjects = c.ix.c.subjects.filter((s) => s.id !== "prior").map((s) => {
    const counts = Object.fromEntries(COUNTED.map((k) => [k, 0])) as Record<State, number>;
    let review = 0, missedOpen = 0, taughtOpen = 0;
    for (const o of s.objectives) {
      const m = c.mastery.get(o.id) ?? EMPTY;
      counts[m.state]++;
      if (m.review) review++;
      const st = objectiveStatus(c.ix, c.school, o.id);
      if (!isSecure(m.state) && st === "missed") missedOpen++;
      if (!isSecure(m.state) && (st === "taught" || st === "current")) taughtOpen++;
    }
    const teachers = teachersOf(c.school, s.id).map((t) => {
      const u = t.unit ? c.ix.unit.get(t.unit) : null;
      return { id: t.id, name: t.name, unit: u ? { id: u.id, code: u.code, title: u.title } : null };
    });
    return { id: s.id, name: s.name, qual: s.qual, total: s.objectives.length, counts, review, missedOpen, taughtOpen, teachers, positioned: hasPosition(s, c.school) };
  });
  return {
    prefs,
    plan: p.tasks.map((t) => taskView(c, t)),
    minutes: p.minutes,
    others: p.others.slice(0, 8).map((t) => taskView(c, t)),
    session: open && current ? { id: open.id, task: taskView(c, current.task), done: openLog.filter((e) => e.status === "done").length } : null,
    subjects,
    cards: c.cards,
    setup: p.tasks[0]?.kind === "setup",
  };
}

/** A session, for the study screen. */
export async function sessionView(workspaceId: string, userId: string, id: string) {
  const s = await ownSession(workspaceId, userId, id);
  const c = await context(workspaceId, userId);
  const log = asLog(s.tasks);
  const cur = log.find((e) => e.status === "doing") ?? null;
  const objectiveView = (oid: string) => {
    const o = c.ix.objective.get(oid);
    if (!o) return null;
    const m = c.mastery.get(oid) ?? EMPTY;
    return { id: o.id, code: o.code, name: objectiveName(o, 120), text: o.text, points: o.points, guidance: o.guidance ?? null, page: o.page ?? null, state: m.state, title: o.title ?? null };
  };
  const curRes = resolveRes(c.resources, cur?.task.resource ?? null);
  const subject = cur ? c.ix.subject.get(cur.task.subject) : null;
  return {
    id: s.id, minutes: s.minutes, energy: s.energy, mode: s.mode, startedAt: s.startedAt.toISOString(), endedAt: s.endedAt?.toISOString() ?? null,
    spent: Math.round(spent(log)),
    log: log.map((e) => ({ status: e.status, startedAt: e.startedAt, doneAt: e.doneAt ?? null, task: taskView(c, e.task) })),
    current: cur ? {
      task: taskView(c, cur.task),
      objectives: cur.task.focus.map(objectiveView).filter(Boolean),
      resource: curRes ? { ...curRes } : null,
      /* Names of everything a paper's parts test, for the marking grid. */
      names: curRes ? Object.fromEntries(curRes.objectives.map((id) => { const o = c.ix.objective.get(id); return [id, o ? objectiveName(o, 60) : id]; })) : {},
      source: subject ? { title: subject.title, version: subject.version, url: subject.sourceUrl } : null,
      /* Models and practicals tied to anything in this topic. */
      lab: cur ? labFor((c.ix.inUnit.get(cur.task.unit) ?? []).map((o) => o.id)).map((m) => ({ id: m.id, title: m.title, blurb: m.blurb })) : [],
      /* For learning: the notes on each point, and the Learn page it's on. */
      notes: cur.task.kind === "learn" ? Object.fromEntries(cur.task.focus.map((id) => [id, notesFor(id)])) : {},
      pages: Object.fromEntries(cur.task.focus.map((id) => [id, pageKeyOf(c.ix, id)])),
    } : null,
  };
}

/** What a finished session achieved: only what the evidence shows. */
export async function sessionSummary(workspaceId: string, userId: string, id: string) {
  const s = await ownSession(workspaceId, userId, id);
  const c = await context(workspaceId, userId);
  const rows = await db.alEvidence.findMany({ where: { workspaceId, userId, sessionId: id }, select: { objectiveId: true, dimension: true, score: true } });
  const studied = new Set(rows.filter((r) => r.dimension === "exposure").map((r) => r.objectiveId));
  const tested = rows.filter((r) => r.dimension !== "exposure" && r.dimension !== "self");
  const attempts = await db.alAttempt.findMany({ where: { workspaceId, userId, sessionId: id }, select: { ref: true, marks: true, maxMarks: true, questions: true, kind: true } });
  const secureNow = [...new Set(tested.map((r) => r.objectiveId))].filter((oid) => isSecure((c.mastery.get(oid) ?? EMPTY).state));
  const log = asLog(s.tasks);
  return {
    done: log.filter((e) => e.status === "done").length,
    skipped: log.filter((e) => e.status === "skipped").length,
    studied: studied.size,
    attempts: attempts.map((a) => ({ title: c.resources.find((r) => r.id === a.ref)?.title ?? a.ref, marks: a.marks, maxMarks: a.maxMarks, kind: a.kind })),
    secure: secureNow.map((oid) => objectiveName(c.ix.objective.get(oid)!, 70)),
    minutes: Math.round((((s.endedAt ?? new Date()).getTime()) - s.startedAt.getTime()) / 60_000),
  };
}

/** The curriculum page: units with school status, objectives with mastery, resources. */
export async function curriculumView(workspaceId: string, userId: string, subjectId: string) {
  const c = await context(workspaceId, userId);
  const s = c.ix.subject.get(subjectId);
  if (!s || s.id === "prior") throw new ALevelError("No such subject.", "NOT_FOUND");
  const units = s.units.map((u) => {
    const objs = (c.ix.inUnit.get(u.id) ?? []).map((o) => {
      const m: Mastery = c.mastery.get(o.id) ?? EMPTY;
      return {
        id: o.id, code: o.code, name: objectiveName(o, 110), text: o.text, points: o.points, page: o.page ?? null,
        state: m.state, review: m.review, due: m.due?.toISOString() ?? null, kind: o.kind,
        needs: (c.ix.needs.get(o.id) ?? []).filter((e) => e.kind === "essential").map((e) => { const p = c.ix.objective.get(e.from); return p ? { id: p.id, name: objectiveName(p, 60), unit: p.unit, state: (c.mastery.get(p.id) ?? EMPTY).state } : null; }).filter(Boolean),
      };
    });
    const res = c.resources.filter((r) => r.units.includes(u.id)).map((r) => ({ id: r.id, title: r.title, kind: r.kind, marks: r.marks, pages: r.pages, attempted: c.used.has(r.id) }));
    const throughout = !!s.streams.find((x) => x.id === u.stream)?.untracked;
    return { id: u.id, code: u.code, title: u.title, year: u.year, stream: u.stream, module: u.module ?? null, page: u.page ?? null, school: unitStatus(c.ix, c.school, u.id), throughout, objectives: objs, resources: res };
  });
  return {
    subject: { id: s.id, name: s.name, qual: s.qual, board: s.board, title: s.title, version: s.version, sourceUrl: s.sourceUrl, retrieved: s.retrieved },
    streams: s.streams.map((x) => ({ id: x.id, name: x.name, untracked: !!x.untracked, units: x.units })),
    teachers: teachersOf(c.school, s.id),
    units,
  };
}

/** Learn: a subject's specification as the board numbers it, each page with how far it's got. */
export async function learnTree(workspaceId: string, userId: string, subjectId: string) {
  const c = await context(workspaceId, userId);
  const s = c.ix.subject.get(subjectId);
  if (!s || s.id === "prior") throw new ALevelError("No such subject.", "NOT_FOUND");
  const { tree, pages } = specOf(c.ix, s.id);
  return {
    subject: { id: s.id, name: s.name, qual: s.qual, board: s.board },
    tree,
    pages: Object.fromEntries(pages.map((p) => [p.key, {
      written: p.objectives.filter(hasNotes).length, total: p.objectives.length,
      secure: p.objectives.filter((id) => isSecure((c.mastery.get(id) ?? EMPTY).state)).length,
      started: p.objectives.filter((id) => (c.mastery.get(id) ?? EMPTY).state !== "unassessed").length,
      school: unitStatus(c.ix, c.school, p.unit),
    }])),
    first: pages.find((p) => unitStatus(c.ix, c.school, p.unit) === "current")?.key ?? pages[0]?.key ?? null,
    /* Textbooks for this subject, each section pointing at the Learn page (and point) that covers it. */
    textbooks: (c.ix.c.textbooks ?? []).filter((t) => t.subject === s.id).map((t) => ({
      id: t.id, title: t.title, publisher: t.publisher,
      chapters: t.chapters.map((ch) => ({
        n: ch.n, title: ch.title, school: unitStatus(c.ix, c.school, ch.unit),
        sections: ch.sections.map((sec) => ({ code: sec.code, title: sec.title, objective: sec.objective, page: pageKeyOf(c.ix, sec.objective), notes: hasNotes(sec.objective) })),
      })),
    })),
  };
}

/** One page of notes: its spec points in the board's words, the notes under each, and where to go next. */
export async function notesPage(workspaceId: string, userId: string, key: string) {
  const c = await context(workspaceId, userId);
  const subjectId = key.startsWith("H432/") ? "chemistry" : key.startsWith("9BN0/") ? "biology" : key.startsWith("9MA0/") ? "maths" : null;
  if (!subjectId) throw new ALevelError("No such page.", "NOT_FOUND");
  const { pages } = specOf(c.ix, subjectId);
  const i = pages.findIndex((p) => p.key === key);
  if (i < 0) throw new ALevelError("No such page.", "NOT_FOUND");
  const p = pages[i];
  const near = (q: typeof p | undefined) => q ? { key: q.key, code: q.code, title: q.title } : null;
  return {
    key: p.key, subject: subjectId, code: p.code, title: p.title, crumbs: p.crumbs, unit: p.unit,
    /* Maths pages are a spec statement: show the board's own words for it. */
    statement: subjectId === "maths" ? (c.ix.subject.get("maths")?.statements ?? []).find((st) => `9MA0/${st.code}` === p.key)?.text ?? null : null,
    school: unitStatus(c.ix, c.school, p.unit),
    intro: introFor(p.key),
    sections: p.objectives.map((id) => {
      const o = c.ix.objective.get(id)!;
      const m = c.mastery.get(id) ?? EMPTY;
      return { id, code: o.code, title: o.title ?? null, text: o.text, points: o.points, state: m.state, review: m.review, blocks: notesFor(id) };
    }),
    questions: p.objectives.some((id) => (c.byObj.get(id) ?? []).length > 0),
    lab: labFor(p.objectives).map((m) => ({ id: m.id, title: m.title })),
    prev: near(pages[i - 1]), next: near(pages[i + 1]),
  };
}

/** The setup screen: each class's units, and where each one is now. */
export async function setupView(workspaceId: string, userId: string) {
  const c = await context(workspaceId, userId);
  return {
    subjects: c.ix.c.subjects.filter((s) => s.id !== "prior").map((s) => ({
      id: s.id, name: s.name, qual: s.qual, board: s.board,
      teachers: teachersOf(c.school, s.id),
      /* Topics in the course's usual order, grouped the way the course is: by module, year or strand. */
      groups: s.streams.map((x) => ({
        id: x.id, name: x.name, untracked: !!x.untracked,
        units: x.units.map((uid) => {
          const u = c.ix.unit.get(uid)!;
          return { id: u.id, code: u.code, title: u.title, year: u.year, module: u.module ?? null, status: unitStatus(c.ix, c.school, uid), set: c.school.units[uid] ?? null };
        }),
      })),
    })),
    assessments: c.school.assessments,
    prefs: c.prefs,
  };
}

/** Progress: what the evidence shows, subject by subject, and every marked attempt. */
export async function progressView(workspaceId: string, userId: string) {
  const t = await today(workspaceId, userId);
  const c = await context(workspaceId, userId);
  const attempts = await db.alAttempt.findMany({ where: { workspaceId, userId }, orderBy: { at: "desc" }, take: 40 });
  const units = c.ix.c.subjects.filter((s) => s.id !== "prior").map((s) => {
    const by: Record<SchoolStatus, number> = { not_taught: 0, current: 0, taught: 0, missed: 0, unsure: 0 };
    for (const u of s.units) if (u.stream && !s.streams.find((x) => x.id === u.stream)?.untracked) by[unitStatus(c.ix, c.school, u.id)]++;
    return { id: s.id, school: by };
  });
  /* Mistakes: every part that lost marks, newest first, with why when the student said. */
  type Row = { id: string; label: string; marks: number; max: number; category: string | null; objectives: string[] };
  const mistakes = attempts.flatMap((a) => {
    const r = c.resources.find((x) => x.id === a.ref);
    const rows = (Array.isArray(a.questions) ? a.questions : []) as Row[];
    const paperId = a.ref.replace(/^paper:/, "");
    const parts = (c.ix.c.papers?.[paperId]?.questions ?? []).flatMap((x) => x.parts);
    return rows.filter((q) => typeof q.max === "number" && q.marks < q.max).map((q) => ({
      attempt: a.id, at: a.at.toISOString(), paper: r?.title ?? a.ref, subject: r?.subject ?? "", part: q.label, lost: q.max - q.marks, max: q.max,
      partId: q.id, text: parts.find((p) => p.id === q.id)?.text ?? "", objectiveId: q.objectives?.[0] ?? null,
      category: q.category, categoryLabel: q.category ? categoryLabel(q.category) : null,
      objectives: (q.objectives ?? []).map((id) => { const o = c.ix.objective.get(id); return o ? objectiveName(o, 60) : id; }),
    }));
  });
  const monthAgo = Date.now() - 30 * 86_400_000;
  const counts = new Map<string, number>();
  for (const m of mistakes) if (m.category && new Date(m.at).getTime() >= monthAgo) counts.set(m.category, (counts.get(m.category) ?? 0) + 1);
  const patterns = [...counts].sort((a, b) => b[1] - a[1]).map(([id, n]) => ({ id, label: categoryLabel(id), n }));
  /* Grades: official past papers only, against their own series' boundaries. */
  const B = (c.ix.c.boundaries?.boundaries ?? {}) as Boundaries;
  const official: OfficialAttempt[] = attempts.filter((a) => a.kind === "external").flatMap((a) => {
    const m = (a.questions as { official?: boolean; subject?: string; series?: string; paper?: string }[])[0];
    return m?.official && m.subject && m.series && m.paper && a.marks != null && a.maxMarks != null
      ? [{ id: a.id, subject: m.subject, series: m.series, paper: m.paper, marks: a.marks, maxMarks: a.maxMarks, at: a.at, unseen: a.unseen, assisted: a.assisted }] : [];
  });
  const grades = Object.fromEntries(["biology", "chemistry", "maths"].map((subj) => {
    const results = gradePapers(official.filter((o) => o.subject === subj), B);
    return [subj, {
      papers: results.sort((x, y) => y.at.getTime() - x.at.getTime()).map((r) => ({ id: r.id, series: seriesLabel(r.series), paper: r.paper, marks: r.marks, max: r.maxMarks, grade: r.grade, next: r.next, toNext: r.toNext, aStarGap: r.aStarGap, at: r.at.toISOString(), unseen: r.unseen, assisted: r.assisted })),
      full: fullSets(results, B).map((f) => ({ ...f, series: seriesLabel(f.series) })),
      estimate: (() => { const e = estimate(results); return { ...e, weakest: e.weakest ? { ...e.weakest, series: seriesLabel(e.weakest.series) } : null }; })(),
    }];
  }));
  /* What can be logged as official: each subject's series and papers with published boundaries. */
  const officialSeries = Object.fromEntries(["biology", "chemistry", "maths"].map((subj) => [subj,
    Object.entries(B[QUAL[subj]] ?? {}).filter(([, v]) => v.papers && Object.keys(v.papers).length).sort((x, y) => y[0].localeCompare(x[0]))
      .map(([key, v]) => ({ key, label: seriesLabel(key), papers: Object.entries(v.papers!).map(([n, r]) => ({ n, max: r.max, name: r.name ?? null })) }))]));
  return {
    grades, officialSeries, boundarySource: c.ix.c.boundaries?.source ?? null,
    mistakes: mistakes.slice(0, 30),
    patterns,
    subjects: t.subjects.map((s) => ({ ...s, school: units.find((u) => u.id === s.id)!.school })),
    attempts: attempts.map((a) => {
      const r = c.resources.find((x) => x.id === a.ref);
      const ext = a.kind === "external" ? (a.questions as { title?: string; subject?: string; series?: string; official?: boolean }[])[0] : null;
      const when = ext?.series ? (ext.official ? seriesLabel(ext.series) : ext.series) : null;
      return {
        id: a.id, title: ext ? `${ext.title}${when ? ` (${when})` : ""}` : r?.title ?? a.ref, subject: ext?.subject ?? r?.subject ?? "", kind: a.kind, marks: a.marks, maxMarks: a.maxMarks,
        rating: (a.questions as { rating?: string }[])[0]?.rating ?? null, unseen: a.unseen, assisted: a.assisted, at: a.at.toISOString(),
      };
    }),
  };
}

/** The download name for a question or worked-answer picture, if `key` is one; null otherwise. */
export async function questionImageName(key: string): Promise<string | null> {
  const [ix, cat] = await Promise.all([curriculum(), catalog()]);
  if (!questionKeys(listResources(ix, cat)).has(key)) return null;
  const m = /alevel\/q\/([^/]+)\/([qa])(\d+)\.webp$/.exec(key);
  return m ? `${m[1]} ${m[2] === "q" ? "question" : "worked answer"} ${m[3]}.webp` : "question.webp";
}

/* ── Papers done outside the app ── */

/**
 * Log a paper done on paper: a past paper, a school mock. Marks out of the
 * total, the series, whether it was seen before or done with notes, and
 * (optionally) the topics it covered. With topics, it counts as exam
 * evidence for them at the whole-paper thresholds; a grade is only given
 * where real boundaries for that paper are loaded, and none are yet.
 */
export async function logExternal(workspaceId: string, userId: string, body: unknown) {
  await gate(workspaceId, userId);
  const ix = await curriculum();
  const b = (body ?? {}) as { subject?: unknown; title?: unknown; series?: unknown; paper?: unknown; official?: unknown; date?: unknown; marks?: unknown; maxMarks?: unknown; minutes?: unknown; seen?: unknown; assisted?: unknown; units?: unknown; note?: unknown; idem?: unknown };
  const key = idem(b.idem);
  const subject = typeof b.subject === "string" && ix.subject.has(b.subject) && b.subject !== "prior" ? b.subject : null;
  if (!subject) throw new ALevelError("Pick the subject.", "INVALID");
  /* An official past paper names its series and paper, and its total comes from the published boundaries. */
  const official = b.official === true;
  let series: string | null = null, paper: string | null = null, officialMax: number | null = null;
  if (official) {
    const ser = ix.c.boundaries?.boundaries?.[QUAL[subject]]?.[String(b.series)];
    const row = ser?.papers?.[String(b.paper)];
    if (!ser || !row) throw new ALevelError("Pick a series and paper that have published boundaries.", "INVALID");
    series = String(b.series); paper = String(b.paper); officialMax = row.max;
  }
  const title = official ? `Paper ${paper}` : typeof b.title === "string" && b.title.trim() ? b.title.trim().slice(0, 120) : null;
  if (!title) throw new ALevelError("Name the paper, e.g. June 2023 Paper 1.", "INVALID");
  const max = officialMax ?? Number(b.maxMarks), marks = Number(b.marks);
  if (!Number.isFinite(max) || max <= 0 || max > 400) throw new ALevelError("Enter the paper's total marks.", "INVALID");
  if (!Number.isFinite(marks) || marks < 0 || marks > max) throw new ALevelError(`Enter your mark, from 0 to ${max}.`, "INVALID");
  const date = typeof b.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b.date) ? new Date(`${b.date}T12:00:00Z`) : new Date();
  const units = Array.isArray(b.units) ? (b.units as unknown[]).filter((u): u is string => typeof u === "string" && ix.unitSubject.get(u) === subject).slice(0, 60) : [];
  const unseen = b.seen !== true, assisted = b.assisted === true, score = marks / max;
  const meta = { subject, title, official, paper, series: official ? series : typeof b.series === "string" ? b.series.slice(0, 40) : null, units, note: typeof b.note === "string" ? b.note.slice(0, 1000) : null };
  return db.$transaction(async (tx) => {
    const existing = await tx.alAttempt.findUnique({ where: { idemKey: key } });
    if (existing) return { id: existing.id };
    const a = await tx.alAttempt.create({
      data: { workspaceId, userId, kind: "external", ref: `ext:${subject}`, marks, maxMarks: max, unseen, assisted, selfMarked: true, at: date,
        minutes: typeof b.minutes === "number" ? Math.round(b.minutes) : null, idemKey: key, questions: [meta] as object[] },
    });
    const objs = units.flatMap((u) => (ix.inUnit.get(u) ?? []).map((o) => o.id));
    if (objs.length) {
      await tx.alEvidence.createMany({
        data: objs.map((id, i) => ({ workspaceId, userId, objectiveId: id, dimension: "exam", source: "paper", ref: `ext:${a.id}`, score, independent: !assisted, selfMarked: true, unseen, attemptId: a.id, at: date, idemKey: `${key}:${i}` })),
        skipDuplicates: true,
      });
    }
    return { id: a.id };
  });
}

/* ── Coverage: what material there is for each topic, and what's missing ── */

export async function coverage(workspaceId: string, userId: string) {
  const c = await context(workspaceId, userId);
  const cards = await db.alCard.groupBy({ by: ["objectiveId"], where: { workspaceId, userId, objectiveId: { not: null } }, _count: true });
  const cardBy = new Map(cards.map((x) => [x.objectiveId!, x._count]));
  return c.ix.c.subjects.filter((s) => s.id !== "prior").map((s) => {
    const units = s.units.filter((u) => !s.streams.find((x) => x.id === u.stream)?.untracked).map((u) => {
      const objs = c.ix.inUnit.get(u.id) ?? [];
      const ids = objs.map((o) => o.id);
      const res = c.resources.filter((r) => r.objectives.some((id) => ids.includes(id)));
      const questions = res.filter((r) => r.kind === "question");
      const withQ = new Set(questions.flatMap((r) => r.objectives).filter((id) => ids.includes(id)));
      return {
        id: u.id, code: u.code, title: u.title, year: u.year, objectives: ids.length,
        papers: res.filter((r) => r.kind === "paper").length, questions: questions.length, booklets: res.filter((r) => r.kind === "booklet").length,
        objectivesWithQuestions: withQ.size, cards: ids.reduce((n, id) => n + (cardBy.get(id) ?? 0), 0), lab: labFor(ids).length, videos: 0,
      };
    });
    const objectives = units.reduce((n, u) => n + u.objectives, 0);
    return {
      id: s.id, name: s.name, qual: s.qual, version: s.version, statements: s.statements?.length ?? s.objectives.length, objectives,
      objectivesWithQuestions: units.reduce((n, u) => n + u.objectivesWithQuestions, 0), units,
      note: "Objectives are the board's statements; prerequisites and question links are editorial drafts, not yet reviewed.",
    };
  });
}

/* ── Export: everything of yours, as JSON ── */

export async function exportAll(workspaceId: string, userId: string) {
  await gate(workspaceId, userId);
  const ix = await curriculum();
  const head = await db.alCurriculum.findUnique({ where: { id: "alevel" }, select: { version: true } });
  const [st, evidence, attempts, sessions, decks, cards] = await Promise.all([
    db.alState.findUnique({ where: { workspaceId_userId: { workspaceId, userId } } }),
    db.alEvidence.findMany({ where: { workspaceId, userId }, orderBy: { at: "asc" } }),
    db.alAttempt.findMany({ where: { workspaceId, userId }, orderBy: { at: "asc" } }),
    db.alSession.findMany({ where: { workspaceId, userId }, orderBy: { startedAt: "asc" } }),
    db.alDeck.findMany({ where: { workspaceId, userId } }),
    db.alCard.findMany({ where: { workspaceId, userId } }),
  ]);
  const reviews = cards.length ? await db.alCardReview.findMany({ where: { userId, cardId: { in: cards.map((x) => x.id) } }, orderBy: { at: "asc" } }) : [];
  return {
    format: "tafsir-lab-alevel-export", version: 1, exportedAt: new Date().toISOString(),
    curriculum: { version: head?.version ?? null, qualifications: ix.c.subjects.filter((s) => s.id !== "prior").map((s) => ({ qual: s.qual, version: s.version, source: s.sourceUrl })) },
    school: st?.school ?? null, preferences: st?.prefs ?? null,
    evidence, attempts, sessions, decks, cards, cardReviews: reviews,
  };
}
