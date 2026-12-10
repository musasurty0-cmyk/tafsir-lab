import { describe, expect, it } from "vitest";
import { index, type Curriculum } from "./curriculum";
import { placeDeck, byPlacement } from "./deck-place";

const obj = (id: string, unit: string, code: string, text: string) => ({ id, unit, code, text, points: [], year: 1, minutes: 20, kind: "knowledge" as const });
const C = {
  subjects: [
    { id: "chemistry", name: "Chemistry", qual: "H432", board: "OCR", title: "", version: "", sourceUrl: null, retrieved: "", streams: [], practicals: [],
      units: [{ id: "H432/2.2.2", code: "2.2.2", title: "Bonding and structure", year: 1, stream: "c" }, { id: "H432/3.2.1", code: "3.2.1", title: "Enthalpy changes", year: 1, stream: "c" }],
      objectives: [obj("H432/2.2.2a", "H432/2.2.2", "2.2.2(a)", "ionic bonding as electrostatic attraction"), obj("H432/2.2.2e", "H432/2.2.2", "2.2.2(e)", "dot-and-cross diagrams of covalent bonding"), obj("H432/3.2.1a", "H432/3.2.1", "3.2.1(a)", "enthalpy changes exothermic endothermic")] },
    { id: "biology", name: "Biology", qual: "9BN0", board: "Pearson", title: "", version: "", sourceUrl: null, retrieved: "", streams: [],
      practicals: [{ id: "9BN0/CP1", code: "Core practical 1", title: "Daphnia", unit: "9BN0/T1", kind: "core practical" }],
      units: [{ id: "9BN0/T1", code: "Topic 1", title: "Lifestyle, Health and Risk", year: 1, stream: "b" }, { id: "9BN0/T2", code: "Topic 2", title: "Genes and Health", year: 1, stream: "b" }],
      objectives: [obj("9BN0/1.4", "9BN0/T1", "1.4", "Know the cardiac cycle"), obj("9BN0/1.5", "9BN0/T1", "1.5", "events that lead to atherosclerosis"), obj("9BN0/2.10", "9BN0/T2", "2.10", "mechanism of action of enzymes")] },
  ],
  edges: [], tests: {},
} as unknown as Curriculum;
const ix = index(C);

describe("placing decks in the specification", () => {
  it("uses the spec number in the path", () => {
    const p = placeDeck(ix, "A Level Chemistry::3: Periodic table and energy::3.2 Physical Chemistry::3.2.1 Enthalpy Changes");
    expect(p).toMatchObject({ subject: "chemistry", unit: "H432/3.2.1", objective: null, label: "3.2.1 Enthalpy Changes" });
  });
  it("puts a sub-deck on the point it's about", () => {
    expect(placeDeck(ix, "A Level Chemistry::2: Foundations::2.2.2 Bonding and structure::Covalent bonding").objective).toBe("H432/2.2.2e");
    expect(placeDeck(ix, "A Level Chemistry::2: Foundations::2.2.2 Bonding and structure::Ionic bonding").objective).toBe("H432/2.2.2a");
  });
  it("finds Biology topics and points by their words", () => {
    expect(placeDeck(ix, "Biology::Biology Topic 1::Topic 1 - Lifestyle, Health and Risk::Cardiac cycle")).toMatchObject({ unit: "9BN0/T1", objective: "9BN0/1.4" });
    expect(placeDeck(ix, "Biology::Biology Topic 1::Cardiovascular disease::Atherosclerosis and Thrombosis").objective).toBe("9BN0/1.5");
    expect(placeDeck(ix, "Biology::Biology Topic 2::Proteins::Enzymes").objective).toBe("9BN0/2.10");
  });
  it("puts core practicals in their topic", () => {
    expect(placeDeck(ix, "Biology::Core Practicals::CP1 - Daphnia")).toMatchObject({ unit: "9BN0/T1", practical: "9BN0/CP1" });
  });
  it("falls back to a unit's title", () => {
    expect(placeDeck(ix, "A Level Chemistry::Qs from F322 (2.3.1 Enthalpy Changes)").unit).toBe("H432/3.2.1");
  });
  it("sorts in spec order: biology, then chemistry by number, points in order", () => {
    const names = ["A Level Chemistry::3.2.1 Enthalpy", "Biology::Biology Topic 2::Enzymes", "A Level Chemistry::2.2.2 Bonding and structure::Covalent bonding", "Biology::Biology Topic 1::Cardiac cycle", "A Level Chemistry::2.2.2 Bonding and structure::Ionic bonding"];
    const sorted = names.map((n) => placeDeck(ix, n)).sort(byPlacement).map((p) => p.label);
    expect(sorted).toEqual(["Cardiac cycle", "Enzymes", "Ionic bonding", "Covalent bonding", "3.2.1 Enthalpy"]);
  });
  it("leaves unknown decks unplaced rather than guessing a subject", () => {
    expect(placeDeck(ix, "My cards").unit).toBeNull();
  });
});
