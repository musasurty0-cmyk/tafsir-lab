/**
 * Where an imported deck belongs in the specification, from its Anki path
 * ("A Level Chemistry::3: Periodic table and energy::3.2 Physical
 * Chemistry::3.2.1 Enthalpy Changes", "Biology::Biology Topic 2::Proteins::
 * Enzymes", "Biology::Core Practicals::CP1 - Daphnia").
 *
 *   1. the subject, from any part of the path;
 *   2. the unit: a spec number in the path (2.1.3, Topic 2), a core practical
 *      (CP5), or failing that the unit whose title best matches;
 *   3. the spec point inside it whose words best match the deck's own name.
 *
 * Deterministic, so the same deck always lands in the same place, and
 * nothing is stored: rename the deck and it moves.
 */

import type { Index, Objective, SubjectId } from "./curriculum";
import { unitStatus, type School } from "./school";
import type { Mastery } from "./mastery";

export interface Placement {
  subject: SubjectId | null;
  unit: string | null;
  objective: string | null;
  practical: string | null;
  /** Sorts decks into specification order. */
  order: number[];
  /** The deck's own name, without the path. */
  label: string;
}

const STOP = new Set(["the", "and", "of", "a", "an", "in", "to", "for", "on", "with", "as", "by", "level", "topic", "biology", "chemistry", "maths", "practice", "questions", "extra", "basics", "basic", "part", "from", "qs", "sub", "topics"]);
/* Words students use for things the spec words differently. */
const ALIAS: Record<string, string[]> = {
  carbohydrates: ["monosaccharides", "disaccharides", "polysaccharides"], cvd: ["cardiovascular"],
  lungs: ["lung"], ldl: ["lipoproteins", "ldls"], hdl: ["lipoproteins", "hdls"], circulatory: ["circulation"],
  dna: ["dna"],
};
const stem = (w: string) => w.length > 6 ? w.slice(0, 6) : w;
export function words(s: string): string[] {
  const out: string[] = [];
  for (const w of s.toLowerCase().replace(/[^a-z0-9\s-]/g, " ").split(/[\s-]+/)) {
    if (w.length < 3 || STOP.has(w) || /^\d+$/.test(w)) continue;
    out.push(stem(w));
    for (const a of ALIAS[w] ?? []) out.push(stem(a));
  }
  return out;
}
function score(query: string[], target: string): number {
  const t = new Set(words(target));
  return query.reduce((n, w) => n + (t.has(w) ? 1 : 0), 0);
}
const objText = (o: Objective) => [o.title ?? "", o.text, ...o.points].join(" ");
const codeNum = (c: string) => c.replace(/[^\d.]/g, "").split(".").filter(Boolean).map(Number);
const cmpCode = (a: string, b: string) => { const x = codeNum(a), y = codeNum(b); for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? -1) !== (y[i] ?? -1)) return (x[i] ?? -1) - (y[i] ?? -1); return 0; };

function subjectOf(parts: string[]): SubjectId | null {
  const s = parts.join(" ").toLowerCase();
  if (/chem/.test(s)) return "chemistry";
  if (/biol/.test(s)) return "biology";
  if (/math|pure|mechanic|statistic/.test(s)) return "maths";
  return null;
}

export function placeDeck(ix: Index, name: string): Placement {
  const parts = name.split("::").map((p) => p.trim()).filter(Boolean);
  const label = parts[parts.length - 1] ?? name;
  const subject = subjectOf(parts);
  const none: Placement = { subject, unit: null, objective: null, practical: null, order: [subject ? SUBJ.indexOf(subject) : 9, 9999, 9999, 0], label };
  if (!subject) return none;
  const subj = ix.subject.get(subject);
  if (!subj) return none;
  const units = [...subj.units].sort((a, b) => cmpCode(a.code, b.code));
  const unitIx = (id: string) => units.findIndex((u) => u.id === id);

  let unit: string | null = null, practical: string | null = null, fromLeaf = false;
  /* A core practical: "CP5", "CP-10", "Core practical 5". */
  for (const p of [...parts].reverse()) {
    const m = /\bCP\s*-?\s*(\d+)\b|core practical\s*(\d+)/i.exec(p);
    if (m) { const pr = subj.practicals.find((x) => x.id === `${subj.qual}/CP${m[1] ?? m[2]}`); if (pr) { practical = pr.id; unit = pr.unit; } break; }
  }
  /* A spec number in the path, nearest the deck itself first. */
  if (!unit) for (const p of [...parts].reverse()) {
    if (subject === "biology") { const m = /topic\s*(\d+)/i.exec(p); if (m && ix.unit.has(`9BN0/T${m[1]}`)) { unit = `9BN0/T${m[1]}`; break; } }
    const m = /(?:^|[^\d.])(\d+\.\d+(?:\.\d+)?)(?![\d.])/.exec(p);
    if (m) {
      const u = units.find((x) => x.code === m[1]) ?? (m[1].split(".").length === 2 ? units.find((x) => x.code.startsWith(`${m[1]}.`)) : undefined);
      if (u) { unit = u.id; fromLeaf = p === parts[parts.length - 1]; break; }
    }
  }
  /* Otherwise the unit whose title shares the most words with the deck. */
  if (!unit) {
    const q = words(label);
    let best = 0;
    for (const u of units) { const s = score(q, u.title); if (s > best) { best = s; unit = u.id; } }
  }
  if (!unit) return none;

  /* The spec point inside the unit that matches the deck's name best (then its parents'). */
  const objs = [...(ix.inUnit.get(unit) ?? [])].sort((a, b) => cmpCode(a.code, b.code));
  let objective: string | null = null;
  /* A deck named for the whole subsection ("3.2.1 Enthalpy Changes", or just its title) covers all of it. */
  const u = ix.unit.get(unit)!;
  const lw = words(label), whole = fromLeaf || (lw.length > 0 && score(lw, u.title) >= Math.ceil(lw.length * 0.8));
  if (!practical && !whole) {
    for (const p of [...parts].reverse()) {
      const q = words(p);
      if (!q.length) continue;
      let best = 0;
      for (const o of objs) { const s = score(q, objText(o)); if (s > best) { best = s; objective = o.id; } }
      if (objective) break;
      if (/^\d/.test(p) || /topic\s*\d/i.test(p)) break; // don't go above the unit
    }
  }
  const oi = objective ? objs.findIndex((o) => o.id === objective) : practical ? 900 : 950;
  return { subject, unit, objective, practical, order: [SUBJ.indexOf(subject), unitIx(unit), oi, 0], label };
}

const SUBJ: SubjectId[] = ["biology", "chemistry", "maths"];

export const byPlacement = (a: Placement, b: Placement) => {
  for (let i = 0; i < 3; i++) if (a.order[i] !== b.order[i]) return a.order[i] - b.order[i];
  return a.label.localeCompare(b.label, undefined, { numeric: true });
};

/* ── Whether a deck's new cards are in play yet ── */


/**
 * Why a unit's new cards are in play, or null if they're held back:
 * marked off by you, on by you, taught or being taught at school, or
 * already started in the app. Cards you've already reviewed carry on
 * regardless; this only decides when new ones start.
 */
export type OpenReason = "you" | "taught" | "current" | "started" | "unplaced";
export function openReason(ix: Index, school: School, mastery: Map<string, Mastery>, prefs: { cardsOpen: string[]; cardsClosed: string[] }, unit: string | null): OpenReason | null {
  if (!unit) return "unplaced";
  if (prefs.cardsClosed.includes(unit)) return null;
  if (prefs.cardsOpen.includes(unit)) return "you";
  const st = unitStatus(ix, school, unit);
  if (st === "taught") return "taught";
  if (st === "current") return "current";
  if ((ix.inUnit.get(unit) ?? []).some((o) => (mastery.get(o.id)?.state ?? "unassessed") !== "unassessed")) return "started";
  return null;
}
