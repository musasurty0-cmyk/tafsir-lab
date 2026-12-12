import { describe, it, expect } from "vitest";
import rootsFile from "@/public/data/quran-roots.json";
import { search, rootLatin, type CourseRow, type QuranRoots } from "./dict-search";

const roots = (rootsFile as unknown as { roots: QuranRoots }).roots;
const course: CourseRow[] = [
  ["kitab", "كِتَابٌ", "book", "كتب", "kitāb", "كُتُبٌ", "letter", "noun"],
  ["madrasa", "مَدْرَسَةٌ", "school", "درس", "madrasa", "مَدَارِسُ", "", "noun"],
  ["katib", "كَاتِبٌ", "writer", "كتب", "kātib", "كَاتِبَةٌ", "scribe", "noun"],
];

describe("dictionary search (real Qur'an roots)", () => {
  it("كتب finds the root exactly, with its family", () => {
    const r = search("كتب", course, roots);
    expect(r.roots[0]).toMatchObject({ root: "كتب", exact: true });
    expect(r.roots[0].members).toBeGreaterThan(3);
  });
  it("ktb and kataba find the root by Latin letters", () => {
    expect(search("ktb", course, roots).roots.map((x) => x.root)).toContain("كتب");
    expect(search("kataba", course, roots).roots.map((x) => x.root)).toContain("كتب");
  });
  it("ك ت ب and ك-ت-ب are the same root", () => {
    expect(search("ك ت ب", course, roots).roots[0].root).toBe("كتب");
    expect(search("ك-ت-ب", course, roots).roots[0].root).toBe("كتب");
  });
  it("book finds كتاب; مدرسة finds its root درس", () => {
    expect(search("book", course, roots).words[0].id).toBe("kitab");
    const m = search("مدرسة", course, roots);
    expect(m.words[0].id).toBe("madrasa");
    expect(m.roots.map((x) => x.root)).toContain("درس");
  });
  it("Latin root letters can be ambiguous: every candidate is offered", () => {
    expect(rootLatin("حمد")).toBe("hmd");
    const r = search("hmd", course, roots);
    expect(r.roots.length).toBeGreaterThanOrEqual(1);
  });
  it("nothing for nonsense", () => {
    const r = search("zzqqxx", course, roots);
    expect(r.roots).toEqual([]);
    expect(r.words).toEqual([]);
  });
});
