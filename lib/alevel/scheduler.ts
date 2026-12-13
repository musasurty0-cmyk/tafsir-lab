/**
 * What to study next: a deterministic scheduler, no AI.
 *
 * 1. Every objective gets at most one reason to be studied now, from where
 *    school is (lib/alevel/school.ts) and what the evidence shows
 *    (lib/alevel/mastery.ts):
 *      prerequisite  an essential earlier idea is weak and something built
 *                    on it keeps failing (traced through the graph)
 *      missed        missed at school and not yet secure
 *      current       what the class is on now, not yet secure
 *      review        secure before, and due again
 *      unchecked     taught at school, never checked
 *      consolidate   taught at school, started, not yet secure
 *      weakness      failed twice in a row
 *      exam          secure, but no exam-style success yet
 *      ahead         the next unit after the class's, once the backlog is small
 * 2. Objectives with the same reason in the same unit become one task,
 *    worked from a real resource where there is one (a practice paper, a
 *    booklet section), otherwise studied and self-checked.
 * 3. Each task is scored: a base for its reason, plus or minus a few
 *    adjustments (an assessment soon, studied in the last day, the mode).
 *    The weights are this app's defaults, not a validated model.
 * 4. The day's plan fills the time asked for, highest score first, with a
 *    protected share for reviews so catching up never starves them, and a
 *    pull towards subjects that have had less of the plan.
 *
 * Missed work is only planned when the student asks to catch up (mode
 * "catch_up", a button on Today). Otherwise it never pushes in front of what
 * they chose, and never holds back getting ahead. A session started on one
 * unit (prefs.unit) stays on that unit until it has all been covered.
 */

import { objectiveName, type Index, type SubjectId } from "./curriculum";
import { EMPTY, isSecure, type Mastery } from "./mastery";
import { hasPosition, nextUnits, objectiveStatus, type School } from "./school";
import { bundleId, type Resource } from "./resources";

export type TaskKind = "learn" | "check" | "practise" | "review" | "exam" | "cards" | "setup";
export type Reason = "prerequisite" | "missed" | "current" | "review" | "unchecked" | "consolidate" | "weakness" | "exam" | "ahead" | "cards" | "setup";
export type Mode = "recommended" | "catch_up" | "get_ahead" | "exam" | "review" | "weakness" | "maintenance";
export type Energy = "low" | "normal" | "high";

export interface Prefs {
  /** Minutes for today; null for open-ended. */
  minutes: number | null;
  energy: Energy;
  mode: Mode;
  /** Only this subject, when set. */
  subject: SubjectId | null;
  /** How many units past the class's to allow. */
  ahead: number;
  /** Units whose new flashcards you've switched on, or off, by hand. */
  cardsOpen: string[];
  cardsClosed: string[];
  /** Only this unit: a session started on a topic stays on it. */
  unit?: string | null;
}

export const DEFAULT_PREFS: Prefs = { minutes: 90, energy: "normal", mode: "recommended", subject: null, ahead: 1, cardsOpen: [], cardsClosed: [] };

export interface Task {
  /** Stable while the situation is the same: what was done is matched against it. */
  key: string;
  kind: TaskKind;
  reason: Reason;
  /** Why, in a sentence the student understands. */
  why: string;
  subject: SubjectId;
  unit: string;
  /** What it is about. */
  focus: string[];
  /** What its evidence is recorded against (a paper tests its whole range). */
  objectives: string[];
  resource: string | null;
  minutes: [number, number];
  score: number;
}

export interface Input {
  ix: Index;
  school: School;
  mastery: Map<string, Mastery>;
  resources: Map<string, Resource[]>;
  prefs: Prefs;
  now: Date;
  /** Units worked on recently, for the recency penalty. */
  recent?: { unit: string; at: Date }[];
  /** When each resource was last attempted. */
  used?: Map<string, Date>;
  /** Task keys to leave out (skipped today). */
  skip?: Set<string>;
}

export const BASE: Record<Reason, number> = {
  prerequisite: 100, missed: 90, current: 80, review: 72, unchecked: 70, consolidate: 66, weakness: 62, exam: 45, ahead: 35, cards: 150, setup: 200,
};

const WHY: Record<Reason, (name: string) => string> = {
  prerequisite: (n) => `You need this for ${n}, which hasn't gone well yet.`,
  missed: () => "You missed this at school.",
  current: () => "Your class is on this now.",
  review: () => "You knew this. It's due a review so it stays that way.",
  unchecked: () => "Your class has covered this, but your knowledge hasn't been checked.",
  consolidate: () => "Covered at school and started, not yet secure.",
  weakness: () => "This went wrong twice in a row.",
  exam: () => "Secure, but not yet shown on exam-style questions.",
  ahead: () => "Your class gets here next. Learn it first.",
  cards: () => "Due today, so they stay remembered.",
  setup: () => "Tell me where each class has got to, and I can plan from there.",
};

/** In a session on one topic, Next keeps to the work you chose: no flashcards or reviews slipped in. */
export function keepsTopic(t: { kind: TaskKind }, prefs: Pick<Prefs, "unit">): boolean {
  return !prefs.unit || (t.kind !== "cards" && t.kind !== "review");
}

/** How many objectives still to catch up on before getting ahead is offered. */
export const BACKLOG_LIMIT = 6;
/** Share of the plan kept for reviews. */
export const REVIEW_SHARE = 0.2;

interface Candidate { id: string; reason: Reason; kind: TaskKind; why?: string }

/** A session on one unit: everything in it not yet secure, in order, whatever school says. No reviews. */
function unitCandidates(inp: Input, unitId: string): Candidate[] {
  const m = (id: string) => inp.mastery.get(id) ?? EMPTY;
  const out: Candidate[] = [];
  for (const o of inp.ix.inUnit.get(unitId) ?? []) {
    const mm = m(o.id);
    // reviews (flashcard-style recall) wait for a normal session; here it's the work on the topic itself
    if (!isSecure(mm.state)) out.push({ id: o.id, reason: "current", kind: mm.state === "unassessed" && !mm.exposed ? "learn" : "practise", why: "Part of the topic you chose." });
  }
  return out;
}

function classify(inp: Input): Candidate[] {
  const { ix, school, mastery } = inp;
  if (inp.prefs.unit && ix.unit.has(inp.prefs.unit)) return unitCandidates(inp, inp.prefs.unit);
  const out: Candidate[] = [];
  const m = (id: string) => mastery.get(id) ?? EMPTY;
  const backlog = new Map<string, number>();
  const catchingUp = inp.prefs.mode === "catch_up";

  for (const s of ix.c.subjects) {
    if (s.id === "prior") continue;
    if (inp.prefs.subject && inp.prefs.subject !== s.id) continue;
    for (const o of s.objectives) {
      const mm = m(o.id), st = objectiveStatus(ix, school, o.id), secure = isSecure(mm.state);
      const fresh = mm.state === "unassessed" && !mm.exposed;
      let c: Candidate | null = null;
      if (mm.review) c = { id: o.id, reason: "review", kind: "review" };
      else if (!secure && mm.failStreak >= 2) c = { id: o.id, reason: "weakness", kind: "practise" };
      else if (!secure && st === "missed") c = catchingUp ? { id: o.id, reason: "missed", kind: fresh ? "learn" : "practise" } : null;
      else if (!secure && st === "current") c = { id: o.id, reason: "current", kind: fresh ? "learn" : "practise" };
      else if (!secure && st === "taught") c = mm.state === "unassessed" ? { id: o.id, reason: "unchecked", kind: "check" } : { id: o.id, reason: "consolidate", kind: "practise" };
      else if (secure && !mm.examSuccess && st !== "not_taught") c = { id: o.id, reason: "exam", kind: "exam" };
      else if (!secure && (mm.state === "learning" || mm.state === "developing")) c = { id: o.id, reason: "consolidate", kind: "practise" };
      if (c) {
        out.push(c);
        if (c.reason === "missed" || c.reason === "current" || c.reason === "unchecked" || c.reason === "consolidate" || c.reason === "weakness")
          backlog.set(s.id, (backlog.get(s.id) ?? 0) + 1);
      }
    }
  }

  /* Prerequisite tracing: from anything failing, walk essential prerequisites
     (two steps back) to the earliest weak one. */
  const failing = out.filter((c) => m(c.id).failStreak >= 1 && c.reason !== "review");
  const seen = new Set(out.filter((c) => c.reason === "prerequisite").map((c) => c.id));
  for (const f of failing) {
    const walk = (id: string, depth: number) => {
      for (const e of ix.needs.get(id) ?? []) {
        if (e.kind !== "essential" || seen.has(e.from)) continue;
        const pm = m(e.from);
        if (isSecure(pm.state)) continue;
        const weak = pm.failStreak >= 1 || (pm.state === "unassessed" && m(f.id).failStreak >= 2) || pm.state === "learning";
        if (!weak) continue;
        seen.add(e.from);
        const dep = ix.objective.get(f.id)!;
        out.push({ id: e.from, reason: "prerequisite", kind: pm.state === "unassessed" && !pm.exposed ? "learn" : "practise", why: WHY.prerequisite(objectiveName(dep, 60)) });
        if (depth < 2) walk(e.from, depth + 1);
      }
    };
    walk(f.id, 1);
  }

  /* Getting ahead: the next unit(s), only when the backlog is small. */
  const limit = inp.prefs.mode === "get_ahead" ? BACKLOG_LIMIT * 3 : inp.prefs.mode === "catch_up" ? -1 : BACKLOG_LIMIT;
  for (const s of ix.c.subjects) {
    if (s.id === "prior" || (inp.prefs.subject && inp.prefs.subject !== s.id)) continue;
    if ((backlog.get(s.id) ?? 0) > limit) continue;
    for (const uid of nextUnits(ix, s, school, Math.max(1, inp.prefs.ahead))) {
      for (const o of ix.inUnit.get(uid) ?? []) {
        const mm = m(o.id);
        if (isSecure(mm.state) || out.some((c) => c.id === o.id)) continue;
        out.push({ id: o.id, reason: "ahead", kind: mm.state === "unassessed" && !mm.exposed ? "learn" : "practise" });
      }
    }
  }
  /* Keep one reason per objective: the strongest. */
  const best = new Map<string, Candidate>();
  for (const c of out) {
    const b = best.get(c.id);
    if (!b || BASE[c.reason] > BASE[b.reason]) best.set(c.id, c);
  }
  return [...best.values()];
}

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const range = (m: number): [number, number] => [Math.max(5, Math.round(m * 0.8 / 5) * 5), Math.max(10, Math.round(m * 1.2 / 5) * 5)];

/** Pick the resource for a task: the one covering most of it, unattempted first, papers for checks. */
function pickResource(inp: Input, focus: string[], kind: TaskKind): Resource | null {
  const pool = new Map<string, Resource>();
  for (const id of focus) for (const r of inp.resources.get(id) ?? []) if (r.kind !== "question") pool.set(r.id, r);
  if (!pool.size) return null;
  const lowEnergy = inp.prefs.energy === "low";
  const used = [...(inp.used?.keys() ?? [])];
  const scored = [...pool.values()].map((r) => {
    let s = focus.filter((id) => r.objectives.includes(id)).length * 10;
    if (inp.used?.has(r.id)) s -= 25;
    /* Some of a paper's questions already done on their own: it isn't unseen any more. */
    else if (r.kind === "paper" && used.some((k) => k.startsWith(`q:${r.id.slice(6)}#`))) s -= 10;
    if (r.kind === "paper" && (kind === "check" || kind === "exam")) s += 8;
    if (r.kind === "booklet" && (kind === "practise" || kind === "review")) s += 6;
    if (r.answers) s += 4;
    if (lowEnergy && (r.minutes ?? 30) > 40) s -= 30;
    return { r, s };
  }).sort((a, b) => b.s - a.s);
  return scored[0].r;
}

/**
 * A short set of a paper's questions on what the task is about: unseen ones
 * first, the ones covering most of it next, until there are enough marks for
 * a quick check (about 14; 8 on low energy, 22 on high focus), four at most.
 */
function pickQuestions(inp: Input, focus: string[]): Resource[] {
  const pool = new Map<string, Resource>();
  for (const id of focus) for (const r of inp.resources.get(id) ?? []) if (r.kind === "question") pool.set(r.id, r);
  const target = inp.prefs.energy === "low" ? 8 : inp.prefs.energy === "high" ? 22 : 14;
  const ranked = [...pool.values()].map((r) => ({ r, used: inp.used?.has(r.id) ? 1 : 0, cover: focus.filter((id) => r.objectives.includes(id)).length }))
    .sort((a, b) => a.used - b.used || b.cover - a.cover || a.r.id.localeCompare(b.r.id, undefined, { numeric: true }));
  const out: Resource[] = [];
  let marks = 0;
  const covered = new Set<string>();
  for (const x of ranked) {
    if (out.length >= 4 || marks >= target) break;
    /* After the first, only take a question that adds something not yet covered, or more marks are still needed. */
    if (out.length && x.r.objectives.every((id) => covered.has(id)) && marks >= target / 2) continue;
    out.push(x.r); marks += x.r.marks ?? 0;
    for (const id of x.r.objectives) covered.add(id);
  }
  return out;
}

/** Every task worth doing now, best first. */
export function candidates(inp: Input): Task[] {
  const { ix, school } = inp;
  const subjects = ix.c.subjects.filter((s) => s.id !== "prior");
  if (!subjects.some((s) => hasPosition(s, school))) {
    return [{
      key: "setup", kind: "setup", reason: "setup", why: WHY.setup(""), subject: "maths", unit: "", focus: [], objectives: [],
      resource: null, minutes: [3, 5], score: BASE.setup,
    }];
  }
  const groups = new Map<string, Candidate[]>();
  for (const c of classify(inp)) {
    const o = ix.objective.get(c.id)!;
    const k = `${c.kind}|${c.reason}|${o.unit}`;
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(c);
  }
  const tasks: Task[] = [];
  const low = inp.prefs.energy === "low" || inp.prefs.mode === "maintenance";
  for (const [, list] of groups) {
    list.sort((a, b) => (ix.order.get(a.id) ?? 0) - (ix.order.get(b.id) ?? 0));
    const first = list[0], unit = ix.objective.get(first.id)!.unit, subject = ix.unitSubject.get(unit)! as SubjectId;
    /* Learning goes in short chunks; practice and checks go by resource. */
    const chunks: Candidate[][] = [];
    if (first.kind === "learn") {
      const cap = low ? 20 : 50;
      let cur: Candidate[] = [], mins = 0;
      for (const c of list) {
        const m = ix.objective.get(c.id)!.minutes;
        if (cur.length && (mins + m > cap || cur.length >= 4)) { chunks.push(cur); cur = []; mins = 0; }
        cur.push(c); mins += m;
      }
      if (cur.length) chunks.push(cur);
    } else chunks.push(list);

    for (const chunk of chunks) {
      const focus = chunk.map((c) => c.id);
      const kind = first.kind;
      let res = kind === "learn" ? null : pickResource(inp, focus, kind);
      /* Checks and practice use a few questions rather than a whole paper; exam practice keeps the paper. */
      const set = kind === "learn" || (kind === "exam" && res?.kind === "paper") ? [] : pickQuestions(inp, focus);
      if (set.length) {
        res = {
          ...set[0], id: bundleId(set.map((r) => r.id)), title: set.map((r) => r.title).join("; "),
          objectives: [...new Set(set.flatMap((r) => r.objectives))], marks: set.reduce((n, r) => n + (r.marks ?? 0), 0),
          minutes: set.reduce((n, r) => n + (r.minutes ?? 0), 0),
        };
      }
      let minutes: number;
      if (res) minutes = res.kind === "paper" || res.kind === "question" ? (res.minutes ?? 60) : low ? 20 : 30;
      else minutes = clamp(focus.reduce((n, id) => n + (ix.objective.get(id)!.minutes), 0), 15, low ? 20 : 45);
      if (kind === "review" && !res) minutes = clamp(focus.length * 5, 5, 20);
      if (low && minutes > 40) continue;

      let score = BASE[first.reason] - (ix.order.get(first.id) ?? 0) / 10000;
      const unitObj = ix.unit.get(unit)!;
      for (const a of school.assessments) {
        const days = (new Date(a.date).getTime() - inp.now.getTime()) / 86_400_000;
        if (days >= 0 && days <= 14 && a.units.includes(unit)) score += 25 * (1 - days / 14);
      }
      if (inp.recent?.some((r) => r.unit === unit && inp.now.getTime() - r.at.getTime() < 20 * 3_600_000)) score -= 15;
      if (!res && kind !== "learn") score -= 10;
      const mode = inp.prefs.mode;
      if (mode === "catch_up" && ["missed", "current", "unchecked", "consolidate", "prerequisite"].includes(first.reason)) score += 20;
      if (mode === "get_ahead" && first.reason === "ahead") score += 40;
      if (mode === "exam") score += kind === "exam" ? 40 : kind === "check" ? 10 : kind === "learn" ? -20 : 0;
      if (mode === "review" && first.reason !== "review") continue;
      if (mode === "weakness" && (first.reason === "weakness" || first.reason === "prerequisite")) score += 40;
      if (mode === "maintenance") score += first.reason === "review" || first.reason === "exam" ? 30 : kind === "learn" ? -40 : 0;
      if (low) score += kind === "learn" ? -25 : first.reason === "review" ? 10 : 0;
      if (inp.prefs.energy === "high" && res?.kind === "paper") score += 10;

      const why = first.why ?? WHY[first.reason](unitObj.title);
      const key = `${kind}:${first.reason}:${res?.id ?? focus.join(",")}`;
      if (inp.skip?.has(key)) continue;
      tasks.push({
        key, kind, reason: first.reason, why, subject, unit, focus,
        objectives: res ? [...new Set([...focus, ...res.objectives])] : focus,
        resource: res?.id ?? null, minutes: range(minutes), score,
      });
    }
  }
  /* One task per resource: the best reason wins it. */
  const byRes = new Map<string, Task>();
  const out: Task[] = [];
  for (const t of tasks.sort((a, b) => b.score - a.score)) {
    if (t.resource) {
      if (byRes.has(t.resource)) continue;
      byRes.set(t.resource, t);
    }
    out.push(t);
  }
  return out;
}

export interface Plan { tasks: Task[]; minutes: number; others: Task[] }

/** The day's plan: fill the time, reviews protected, subjects balanced. */
export function plan(inp: Input): Plan {
  const all = candidates(inp);
  if (all[0]?.kind === "setup") return { tasks: all, minutes: 5, others: [] };
  const budget = inp.prefs.minutes ?? (inp.prefs.energy === "low" ? 30 : inp.prefs.energy === "high" ? 150 : 90);
  const mid = (t: Task) => (t.minutes[0] + t.minutes[1]) / 2;
  const chosen: Task[] = [];
  let used = 0;
  /* Reviews first, up to their share. */
  for (const t of all.filter((x) => x.reason === "review")) {
    if (used + mid(t) > budget * REVIEW_SHARE + 5) break;
    chosen.push(t); used += mid(t);
  }
  /* Then the rest, best first, pulling toward the subjects with least so far. */
  const left = all.filter((t) => !chosen.includes(t));
  const share = new Map<string, number>();
  for (const t of chosen) share.set(t.subject, (share.get(t.subject) ?? 0) + mid(t));
  while (left.length && used < budget) {
    let bi = -1, bs = -Infinity;
    for (let i = 0; i < left.length; i++) {
      const t = left[i];
      if (used + mid(t) > budget + 15) continue;
      /* Interleave: a second piece of a topic already in today's plan waits its turn. */
      const again = chosen.some((c) => c.unit === t.unit) ? 20 : 0;
      const s = t.score - ((share.get(t.subject) ?? 0) / budget) * 40 - again;
      if (s > bs) { bs = s; bi = i; }
    }
    if (bi < 0) break;
    const t = left.splice(bi, 1)[0];
    chosen.push(t); used += mid(t);
    share.set(t.subject, (share.get(t.subject) ?? 0) + mid(t));
  }
  /* Short reviews open the session; the rest keep their order of choice. */
  const tasks = [...chosen.filter((t) => t.reason === "review"), ...chosen.filter((t) => t.reason !== "review")];
  /* What else there is: one line per topic, not every piece of it. */
  const seen = new Set(tasks.map((t) => t.unit));
  const others = all.filter((t) => !tasks.includes(t) && !seen.has(t.unit) && (seen.add(t.unit), true)).slice(0, 20);
  return { tasks, minutes: Math.round(used), others };
}
