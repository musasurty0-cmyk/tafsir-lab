import { describe, it, expect } from "vitest";
import { answerKey, reassemble, rootKey, searchKey, skeleton, tokenize, transliterate } from "./arabic";

describe("tokenize", () => {
  it("joins back to the exact input", () => {
    for (const s of ["هٰذَا قَلَمٌ.", "كُلُّ حَدِيثٍ قَصِيرٌ، فَتَقْرَؤُهُ", "«مَنْ هٰذَا؟»  هُوَ أَبِي.", "ذَهَبَ الطَّالِبُ إِلَى الْمَسْجِدِ"]) {
      expect(reassemble(tokenize(s))).toBe(s);
    }
  });
  it("separates punctuation from words", () => {
    const p = tokenize("هٰذَا قَلَمٌ.");
    expect(p.map((x) => x.t)).toEqual(["هٰذَا", "قَلَمٌ", "."]);
    expect(p[2].p).toBe(true);
  });
});

describe("keys", () => {
  it("skeleton drops marks but keeps letters", () => {
    expect(skeleton("هٰذَا")).toBe("هذا");
    expect(skeleton("مَدْرَسَةٌ")).toBe("مدرسة");
    expect(skeleton("ٱلْحَمْدُ")).toBe("الحمد");
  });
  it("answerKey ignores tashkil unless asked, and never folds distinct letters", () => {
    expect(answerKey("هٰذَا بَيْتٌ.")).toBe(answerKey("هذا بيت"));
    expect(answerKey("هذا مدرسة")).not.toBe(answerKey("هذا مدرسه"));
    expect(answerKey("حُب")).not.toBe(answerKey("هب"));
    expect(answerKey("أنا")).not.toBe(answerKey("انا"));
    expect(answerKey("كِتَابٌ", true)).not.toBe(answerKey("كِتَابُ", true));
    expect(answerKey("هذا  ـكتاب")).toBe("هذا كتاب");
  });
  it("searchKey is lenient", () => {
    expect(searchKey("مَدْرَسَةٌ")).toBe(searchKey("مدرسه"));
    expect(searchKey("أَكْبَرُ")).toBe(searchKey("اكبر"));
  });
  it("rootKey accepts spaced and hyphenated roots", () => {
    expect(rootKey("ك ت ب")).toBe("كتب");
    expect(rootKey("ك-ت-ب")).toBe("كتب");
  });
});

describe("transliterate", () => {
  const cases: [string, string][] = [
    ["هٰذَا", "hādhā"],
    ["قَلَمٌ", "qalam"],
    ["كِتَابٌ", "kitāb"],
    ["بَيْتٌ", "bayt"],
    ["مَسْجِدٌ", "masjid"],
    ["اِسْمٌ", "ism"],
    ["فِعْلٌ", "fiʿl"],
    ["حَرْفٌ", "ḥarf"],
    ["مَدْرَسَةٌ", "madrasa"],
    ["الشَّمْسُ", "ash-shams"],
    ["الْقَمَرُ", "al-qamar"],
    ["طَالِبٌ", "ṭālib"],
    ["كُرْسِيٌّ", "kursiyy"],
    ["أَنَا", "anā"],
    ["هُوَ", "huwa"],
    ["مُدَرِّسٌ", "mudarris"],
    ["نُورٌ", "nūr"],
    ["كَبِيرٌ", "kabīr"],
    ["ذَهَبَ", "dhahaba"],
  ];
  for (const [ar, en] of cases) it(`${ar} → ${en}`, () => expect(transliterate(ar)).toBe(en));
  it("keeps vowels when not pausal", () => {
    expect(transliterate("ذَهَبَ", false)).toBe("dhahaba");
    expect(transliterate("الْحَمْدُ", false)).toBe("al-ḥamdu");
  });
});
