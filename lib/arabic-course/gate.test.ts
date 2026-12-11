import { describe, it, expect } from "vitest";
import { chipProblems, getVisibleChips } from "./gate";
import { CHIPS } from "./chips";

const none = { stagesDone: new Set<string>() };

describe("getVisibleChips", () => {
  it("shows word type from the first lesson, nothing else", () => {
    expect(getVisibleChips(["noun", "sing", "masc", "isharah"], none).map((c) => c.def.id)).toEqual(["noun"]);
  });
  it("unlocks a chip when its rule stage is done", () => {
    const p = { stagesDone: new Set(["r1@1", "r2@1"]) };
    expect(getVisibleChips(["noun", "masc", "isharah"], p).map((c) => c.def.id)).toEqual(["noun", "isharah", "masc"]);
  });
  it("previews what the current lesson teaches without unlocking it", () => {
    const v = getVisibleChips(["noun", "isharah"], none, { teaching: ["r1@1"] });
    expect(v.find((c) => c.def.id === "isharah")?.mode).toBe("preview");
    expect(getVisibleChips(["isharah"], none)).toEqual([]);
  });
  it("advanced shows everything, marked", () => {
    const v = getVisibleChips(["noun", "marfu", "khabar"], none, { advanced: true });
    expect(v.map((c) => c.mode)).toEqual(["known", "advanced", "advanced"]);
  });
  it("drops duplicates, unknown ids and contradictions", () => {
    const p = { stagesDone: new Set(["r2@1"]) };
    expect(getVisibleChips(["noun", "noun", "bogus", "masc", "fem"], p).map((c) => c.def.id)).toEqual(["noun", "masc"]);
    expect(chipProblems(["masc", "fem", "bogus"])).toHaveLength(2);
  });
  it("every chip points at a roadmap rule 0–110 and ids are unique", () => {
    expect(new Set(CHIPS.map((c) => c.id)).size).toBe(CHIPS.length);
    for (const c of CHIPS) expect(c.rule >= 0 && c.rule <= 110).toBe(true);
  });
});
