/**
 * Which lessons are open (spec §9, §16). Lessons run in course order; from the
 * learner's starting level each required lesson opens when the one before it
 * is passed. Lessons in levels below the starting level are optional and always
 * open. "Unlock everything" in settings opens all, without marking anything
 * learnt.
 */
import type { Catalog } from "./types";

export type LessonStatus = "locked" | "available" | "started" | "passed";

export interface LessonRow { status: string } // ArLessonProgress.status: started | passed

export interface CourseState {
  lessons: Map<string, LessonStatus>;
  next: string | null;             // first required lesson not yet passed, if open
  required: Set<string>;
}

export function levelOrder(levelId: string): number { return Number(levelId.slice(1)) || 0; }

export function courseState(cat: Pick<Catalog, "lessons">, rows: Map<string, LessonRow>, startLevel: number, unlockAll = false): CourseState {
  const ordered = [...cat.lessons].sort((a, b) => a.globalOrder - b.globalOrder);
  const lessons = new Map<string, LessonStatus>();
  const required = new Set<string>();
  let open = true;          // the next required lesson is open while every earlier one is passed
  let next: string | null = null;
  for (const l of ordered) {
    const row = rows.get(l.id);
    const passed = row?.status === "passed";
    const isRequired = levelOrder(l.levelId) >= startLevel;
    if (isRequired) required.add(l.id);
    let st: LessonStatus;
    if (passed) st = "passed";
    else if (!isRequired || open || unlockAll) st = row ? "started" : "available";
    else st = "locked";
    lessons.set(l.id, st);
    if (isRequired && !passed) {
      if (open && !next) next = l.id;
      open = false;
    }
  }
  return { lessons, next, required };
}

export interface Ring { done: number; total: number; pct: number }
const ring = (done: number, total: number): Ring => ({ done, total, pct: total ? Math.round((100 * done) / total) : 0 });

/** Course progress rings: chapter, level and whole course, counting required lessons only. */
export function rings(cat: Pick<Catalog, "lessons">, st: CourseState, focusLessonId: string | null) {
  const focus = cat.lessons.find((l) => l.id === focusLessonId) ?? cat.lessons.find((l) => st.required.has(l.id));
  const req = cat.lessons.filter((l) => st.required.has(l.id));
  const passed = (ls: typeof req) => ls.filter((l) => st.lessons.get(l.id) === "passed").length;
  const ch = req.filter((l) => l.chapterId === focus?.chapterId);
  const lv = req.filter((l) => l.levelId === focus?.levelId);
  return { chapter: ring(passed(ch), ch.length), level: ring(passed(lv), lv.length), total: ring(passed(req), req.length) };
}
