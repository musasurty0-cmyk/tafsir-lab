/**
 * Who wrote each block of a shared page.
 *
 * Every line (paragraph, heading) carries `by`: the people who have written in
 * it, first writer first, as "id~Name|id~Name". A line that already had words
 * in it before names were recorded, and is then added to, starts with "?|":
 * someone else wrote the start of it, and nobody knows who, so the page must
 * not claim it was the person who added to it.
 *
 * The rules, all worked out from the document before and after one local edit:
 *   · a line you start is yours, and so is one you empty and start again;
 *   · adding words to someone's line adds you after them;
 *   · deleting, splitting, joining, moving or restyling lines writes nothing,
 *     so it changes nobody's name.
 */

import type { Node as PMNode } from "@tiptap/pm/model";

export interface Person { id: string; name: string }
export interface Byline { unknownStart: boolean; people: Person[] }

/** Past this, a line is the group's: more initials would crowd out the words. */
const MAX_PEOPLE = 4;

const clean = (s: string) => s.replace(/[|~]/g, " ").replace(/\s+/g, " ").trim();

export function parseBy(by: unknown): Byline {
  const parts = typeof by === "string" ? by.split("|").filter(Boolean) : [];
  const people: Person[] = [];
  for (const p of parts) {
    const i = p.indexOf("~");
    if (i > 0) people.push({ id: p.slice(0, i), name: p.slice(i + 1) });
  }
  return { unknownStart: parts[0] === "?", people };
}

export function formatBy(b: Byline): string | null {
  const s = b.people.slice(0, MAX_PEOPLE).map((p) => `${clean(p.id)}~${clean(p.name)}`).join("|");
  return s ? (b.unknownStart ? `?|${s}` : s) : null;
}

/** "Musa Surty" → "MS", "Omid" → "O": the first and last names. */
export function personInitials(name: string): string {
  const w = name.trim().split(/\s+/).filter(Boolean);
  if (!w.length) return "?";
  const first = [...w[0]][0], last = w.length > 1 ? [...w[w.length - 1]][0] : "";
  return (first + last).toUpperCase();
}

/** Were these two lines written by the same people? */
export function sameWriters(a: string | null, b: string | null): boolean {
  const key = (by: string | null) => {
    const l = parseBy(by);
    return (l.unknownStart ? "?" : "") + l.people.map((p) => p.id).sort().join("|");
  };
  return key(a) === key(b);
}

/** The full names, for whoever points at the initials. */
export function writersLabel(by: string | null): string {
  const { unknownStart, people } = parseBy(by);
  const names = people.map((p) => p.name).join(", ");
  return unknownStart ? `Added to by ${names}` : names;
}

export interface Line { pos: number; text: string; by: string | null }

/** The text lines of `doc` that touch from–to. */
function linesIn(doc: PMNode, from: number, to: number): Line[] {
  const out: Line[] = [];
  const a = Math.max(0, from - 1), b = Math.min(doc.content.size, to + 1);
  doc.nodesBetween(a, b, (node, pos) => {
    if (!node.isTextblock) return true;
    if ("by" in node.attrs) out.push({ pos, text: node.textContent, by: (node.attrs.by as string | null) ?? null });
    return false;
  });
  return out;
}

/** Does `now` still hold the start or the end of `before`? (The same line, added to.) */
function sameLine(before: string, now: string): boolean {
  const n = Math.min(3, before.length);
  return now.startsWith(before.slice(0, n)) || now.endsWith(before.slice(-n));
}

function together(lines: Line[]): string | null {
  const people: Person[] = [];
  let unknownStart = false;
  for (const l of lines) {
    const b = parseBy(l.by);
    if (b.unknownStart || !b.people.length) unknownStart = true;
    for (const p of b.people) if (!people.some((q) => q.id === p.id)) people.push(p);
  }
  return formatBy({ unknownStart, people });
}

/** Whose `line` is, after `me` turned the lines `olds` into it. */
export function byFor(line: Line, olds: Line[], me: Person): string | null {
  const mine = formatBy({ unknownStart: false, people: [me] });
  // An empty line shows no name; it is held for whoever made it.
  if (!line.text.trim()) return mine;

  if (olds.some((o) => o.text === line.text && o.by === line.by)) return line.by;
  // Nothing written: what is here was here already, cut, split or joined.
  const whole = olds.find((o) => o.text.includes(line.text));
  if (whole) return whole.by;
  if (olds.map((o) => o.text).join("").includes(line.text)) {
    return together(olds.filter((o) => o.text && line.text.includes(o.text)));
  }

  const before = olds.find((o) => o.text.trim() && sameLine(o.text, line.text));
  if (!before) return mine;
  const b = parseBy(before.by);
  if (!b.people.length) return formatBy({ unknownStart: true, people: [me] });
  if (b.people.some((p) => p.id === me.id) || b.people.length >= MAX_PEOPLE) return before.by;
  return formatBy({ ...b, people: [...b.people, me] });
}

/** The lines whose `by` should change after `me` turned `before` into `after`. */
export function bylineChanges(before: PMNode, after: PMNode, me: Person): { pos: number; by: string | null }[] {
  const start = before.content.findDiffStart(after.content);
  if (start === null) return [];
  const end = before.content.findDiffEnd(after.content);
  let a = end?.a ?? before.content.size, b = end?.b ?? after.content.size;
  // Repeated text can put the end before the start; the change is still there.
  const overlap = start - Math.min(a, b);
  if (overlap > 0) { a += overlap; b += overlap; }

  const olds = linesIn(before, start, a);
  const out: { pos: number; by: string | null }[] = [];
  for (const line of linesIn(after, start, b)) {
    const by = byFor(line, olds, me);
    if (by !== line.by) out.push({ pos: line.pos, by });
  }
  return out;
}
