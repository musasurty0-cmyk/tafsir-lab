/**
 * Where school has got to: kept apart from mastery, because attending a
 * lesson is not knowing it and missing one is not not-knowing it.
 *
 * Per teaching stream (Biology; Chemistry; Maths Pure, Statistics and
 * Mechanics) the student says which unit the class is on, and optionally how
 * far into it. Units before it count as taught only once the student has
 * confirmed that ("Has your class covered everything before this?").
 * Any unit can be marked missed, taught, not yet taught or unsure by hand,
 * and that always wins.
 */

import type { Index, Subject } from "./curriculum";

export type SchoolStatus = "not_taught" | "current" | "taught" | "missed" | "unsure";

export interface StreamPosition {
  /** The unit the class is on now; null when unknown. */
  unit: string | null;
  /** How far into that unit: the objective the class has reached. */
  objective?: string | null;
  /** The student confirmed everything earlier in the stream was covered. */
  confirmed?: boolean;
  /** When the position was last changed, ISO. */
  at?: string;
}

export interface Assessment { id: string; subject: string; date: string; title: string; units: string[] }

export interface School {
  v: 1;
  streams: Record<string, StreamPosition>;
  /** Overrides by unit. */
  units: Record<string, SchoolStatus>;
  assessments: Assessment[];
}

export const EMPTY_SCHOOL: School = { v: 1, streams: {}, units: {}, assessments: [] };

export function asSchool(raw: unknown): School {
  const s = raw as Partial<School> | null;
  if (!s || s.v !== 1) return { ...EMPTY_SCHOOL, streams: {}, units: {}, assessments: [] };
  return {
    v: 1,
    streams: s.streams && typeof s.streams === "object" ? s.streams : {},
    units: s.units && typeof s.units === "object" ? s.units : {},
    assessments: Array.isArray(s.assessments) ? s.assessments : [],
  };
}

export const SCHOOL_LABEL: Record<SchoolStatus, string> = {
  not_taught: "Not yet taught",
  current: "Being taught now",
  taught: "Taught at school",
  missed: "Missed",
  unsure: "Unsure",
};

/** A unit's status at school. */
export function unitStatus(ix: Index, school: School, unitId: string): SchoolStatus {
  const set = school.units[unitId];
  if (set) return set;
  const u = ix.unit.get(unitId);
  if (!u?.stream) return "unsure";
  const subject = ix.subject.get(ix.unitSubject.get(unitId) ?? "");
  const stream = subject?.streams.find((s) => s.id === u.stream);
  if (!stream || stream.untracked) return "unsure";
  const pos = school.streams[stream.id];
  if (!pos?.unit) return "unsure";
  const at = stream.units.indexOf(pos.unit), me = stream.units.indexOf(unitId);
  if (at < 0 || me < 0) return "unsure";
  if (me === at) return "current";
  if (me > at) return "not_taught";
  return pos.confirmed ? "taught" : "unsure";
}

/** An objective's status at school: its unit's, refined inside the unit being taught. */
export function objectiveStatus(ix: Index, school: School, objectiveId: string): SchoolStatus {
  const o = ix.objective.get(objectiveId);
  if (!o) return "unsure";
  const st = unitStatus(ix, school, o.unit);
  if (st !== "current") return st;
  const u = ix.unit.get(o.unit)!;
  const pos = u.stream ? school.streams[u.stream] : undefined;
  if (!pos?.objective) return "current";
  const list = ix.inUnit.get(o.unit) ?? [];
  const at = list.findIndex((x) => x.id === pos.objective), me = list.findIndex((x) => x.id === objectiveId);
  if (at < 0 || me < 0) return "current";
  return me < at ? "taught" : me === at ? "current" : "not_taught";
}

/** Whether the student has said anything about school for this subject. */
export function hasPosition(s: Subject, school: School): boolean {
  return s.streams.some((st) => !st.untracked && !!school.streams[st.id]?.unit);
}

/** The unit after the class's current one, in a stream: what to get ahead on. */
export function nextUnits(s: Subject, school: School, ahead: number): string[] {
  const out: string[] = [];
  for (const st of s.streams) {
    if (st.untracked) continue;
    const pos = school.streams[st.id];
    if (!pos?.unit) continue;
    const at = st.units.indexOf(pos.unit);
    for (let i = 1; i <= ahead && at + i < st.units.length; i++) out.push(st.units[at + i]);
  }
  return out;
}
