/**
 * What there is to work from, for each objective: the Tafsir Lab practice
 * papers and the MadAsMaths booklets already in the private bucket
 * (DunyaPlan.catalog, the /dunya page), mapped to the curriculum.
 *
 * Chemistry and Biology papers are mapped by the curriculum document
 * (`tests`). A Maths paper is one textbook chapter, and so is a booklet
 * section, which makes their objectives that chapter's.
 */

import type { Catalog, FileRef } from "@/lib/dunya/catalog";
import type { Index, PaperMap } from "./curriculum";

export interface Resource {
  /** "paper:chemistry-test-02", "booklet:<booklet id>@y1-pure-12". */
  id: string;
  kind: "paper" | "booklet" | "question";
  title: string;
  subject: string;
  objectives: string[];
  units: string[];
  marks: number | null;
  minutes: number | null;
  /** Which pages, for a booklet that only partly covers the chapter. */
  pages: string | null;
  questions: number | null;
  files: FileRef[];
  /** Where it comes from, said plainly: never an exam board's name for something that isn't theirs. */
  provenance: string;
  /** Mark scheme or worked answers included. */
  answers: boolean;
  /** A paper's questions, for marking question by question, when they have been read. */
  paperQuestions: PaperMap["questions"] | null;
}

const MATHS_GROUP: Record<string, string> = { Pure: "pure", Mechanics: "mech", Statistics: "stats" };

export function resources(ix: Index, catalog: Catalog): Resource[] {
  const out: Resource[] = [];
  for (const s of catalog.subjects) {
    for (const g of s.groups) {
      for (const p of g.papers) {
        let objectives: string[] = [];
        if (s.id === "maths") {
          const area = MATHS_GROUP[g.name];
          const unit = area && p.n ? `9MA0/y1-${area}-${p.n}` : null;
          objectives = unit ? (ix.inUnit.get(unit) ?? []).map((o) => o.id) : [];
        } else {
          objectives = (ix.c.tests[p.id] ?? []).filter((id) => ix.objective.has(id));
        }
        if (!objectives.length) continue;
        out.push({
          id: `paper:${p.id}`, kind: "paper",
          title: s.id === "maths" ? `${g.name} test ${p.n}: ${p.title}` : `Test ${p.n || p.ref}: ${p.title}`.replace("Test Topic test · ", "Topic test "),
          subject: s.id, objectives, units: [...new Set(objectives.map((id) => ix.objective.get(id)!.unit))],
          marks: p.marks, minutes: p.minutes ?? (p.marks ? Math.round(p.marks * 1.2) : null), pages: null, questions: null,
          files: p.files, provenance: "Tafsir Lab practice paper, written in the board's style (not an official paper)",
          answers: p.files.some((f) => f.label !== "Paper"),
          paperQuestions: ix.c.papers?.[p.id]?.questions ?? null,
        });
        /* Each of its questions on its own, for short checks and practice. */
        for (const q of ix.c.papers?.[p.id]?.questions ?? []) {
          if (!q.img || !q.ans) continue;
          const qo = [...new Set(q.parts.flatMap((x) => x.objectives))].filter((id) => ix.objective.has(id));
          const marks = q.parts.reduce((n, x) => n + x.marks, 0);
          out.push({
            id: `q:${p.id}#${q.n}`, kind: "question",
            title: `${s.id === "maths" ? `${g.name} test ${p.n}` : `Test ${p.n || p.ref}`}, question ${q.n}`.replace("Test Topic test · ", "Topic test "),
            subject: s.id, objectives: qo.length ? qo : objectives, units: [...new Set((qo.length ? qo : objectives).map((id) => ix.objective.get(id)!.unit))],
            marks, minutes: Math.max(3, Math.round(marks * 1.2)), pages: null, questions: null,
            files: [{ label: "Question", key: q.img }, { label: "Worked answer", key: q.ans }],
            provenance: "From a Tafsir Lab practice paper, written in the board's style (not an official paper)",
            answers: true, paperQuestions: [q],
          });
        }
      }
    }
  }
  for (const b of catalog.booklets ?? []) {
    for (const point of b.points) {
      const unit = `9MA0/${point}`;
      const list = ix.inUnit.get(unit);
      if (!list?.length) continue;
      out.push({
        id: `booklet:${b.id}@${point}`, kind: "booklet", title: b.title, subject: "maths",
        objectives: list.map((o) => o.id), units: [unit], marks: null, minutes: null,
        pages: b.parts?.[point] ?? null, questions: b.questions,
        files: [{ label: "Booklet", key: b.key }],
        provenance: "MadAsMaths question booklet by T. Madas, for personal revision use; answers not included",
        answers: false, paperQuestions: null,
      });
    }
  }
  return out;
}

/** "qs:q:paper#2+q:paper#5": several questions worked as one task. */
export const bundleId = (ids: string[]) => `qs:${ids.join("+")}`;
export const bundleParts = (id: string) => (id.startsWith("qs:") ? id.slice(3).split("+") : [id]);

/** Every key a question resource may hand out, for the file route. */
export function questionKeys(list: Resource[]): Set<string> {
  const s = new Set<string>();
  for (const r of list) if (r.kind === "question") for (const f of r.files) s.add(f.key);
  return s;
}

/** Resources by objective. */
export function byObjective(list: Resource[]): Map<string, Resource[]> {
  const m = new Map<string, Resource[]>();
  for (const r of list) for (const id of r.objectives) (m.get(id) ?? m.set(id, []).get(id)!).push(r);
  return m;
}
