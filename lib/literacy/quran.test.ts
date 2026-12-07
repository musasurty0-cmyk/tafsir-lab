import { describe, expect, it } from "vitest";
import { parseVerseRef, overviewDone, readStructure, readKeyAyat, readConnections, readPassages, ofTheDay, rangeLabel, QuranInputError } from "./quran";
import { demonstratedLevel, activeKinds, cardsForIntent } from "./levels";

describe("Qurʾān overviews", () => {
  it("reads āyah references and refuses ones that do not exist", () => {
    expect(parseVerseRef("2:153")).toEqual({ surah: 2, ayah: 153 });
    expect(parseVerseRef(" 112.4 ")).toEqual({ surah: 112, ayah: 4 });
    expect(parseVerseRef("112:5")).toBeNull();
    expect(parseVerseRef("115:1")).toBeNull();
    expect(parseVerseRef("al-Baqarah")).toBeNull();
  });

  it("counts an overview done with an objective and one theme", () => {
    expect(overviewDone({ objective: "Allah’s mercy" }, 1)).toBe(true);
    expect(overviewDone({ objective: "Allah’s mercy" }, 0)).toBe(false);
    expect(overviewDone({ objective: "  " }, 3)).toBe(false);
    expect(overviewDone(null, 3)).toBe(false);
  });

  it("checks a sūrah's divisions against its length and each other", () => {
    expect(readStructure(1, [{ from: 5, to: 7, label: "The request" }, { from: 1, to: 4, label: "Praise" }]).map((d) => d.from)).toEqual([1, 5]);
    expect(() => readStructure(1, [{ from: 1, to: 8 }])).toThrow(QuranInputError);
    expect(() => readStructure(1, [{ from: 1, to: 4 }, { from: 4, to: 7 }])).toThrow(/overlap/);
    expect(() => readStructure(1, [{ from: 3, to: 2 }])).toThrow(QuranInputError);
  });

  it("keeps key āyāt in order, once each", () => {
    expect(readKeyAyat(2, [{ ayah: 255, note: "Āyat al-Kursī" }, { ayah: 153 }, { ayah: "255" }]).map((k) => k.ayah)).toEqual([153, 255]);
    expect(() => readKeyAyat(112, [{ ayah: 5 }])).toThrow(/from 1 to 4/);
  });

  it("reads connections and story passages", () => {
    expect(readConnections([{ surah: 20, note: "Mūsā again" }])).toEqual([{ surah: 20, note: "Mūsā again" }]);
    expect(() => readConnections([{ surah: 0 }])).toThrow(QuranInputError);
    expect(readPassages([{ surah: 28, from: 3, to: 46, emphasis: "His upbringing" }, { surah: 20, from: 9, to: 98 }]).map((p) => p.surah)).toEqual([20, 28]);
    expect(() => readPassages([{ surah: 20, from: 9, to: 200 }])).toThrow(/between āyāt 1 and 135/);
  });

  it("picks the same item all day", () => {
    const a = ofTheDay([1, 2, 3, 4], "x", Date.parse("2026-12-07T08:00:00Z"));
    expect(ofTheDay([1, 2, 3, 4], "x", Date.parse("2026-12-07T20:00:00Z"))).toBe(a);
    expect(ofTheDay([], "x")).toBeNull();
    expect(rangeLabel(2, 153, 153)).toBe("2:153");
    expect(rangeLabel(2, 153, 157)).toBe("2:153–157");
  });

  it("starts a sūrah at overviewed, and keeps passage cards out of the levels", () => {
    expect(demonstratedLevel("surah", [], { encountered: true })).toBe("overviewed");
    expect(cardsForIntent("surah", "explains")).toEqual(["surah_purpose", "surah_explain"]);
    expect(activeKinds("surah", "explains")).toContain("surah_passage");
  });
});
