/**
 * Each specification as its board numbers it, down to the point:
 *
 *   Chemistry  Module 3 › 3.2 Physical chemistry › 3.2.1 Enthalpy changes › (a) (b) …
 *   Biology    Topic 2 › 2.10 › its sub-points (i) (ii) …
 *   Maths      Pure › Topic 7 Differentiation › 7.2 › its parts
 *
 * A "page" is what one sitting of notes covers: a Chemistry subsection, a
 * Biology spec point, a Maths spec statement. Pages are in specification
 * order, which is what Previous and Next follow.
 */

import { objectiveName, type Index, type SubjectId } from "./curriculum";

export interface SpecNode { id: string; code: string; title: string; page?: string; children?: SpecNode[] }
export interface SpecPage { key: string; subject: SubjectId; code: string; title: string; crumbs: string[]; objectives: string[]; unit: string }

const num = (s: string) => s.split(/[.\s]/).map((x) => parseInt(x, 10) || 0);
const byCode = (a: string, b: string) => {
  const x = num(a), y = num(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? -1) !== (y[i] ?? -1)) return (x[i] ?? -1) - (y[i] ?? -1);
  return 0;
};
const short = (t: string) => t.replace(/:.*$/, "").trim();

/** "P10.1 – P10.2" → { strand: "P", topic: 10, point: "10.1" } */
export function mathsCode(code: string): { strand: "P" | "S" | "M"; topic: number; point: string } | null {
  const m = /([PSM])(\d+)\.(\d+)/.exec(code);
  return m ? { strand: m[1] as "P" | "S" | "M", topic: Number(m[2]), point: `${m[2]}.${m[3]}` } : null;
}

export function specOf(ix: Index, subjectId: SubjectId): { tree: SpecNode[]; pages: SpecPage[] } {
  const s = ix.subject.get(subjectId);
  if (!s) return { tree: [], pages: [] };
  const pages: SpecPage[] = [];
  const tree: SpecNode[] = [];

  if (subjectId === "chemistry") {
    const units = [...s.units].sort((a, b) => byCode(a.code, b.code));
    for (const u of units) {
      const modTitle = u.module ?? `Module ${u.code.split(".")[0]}`;
      const modId = `mod:${u.code.split(".")[0]}`;
      let mod = tree.find((n) => n.id === modId);
      if (!mod) tree.push(mod = { id: modId, code: u.code.split(".")[0], title: modTitle.replace(/^Module \d+:\s*/, ""), children: [] });
      const secCode = u.code.split(".").slice(0, 2).join(".");
      const secTitle = (u.section ?? secCode).replace(/^[\d.]+\s*/, "");
      let sec = mod.children!.find((n) => n.code === secCode);
      if (!sec) mod.children!.push(sec = { id: `sec:${secCode}`, code: secCode, title: secTitle, children: [] });
      sec.children!.push({ id: u.id, code: u.code, title: u.title, page: u.id });
      pages.push({ key: u.id, subject: "chemistry", code: u.code, title: u.title, crumbs: [`Module ${mod.code}: ${mod.title}`, `${secCode} ${secTitle}`], objectives: (ix.inUnit.get(u.id) ?? []).map((o) => o.id), unit: u.id });
    }
  } else if (subjectId === "biology") {
    const units = [...s.units].sort((a, b) => byCode(a.code.replace(/\D+/, ""), b.code.replace(/\D+/, "")));
    for (const u of units) {
      const node: SpecNode = { id: u.id, code: u.code, title: u.title, children: [] };
      tree.push(node);
      for (const o of [...(ix.inUnit.get(u.id) ?? [])].sort((a, b) => byCode(a.code, b.code))) {
        const title = objectiveName(o, 70);
        node.children!.push({ id: o.id, code: o.code, title, page: o.id });
        pages.push({ key: o.id, subject: "biology", code: o.code, title, crumbs: [`${u.code}: ${u.title}`], objectives: [o.id], unit: u.id });
      }
    }
  } else if (subjectId === "maths") {
    const STRANDS = { P: "Pure", S: "Statistics", M: "Mechanics" } as const;
    const topicName = new Map((s.statements ?? []).map((st) => [st.code.split(".")[0], st.topic]));
    const groups = new Map<string, { strand: "P" | "S" | "M"; topic: number; point: string; objs: string[]; unit: string }>();
    for (const o of s.objectives) {
      const c = mathsCode(o.statements?.[0] ?? o.code);
      if (!c) continue;
      const key = `${c.strand}${c.point}`;
      const g = groups.get(key) ?? { ...c, objs: [], unit: o.unit };
      g.objs.push(o.id);
      groups.set(key, g);
    }
    const sorted = [...groups.entries()].sort(([, a], [, b]) => "PSM".indexOf(a.strand) - "PSM".indexOf(b.strand) || byCode(a.point, b.point));
    for (const [key, g] of sorted) {
      let strand = tree.find((n) => n.id === `strand:${g.strand}`);
      if (!strand) tree.push(strand = { id: `strand:${g.strand}`, code: "", title: STRANDS[g.strand], children: [] });
      const tName = (topicName.get(`${g.strand}${g.topic}`) ?? "").replace(/�/g, "’");
      let topic = strand.children!.find((n) => n.code === `Topic ${g.topic}`);
      if (!topic) strand.children!.push(topic = { id: `topic:${g.strand}${g.topic}`, code: `Topic ${g.topic}`, title: tName, children: [] });
      const names = [...new Set(g.objs.map((id) => short(objectiveName(ix.objective.get(id)!, 60))))];
      const title = names[0].length > 64 ? names[0].slice(0, 62).replace(/\s\S*$/, "") + "…" : names[0];
      const pageKey = `9MA0/${key}`;
      topic.children!.push({ id: pageKey, code: g.point, title, page: pageKey });
      pages.push({ key: pageKey, subject: "maths", code: g.point, title, crumbs: [STRANDS[g.strand], `Topic ${g.topic}: ${tName}`], objectives: g.objs, unit: g.unit });
    }
  }
  return { tree, pages };
}

/** The Learn page an objective is on. */
export function pageKeyOf(ix: Index, objectiveId: string): string | null {
  const o = ix.objective.get(objectiveId);
  if (!o) return null;
  const s = ix.subjectOf.get(objectiveId);
  if (s === "chemistry") return o.unit;
  if (s === "biology") return o.id;
  if (s === "maths") { const c = mathsCode(o.statements?.[0] ?? o.code); return c ? `9MA0/${c.strand}${c.point}` : null; }
  return null;
}
