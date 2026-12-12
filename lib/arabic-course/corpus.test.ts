import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { displaySegments, segChips, unitOf, wordChips, type CorpusSeg } from "./corpus";
import { CHIP } from "./chips";

const seg = (s: number) => JSON.parse(readFileSync(`public/data/qseg/${s}.json`, "utf8")).a as Record<string, CorpusSeg[][]>;

describe("corpus segments", () => {
  it("al-ḥamdu (1:2:1): a definite noun, marfūʿ, unit حمد|حَمْد", () => {
    const w = seg(1)["2"][0];
    expect(unitOf(w)).toBe("حمد|حَمْد");
    expect(wordChips(w)).toEqual(expect.arrayContaining(["noun", "marfu", "marifa", "masc"]));
  });
  it("wa-thulātha (4:3) splits into wa + thulātha, the wa a conjunction", () => {
    const words = seg(4)["3"];
    const w = words[13];
    expect(w).toBeTruthy();
    const d = displaySegments(w!, "three");
    expect(d[0].chips).toEqual(expect.arrayContaining(["particle", "atf"]));
    expect(d[1].gloss).toBe("three");
  });
  it("the plural verb ending is a pronoun (ḍamīr), not a free noun", () => {
    const w = seg(4)["1"][2]; // ٱتَّقُوا۟
    const d = displaySegments(w, "fear");
    expect(d[0].chips).toEqual(expect.arrayContaining(["verb", "command", "mazid"]));
    expect(d[1].chips).toEqual(expect.arrayContaining(["noun", "damir", "attached", "pl", "masc"]));
  });
  it("tags never produce unknown chips", () => {
    const ids = new Set<string>();
    for (const words of Object.values(seg(2))) for (const w of words) for (const s of w) for (const c of segChips(s)) ids.add(c);
    for (const c of ids) expect(CHIP.has(c), c).toBe(true);
  });
});
