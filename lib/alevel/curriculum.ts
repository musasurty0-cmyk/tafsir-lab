/**
 * The A-level curriculum: three qualifications, each broken into units (a
 * Chemistry subsection, a Biology topic, a Maths chapter) and objectives (an
 * OCR learning outcome, an Edexcel statement, a part of a Maths chapter),
 * plus prerequisite edges between objectives.
 *
 * The document itself is in the database (AlCurriculum), never in this
 * repository: it carries the boards' own words. This file only describes
 * its shape and indexes it.
 *
 * Objective ids are permanent. Evidence is stored against them.
 */

export type SubjectId = "biology" | "chemistry" | "maths" | "prior";
export type ObjectiveKind = "knowledge" | "calculation" | "procedural" | "practical" | "skill";

export interface Unit {
  id: string;
  /** "2.1.3", "Topic 2", "Year 1 Pure 12". */
  code: string;
  title: string;
  /** 1 or 2; 0 for prior knowledge. */
  year: number;
  /** The teaching stream it belongs to; null for prior knowledge. */
  stream: string | null;
  page?: number;
  module?: string;
  section?: string;
}

export interface Objective {
  id: string;
  unit: string;
  /** "2.1.3(e)", "1.4", "P7.2". */
  code: string;
  /** A short name, where one was written (the Maths parts); otherwise the text is the name. */
  title?: string;
  /** The board's statement, or the stem of one with points. */
  text: string;
  /** Sub-points: "(i) mass", "ii) Know the differences…". */
  points: string[];
  guidance?: string;
  group?: string | null;
  /** 9MA0 statement codes behind a Maths part. */
  statements?: string[];
  year: number;
  page?: number;
  /** A rough estimate of first-learning time, in minutes. */
  minutes: number;
  kind: ObjectiveKind;
  pag?: string[];
  authored?: boolean;
}

export interface Stream {
  id: string;
  name: string;
  /** Units in default teaching order. */
  units: string[];
  /** Taught throughout rather than in order (OCR Module 1). */
  untracked?: boolean;
}

export interface Practical { id: string; code: string; title: string; unit: string; page?: number; kind: string }

export interface Subject {
  id: SubjectId;
  name: string;
  qual: string;
  board: string;
  title: string;
  version: string;
  sourceUrl: string | null;
  retrieved: string;
  streams: Stream[];
  units: Unit[];
  objectives: Objective[];
  practicals: Practical[];
  statements?: { code: string; topic: string; text: string; page: number }[];
}

export type EdgeKind = "essential" | "helpful";
export interface Edge { from: string; to: string; kind: EdgeKind }

/** One marked part of a practice paper: "2(b)", 3 marks, testing these objectives (a suggested mapping). */
export interface PaperPart { id: string; label: string; marks: number; text: string; objectives: string[]; confidence: "auto" | "low"; mcq?: string }
/** A question: its parts, and its picture and worked answer's picture in the private bucket. */
export interface PaperQuestion { n: string; parts: PaperPart[]; img?: string; ans?: string }
export interface PaperMap { total: number; questions: PaperQuestion[]; mapping: string }

export interface Curriculum {
  v: 1;
  built: string;
  examYear: number;
  subjects: Subject[];
  edges: Edge[];
  /** Tafsir Lab practice papers (DunyaPlan.catalog) → the objectives they test. */
  tests: Record<string, string[]>;
  /** Each practice paper's questions and parts, by paper id. */
  papers?: Record<string, PaperMap>;
  /** Published grade boundaries by qualification and series (lib/alevel/grades.ts). */
  /** Textbooks: their chapters and numbered sections, each mapped to the objective whose notes cover it (private data). */
  textbooks?: { id: string; subject: SubjectId; title: string; publisher: string; chapters: { n: number; title: string; unit: string; sections: { code: string; title: string; objective: string }[] }[] }[];
  boundaries?: { source: string; boundaries: Record<string, Record<string, { overall?: { max: number; "A*": number; A: number; B: number; C: number; D: number; E: number }; papers?: Record<string, { max: number; "A*": number; A: number; B: number; C: number; D: number; E: number; name?: string }> }>> } | null;
  note?: string;
}

export function asCurriculum(raw: unknown): Curriculum | null {
  const c = raw as Curriculum | null;
  if (!c || c.v !== 1 || !Array.isArray(c.subjects) || !Array.isArray(c.edges)) return null;
  return c;
}

/** Everything indexed once, for the scheduler and the pages. */
export interface Index {
  c: Curriculum;
  subject: Map<string, Subject>;
  unit: Map<string, Unit>;
  objective: Map<string, Objective>;
  subjectOf: Map<string, SubjectId>;
  unitSubject: Map<string, SubjectId>;
  /** Objectives of each unit, in order. */
  inUnit: Map<string, Objective[]>;
  /** What an objective needs, and what needs it. */
  needs: Map<string, Edge[]>;
  neededBy: Map<string, Edge[]>;
  /** Position of each objective in its subject's default teaching order. */
  order: Map<string, number>;
  /** Tests by objective. */
  testsFor: Map<string, string[]>;
}

export function index(c: Curriculum): Index {
  const subject = new Map<string, Subject>(), unit = new Map<string, Unit>(), objective = new Map<string, Objective>();
  const subjectOf = new Map<string, SubjectId>(), unitSubject = new Map<string, SubjectId>(), inUnit = new Map<string, Objective[]>();
  const needs = new Map<string, Edge[]>(), neededBy = new Map<string, Edge[]>(), order = new Map<string, number>();
  const testsFor = new Map<string, string[]>();
  for (const s of c.subjects) {
    subject.set(s.id, s);
    for (const u of s.units) { unit.set(u.id, u); unitSubject.set(u.id, s.id); }
    for (const o of s.objectives) {
      objective.set(o.id, o);
      subjectOf.set(o.id, s.id);
      const list = inUnit.get(o.unit) ?? [];
      list.push(o);
      inUnit.set(o.unit, list);
    }
    /* Teaching order: stream by stream, unit by unit (streams interleave at school, so this is per stream). */
    let n = 0;
    for (const st of s.streams) for (const uid of st.units) for (const o of inUnit.get(uid) ?? []) order.set(o.id, n++);
    for (const o of s.objectives) if (!order.has(o.id)) order.set(o.id, n++);
  }
  for (const e of c.edges) {
    (needs.get(e.to) ?? needs.set(e.to, []).get(e.to)!).push(e);
    (neededBy.get(e.from) ?? neededBy.set(e.from, []).get(e.from)!).push(e);
  }
  for (const [paper, ids] of Object.entries(c.tests)) for (const id of ids) (testsFor.get(id) ?? testsFor.set(id, []).get(id)!).push(paper);
  return { c, subject, unit, objective, subjectOf, unitSubject, inUnit, needs, neededBy, order, testsFor };
}

/** The name to show for an objective: its own title, or its text cut at a sensible place. */
export function objectiveName(o: Objective, max = 90): string {
  if (o.title) return o.title;
  const strip = (p: string) => p.replace(/^\(?[ivx]+\)\s*/i, "").replace(/[,;.]\s*$/, "");
  let t = o.text || (o.points.length ? o.points.map(strip).join("; ") : o.code);
  /* A stem with points ("use of the terms:") is named by its points. */
  if (/:\s*$/.test(t) && o.points.length) {
    t = `${t.replace(/:\s*$/, "")}: ${o.points.map(strip).join(", ")}`;
  }
  t = t.replace(/:$/, "");
  if (t.length <= max) return capital(t);
  const cut = t.slice(0, max);
  const at = Math.max(cut.lastIndexOf(", "), cut.lastIndexOf(" ("), cut.lastIndexOf("; "));
  return capital((at > 40 ? cut.slice(0, at) : cut.slice(0, cut.lastIndexOf(" "))) + "…");
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The unit a stream's teaching reaches at a given unit id, by position. */
export function unitPosition(s: Subject, unitId: string): { stream: Stream; at: number } | null {
  for (const st of s.streams) {
    const at = st.units.indexOf(unitId);
    if (at >= 0) return { stream: st, at };
  }
  return null;
}
