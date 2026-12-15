import { describe, it, expect } from "vitest";
import { verbForm } from "./verb-form";

describe("verbForm", () => {
  it("names the forms of k-t-b as the reference does", () => {
    expect(verbForm("كَتَبَ", "كتب")).toBe("I");
    expect(verbForm("كَاتَبَ", "كتب")).toBe("III");
    expect(verbForm("اِكْتَتَبَ", "كتب")).toBe("VIII");
    expect(verbForm("اِسْتَكْتَبَ", "كتب")).toBe("X");
  });
  it("tells forms apart by the shadda", () => {
    expect(verbForm("عَلَّمَ", "علم")).toBe("II");
    expect(verbForm("عَلِمَ", "علم")).toBe("I");
    expect(verbForm("تَعَلَّمَ", "علم")).toBe("V");
    expect(verbForm("أَسْلَمَ", "سلم")).toBe("IV");
    expect(verbForm("اِحْمَرَّ", "حمر")).toBe("IX");
  });
  it("handles VI, VII and weak or doubled roots", () => {
    expect(verbForm("تَكَاتَبَ", "كتب")).toBe("VI");
    expect(verbForm("اِنْكَسَرَ", "كسر")).toBe("VII");
    expect(verbForm("اِصْطَبَرَ", "صبر")).toBe("VIII");
    expect(verbForm("قَالَ", "قول")).toBe("I");
    expect(verbForm("مَدَّ", "مدد")).toBe("I");
    expect(verbForm("دَعَا", "دعو")).toBe("I");
  });
  it("returns null when it cannot tell", () => {
    expect(verbForm("كِتَابٌ", "كتب")).toBeNull();
    expect(verbForm("كَتَبَ", "كت")).toBeNull();
  });
});

import { derivedForms } from "./verb-form";
describe("derivedForms", () => {
  it("builds the reference's k-t-b forms", () => {
    expect(derivedForms("كتب", "III")).toEqual({ past: "كَاتَبَ".normalize("NFC"), present: "يُكَاتِبُ".normalize("NFC") });
    expect(derivedForms("كتب", "VIII")).toEqual({ past: "اِكْتَتَبَ".normalize("NFC"), present: "يَكْتَتِبُ".normalize("NFC") });
    expect(derivedForms("كتب", "X")).toEqual({ past: "اِسْتَكْتَبَ".normalize("NFC"), present: "يَسْتَكْتِبُ".normalize("NFC") });
  });
  it("never guesses an irregular root", () => {
    expect(derivedForms("قول", "IV")).toBeNull();
    expect(derivedForms("مدد", "II")).toBeNull();
    expect(derivedForms("صبر", "VIII")).toBeNull();
    expect(derivedForms("كتب", "I")).toBeNull();
  });
});
