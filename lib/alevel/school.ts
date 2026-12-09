/**
 * Where school has got to: kept apart from mastery, because attending a
 * lesson is not knowing it and missing one is not not-knowing it.
 *
 * Each subject is taught by two teachers at once, each on their own topic,
 * and neither follows the specification's order. So nothing is inferred from
 * order. What the school has covered is:
 *   - each teacher's current topic ("current"),
 *   - topics marked taught or missed by hand,
 *   - and a topic a teacher has moved on from, which is marked taught then
 *     (unless it was marked missed).
 * Anything else is "unsure": not marked, and so not assumed either way.
 */

import type { Index, Subject } from "./curriculum";

export type SchoolStatus = "not_taught" | "current" | "taught" | "missed" | "unsure";

export interface Teacher {
  id: string;
  /** Optional: "Mr A", "Pure". */
  name: string;
  /** The topic (unit) this teacher is on now. */
  unit: string | null;
  /** What this teacher does next, when known; otherwise guessed from the course order. */
  next: string | null;
  at?: string;
}

export interface Assessment { id: string; subject: string; date: string; title: string; units: string[] }

export interface School {
  v: 2;
  teachers: Record<string, Teacher[]>;
  /** Marked by hand, or when a teacher moved on. */
  units: Record<string, SchoolStatus>;
  assessments: Assessment[];
}

export const TEACHERS_PER_SUBJECT = 2;
export const EMPTY_SCHOOL: School = { v: 2, teachers: {}, units: {}, assessments: [] };

const blankTeacher = (i: number): Teacher => ({ id: String.fromCharCode(97 + i), name: "", unit: null, next: null });

/** Every subject's teachers, two each, filled in where the student has set them. */
export function teachersOf(school: School, subject: string): Teacher[] {
  const have = school.teachers[subject] ?? [];
  return Array.from({ length: Math.max(TEACHERS_PER_SUBJECT, have.length) }, (_, i) => ({ ...blankTeacher(i), ...have[i] }));
}

const V1_SUBJECT: Record<string, string> = { biology: "biology", chemistry: "chemistry", pure: "maths", statistics: "maths", mechanics: "maths" };

export function asSchool(raw: unknown): School {
  const s = raw as Record<string, unknown> | null;
  const units = s?.units && typeof s.units === "object" ? s.units as Record<string, SchoolStatus> : {};
  const assessments = Array.isArray(s?.assessments) ? s!.assessments as Assessment[] : [];
  if (s?.v === 2) {
    return { v: 2, teachers: s.teachers && typeof s.teachers === "object" ? s.teachers as Record<string, Teacher[]> : {}, units, assessments };
  }
  if (s?.v === 1 && s.streams && typeof s.streams === "object") {
    /* The first version kept one position per course stream; each becomes a teacher. */
    const teachers: Record<string, Teacher[]> = {};
    for (const [stream, pos] of Object.entries(s.streams as Record<string, { unit?: string | null }>)) {
      const subj = V1_SUBJECT[stream];
      if (!subj || !pos?.unit) continue;
      const list = teachers[subj] ?? (teachers[subj] = []);
      list.push({ ...blankTeacher(list.length), unit: pos.unit });
    }
    return { v: 2, teachers, units, assessments };
  }
  return { v: 2, teachers: {}, units: {}, assessments: [] };
}

export const SCHOOL_LABEL: Record<SchoolStatus, string> = {
  not_taught: "Not yet taught",
  current: "Being taught now",
  taught: "Taught at school",
  missed: "Missed",
  unsure: "Not marked",
};

/** A unit's status at school. */
export function unitStatus(ix: Index, school: School, unitId: string): SchoolStatus {
  const set = school.units[unitId];
  if (set) return set;
  const subject = ix.unitSubject.get(unitId);
  if (subject && teachersOf(school, subject).some((t) => t.unit === unitId)) return "current";
  return "unsure";
}

/** An objective's status at school: its unit's. */
export function objectiveStatus(ix: Index, school: School, objectiveId: string): SchoolStatus {
  const o = ix.objective.get(objectiveId);
  return o ? unitStatus(ix, school, o.unit) : "unsure";
}

/** Whether the student has said anything about school for this subject. */
export function hasPosition(s: Subject, school: School): boolean {
  if (teachersOf(school, s.id).some((t) => t.unit)) return true;
  return s.units.some((u) => school.units[u.id]);
}

/**
 * What each teacher does next: what the student said, or else the next topic
 * in the course's usual order after the teacher's current one that school
 * hasn't covered yet. A guess, used only to get ahead.
 */
export function nextUnits(ix: Index, s: Subject, school: School, ahead: number): string[] {
  const out = new Set<string>();
  for (const t of teachersOf(school, s.id)) {
    if (!t.unit) continue;
    let left = ahead;
    if (t.next && ix.unit.has(t.next)) { out.add(t.next); left--; }
    const stream = s.streams.find((st) => st.units.includes(t.unit!));
    if (!stream) continue;
    for (let i = stream.units.indexOf(t.unit) + 1; i < stream.units.length && left > 0; i++) {
      const u = stream.units[i];
      const st = unitStatus(ix, school, u);
      if (st === "taught" || st === "current" || st === "missed" || out.has(u)) continue;
      out.add(u); left--;
    }
  }
  return [...out];
}
