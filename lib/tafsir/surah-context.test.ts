import { describe, expect, it } from "vitest";
import { contextFrom, explainsAnother } from "@/lib/tafsir/surah-context";
import { findSurahInText, surahNumberOf } from "@/lib/tafsir/surah-names";

const v = (n: number, ar: string, en = "x") => ({ verse_number: n, text_imlaei_simple: ar, translations: [{ text: en }] });
const naba = contextFrom(78, [
  v(6, "ألم نجعل الأرض مهادا", "Have We not made the earth a resting place?<sup foot_note=1>1</sup>"),
  v(18, "يوم ينفخ في الصور فتأتون أفواجا", "The Day the Horn is blown"),
]);

describe("explainsAnother", () => {
  it("sets aside a passage on another sūrah's verses", () => {
    expect(explainsAnother(naba, "﴿كُلُوا وَتَمَتَّعُوا قَلِيلًا إِنَّكُم مُّجْرِمُونَ﴾ أي في الدنيا")).toBe(true);
  });
  it("keeps one on this sūrah, however it is spelt or marked", () => {
    expect(explainsAnother(naba, "وقوله: ﴿يَوْمَ يُنفَخُ فِى ٱلصُّورِ﴾ كقوله ﴿كأنهم جراد منتشر﴾")).toBe(false);
  });
  it("keeps one that quotes no verse", () => {
    expect(explainsAnother(naba, "روي في فضل هذه السورة حديث، رواه الترمذي")).toBe(false);
  });
});

it("numbers each verse in English, without its footnotes", () => {
  expect(naba.verses).toBe("78:6 Have We not made the earth a resting place?\n78:18 The Day the Horn is blown");
});
it("leaves out a sūrah too long to fit", () => {
  expect(contextFrom(2, [v(1, "الم", "a".repeat(6000))]).verses).toBeNull();
});
it("does not take a prophet's name for his sūrah", async () => {
  expect(await findSurahInText("Who was Ibrahim?")).toBeNull();
  expect(await findSurahInText("What is surah Ibrahim about?")).toBe(14);
  expect(await findSurahInText("What are the main themes in An-Naba?")).toBe(78);
  expect(await surahNumberOf("An-Naba")).toBe(78);
});
