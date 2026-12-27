import { describe, expect, it } from "vitest";
import { Schema, type Node as PMNode } from "@tiptap/pm/model";
import { bylineChanges, formatBy, parseBy, personInitials, sameWriters, writersLabel, type Person } from "./authorship";

const schema = new Schema({
  nodes: {
    doc: { content: "block+" },
    paragraph: { group: "block", content: "text*", attrs: { by: { default: null } } },
    text: {},
  },
});
const musa: Person = { id: "u1", name: "Musa Surty" }, ali: Person = { id: "u2", name: "Ali Khan" };
const M = "u1~Musa Surty", A = "u2~Ali Khan";
const doc = (...lines: [string, (string | null)?][]) =>
  schema.node("doc", null, lines.map(([t, by]) => schema.node("paragraph", { by: by ?? null }, t ? [schema.text(t)] : [])));
/** The names on each line after `who` makes the change. */
function after(before: PMNode, now: PMNode, who: Person): (string | null)[] {
  const by = new Map(bylineChanges(before, now, who).map((c) => [c.pos, c.by]));
  const out: (string | null)[] = [];
  now.forEach((n, pos) => out.push(by.has(pos) ? by.get(pos)! : n.attrs.by));
  return out;
}

describe("who wrote a line", () => {
  it("a line you start is yours", () => {
    expect(after(doc([""]), doc(["B"]), musa)).toEqual([M]);
    expect(after(doc(["Notes"], [""]), doc(["Notes"], ["Bismillah"]), musa)).toEqual([null, M]);
  });
  it("an empty line someone else made becomes the writer's", () => {
    expect(after(doc(["", A]), doc(["x", A]), musa)).toEqual([M]);
  });
  it("going on with your own line changes nothing", () => {
    expect(bylineChanges(doc(["Bis", M]), doc(["Bism", M]), musa)).toEqual([]);
  });
  it("adding to someone's line adds you after them, once", () => {
    expect(after(doc(["The people", M]), doc(["The people of", M]), ali)).toEqual([`${M}|${A}`]);
    expect(after(doc(["The people", `${M}|${A}`]), doc(["The people!", `${M}|${A}`]), ali)).toEqual([`${M}|${A}`]);
  });
  it("adding to a line from before names existed does not claim it", () => {
    expect(after(doc(["Old words"]), doc(["Old words more"]), ali)).toEqual([`?|${A}`]);
  });
  it("deleting words names nobody", () => {
    expect(after(doc(["The people", M]), doc(["The peo", M]), ali)).toEqual([M]);
    expect(after(doc(["Old words"]), doc(["Old"]), ali)).toEqual([null]);
  });
  it("splitting a line keeps its writer on both halves", () => {
    expect(after(doc(["The people of", M]), doc(["The people", M], [" of", null]), ali)).toEqual([M, M]);
  });
  it("joining two lines keeps both writers", () => {
    expect(after(doc(["The people", M], [" of", A]), doc(["The people of", M]), musa)).toEqual([`${M}|${A}`]);
  });
  it("moving a line keeps its writer", () => {
    expect(after(doc(["one", M], ["two", A]), doc(["two", A], ["one", M]), ali)).toEqual([A, M]);
  });
  it("a new line under someone's is only yours", () => {
    expect(after(doc(["one", A], ["", M]), doc(["one", A], ["mine", M]), musa)).toEqual([A, M]);
  });
  it("only the changed lines are touched", () => {
    expect(after(doc(["one", A], ["two"], ["three", M]), doc(["one", A], ["two"], ["three", M], ["four"]), ali)).toEqual([A, null, M, A]);
  });
  it("pasting several lines names each of them", () => {
    expect(after(doc(["", null]), doc(["one"], ["two"]), musa)).toEqual([M, M]);
  });
});

describe("reading and writing bylines", () => {
  it("round-trips, and a name cannot break the format", () => {
    expect(parseBy(`?|${M}|${A}`)).toEqual({ unknownStart: true, people: [musa, ali] });
    expect(formatBy({ unknownStart: false, people: [{ id: "u", name: "a|b~c" }] })).toBe("u~a b c");
    expect(parseBy(null)).toEqual({ unknownStart: false, people: [] });
  });
  it("lines by the same people are one stretch, whoever wrote first", () => {
    expect(sameWriters(M, M)).toBe(true);
    expect(sameWriters(`${M}|${A}`, `${A}|${M}`)).toBe(true);
    expect(sameWriters(M, A)).toBe(false);
    expect(sameWriters(M, `?|${M}`)).toBe(false);
    expect(sameWriters(null, M)).toBe(false);
  });
  it("gives the full names", () => {
    expect(writersLabel(`${M}|${A}`)).toBe("Musa Surty, Ali Khan");
    expect(writersLabel(`?|${A}`)).toBe("Added to by Ali Khan");
  });
  it("initials are the first and last names", () => {
    expect(["Musa Surty", "Omid bin Ahmed", " ali ", ""].map(personInitials)).toEqual(["MS", "OA", "A", "?"]);
  });
});
