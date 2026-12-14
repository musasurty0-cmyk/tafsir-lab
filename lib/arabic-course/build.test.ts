import { describe, it, expect } from "vitest";
import { buildCourse, splitLetters, type CourseSource } from "./build";
import { reassemble } from "./arabic";
import type { AuthoredLexeme, Question } from "./types";

const lex: AuthoredLexeme[] = [
  { id: "hadha", lemma: "هٰذَا", gloss: "this", pos: "noun", chips: ["isharah", "sing", "masc"], root: null },
  { id: "qalam", lemma: "قَلَمٌ", gloss: "pen", pos: "noun", chips: ["sing", "masc"], root: "قلم", forms: [{ ar: "أَقْلَامٌ", kind: "pl" }] },
  { id: "kitab", lemma: "كِتَابٌ", gloss: "book", pos: "noun", chips: ["sing", "masc"], root: "كتب", forms: [{ ar: "كُتُبٌ", kind: "pl" }] },
  { id: "bayt", lemma: "بَيْتٌ", gloss: "house", pos: "noun", chips: ["sing", "masc"], root: "بيت" },
  { id: "madrasa", lemma: "مَدْرَسَةٌ", gloss: "school", pos: "noun", chips: ["sing", "fem"], root: "درس" },
  { id: "wa", lemma: "وَ", gloss: "and", pos: "particle", root: null },
  { id: "bi", lemma: "بِ", gloss: "with, by", pos: "particle", root: null },
  { id: "li", lemma: "لِ", gloss: "for", pos: "particle", root: null },
  { id: "huwa", lemma: "هُوَ", gloss: "he, it", pos: "noun", chips: ["damir"], root: null },
  { id: "dhahaba", lemma: "ذَهَبَ", gloss: "he went", pos: "verb", chips: ["past"], root: "ذهب", forms: [{ ar: "يَذْهَبُ", kind: "present" }, { ar: "اِذْهَبْ", kind: "imperative" }] },
  { id: "suf_hu", lemma: "ـهُ", gloss: "his, him", pos: "noun", chips: ["damir", "attached"], root: null },
];
const quiz: Question[] = [{ id: "q1", type: "choice", prompt: "x", options: ["a", "b"], answer: 0, explain: "" }];

const src = (lines: { ar: string; en: string }[], words = ["hadha", "qalam"]): CourseSource => ({
  version: 1,
  levels: [{ id: "L2", order: 2, titleEn: "Student", titleAr: "", cefr: "A1", description: "" }],
  chapters: [{ id: "l2.c01", levelId: "L2", titleEn: "Ch", titleAr: "", icon: "hand", lessons: [
    { id: "l2.c01.01", titleEn: "L1", titleAr: "", objective: "", minutes: 5, words, concepts: [], reading: { lines }, quiz, stages: ["r1@1"] },
  ] }],
  rules: [{ n: 1, titleEn: "Pointing", titleAr: "", short: "", explain: [], examples: [{ ar: "هٰذَا قَلَمٌ", en: "" }], terms: [], chips: [{ id: "isharah" }], stages: ["this"], exercises: [quiz[0], { ...quiz[0], id: "q2" }, { ...quiz[0], id: "q3" }, { ...quiz[0], id: "q4" }] }],
  lexicon: lex, books: [], sources: [],
});

describe("buildCourse", () => {
  it("annotates every word from the lexicon and keeps the text exact", () => {
    const out = buildCourse(src([{ ar: "هٰذَا{mubtada} قَلَمٌ{khabar}.", en: "This is a pen." }]), null);
    expect(out.report.errors).toEqual([]);
    const s = out.lessons[0].reading.sentences[0];
    expect(s.ar).toBe("هٰذَا قَلَمٌ.");
    expect(reassemble(s.tokens)).toBe("هٰذَا قَلَمٌ.");
    expect(s.tokens[0]).toMatchObject({ lex: "hadha", gloss: "this", chips: ["noun", "isharah", "sing", "masc", "mubtada"] });
    expect(s.tokens[2].p).toBe(true);
    const rule = out.rules[0];
    expect(rule.stages[0].lessonId).toBe("l2.c01.01");
  });

  it("splits wa-, bi-, the article and pronoun suffixes only onto known words", () => {
    const out = buildCourse(src([{ ar: "وَهٰذَا قَلَمٌ بِالْقَلَمِ كِتَابُهُ كُتُبٌ مَدْرَسَتُهُ", en: "" }]), null);
    expect(out.report.errors).toEqual([]);
    const t = out.lessons[0].reading.sentences[0].tokens.filter((x) => !x.p);
    expect(t[0].seg?.map((g) => [g.t, g.lex])).toEqual([["وَ", "wa"], ["هٰذَا", "hadha"]]);
    expect(t[2].seg?.map((g) => g.lex)).toEqual(["bi", "qalam"]);
    expect(t[2].chips).toContain("marifa");
    expect(t[3].seg?.map((g) => [g.t, g.lex])).toEqual([["كِتَابُ", "kitab"], ["هُ", "suf_hu"]]);
    expect(t[4]).toMatchObject({ lex: "kitab", gloss: "book (plural)" });
    expect(t[4].chips).toContain("pl");
    expect(t[4].chips).not.toContain("sing");
    expect(t[5].seg?.map((g) => g.lex)).toEqual(["madrasa", "suf_hu"]);
  });

  it("tags a noun after a particle of jarr as majrūr, but not across punctuation, a pronoun suffix or a fixed noun", () => {
    const jarrLex = lex.map((l) => (l.id === "bi" ? { ...l, chips: ["jarr"] } : l));
    jarrLex.push({ id: "fi", lemma: "فِي", gloss: "in", pos: "particle", chips: ["jarr"], root: null, forms: [{ ar: "فِيهِ", kind: "variant" }] });
    const out = buildCourse({ ...src([{ ar: "فِي الْبَيْتِ بِالْقَلَمِ فِي «قَلَمٌ» فِي هٰذَا فِيهِ كِتَابٌ فِي الْبَيْتِ{marfu}", en: "" }]), lexicon: jarrLex }, null);
    expect(out.report.errors).toEqual([]);
    const t = out.lessons[0].reading.sentences[0].tokens.filter((x) => !x.p);
    const majrur = (i: number) => !!t[i].chips?.includes("majrur");
    expect(majrur(1)).toBe(true);   // فِي الْبَيْتِ
    expect(majrur(2)).toBe(true);   // بِالْقَلَمِ (prefix)
    expect(t[2].seg?.find((g) => g.lex === "qalam")?.chips).toContain("ism_majrur");
    expect(majrur(4)).toBe(false);  // فِي «قَلَمٌ»: a quoted word
    expect(majrur(6)).toBe(false);  // فِي هٰذَا: a fixed noun
    expect(majrur(8)).toBe(false);  // فِيهِ كِتَابٌ: the particle already has its noun
    expect(t[10].chips).toContain("marfu"); // an authored state is never overridden
    expect(majrur(10)).toBe(false);
  });

  it("reads -ين as a sound plural or a dual from the written vowel", () => {
    const lx = [...lex, { id: "muslim", lemma: "مُسْلِمٌ", gloss: "a Muslim", pos: "noun" as const, chips: ["sing", "masc"], root: "سلم" }];
    const out = buildCourse({ ...src([{ ar: "هٰذَا قَلَمٌ الْمُسْلِمِينَ وَالْمُسْلِمَيْنِ", en: "" }]), lexicon: lx }, null);
    expect(out.report.errors).toEqual([]);
    const t = out.lessons[0].reading.sentences[0].tokens.filter((x) => !x.p && x.lex === "muslim");
    expect(t[0].chips).toContain("pl");
    expect(t[1].chips).toContain("dual");
  });

  it("splits a pronoun off bi and li, and only off them", () => {
    const out = buildCourse(src([{ ar: "هٰذَا قَلَمٌ بِهِ وَهُوَ", en: "" }]), null);
    expect(out.report.errors).toEqual([]);
    const t = out.lessons[0].reading.sentences[0].tokens.filter((x) => !x.p);
    expect(t[2].seg?.map((g) => g.lex)).toEqual(["bi", "suf_hu"]);
    expect(t[3].seg?.map((g) => g.lex)).toEqual(["wa", "huwa"]);
  });

  it("matches a number without its ة, a regular feminine, and drops a chip on request", () => {
    const lx = [...lex,
      { id: "thalatha", lemma: "ثَلَاثَةٌ", gloss: "three", pos: "noun" as const, chips: ["sing"], root: "ثلث" },
      { id: "wahid", lemma: "وَاحِدٌ", gloss: "one", pos: "noun" as const, chips: ["sing"], root: "وحد" },
      { id: "man", lemma: "مَنْ", gloss: "who", pos: "noun" as const, chips: ["istifham"], root: null }];
    const out = buildCourse({ ...src([{ ar: "هٰذَا قَلَمٌ ثَلَاثُ وَاحِدَةٌ مَنْ{-istifham,mawsul}", en: "" }]), lexicon: lx }, null);
    expect(out.report.errors).toEqual([]);
    const t = out.lessons[0].reading.sentences[0].tokens.filter((x) => !x.p);
    expect(t[2].lex).toBe("thalatha");
    expect(t[3].lex).toBe("wahid");
    expect(t[4].chips).toContain("mawsul");
    expect(t[4].chips).not.toContain("istifham");
  });

  it("reads لَـ with a fatḥa as the lām of emphasis, but لَكُمْ stays لِ", () => {
    const lx = [...lex, { id: "la_t", lemma: "لَـ", gloss: "truly", pos: "particle" as const, chips: ["tawkid_p"], root: null },
      { id: "suf_kum", lemma: "ـكُمْ", gloss: "you", pos: "noun" as const, chips: ["damir", "attached"], root: null }];
    const out = buildCourse({ ...src([{ ar: "هٰذَا قَلَمٌ لَقَلَمٌ لِقَلَمٍ لَكُمْ", en: "" }]), lexicon: lx }, null);
    expect(out.report.errors).toEqual([]);
    const t = out.lessons[0].reading.sentences[0].tokens.filter((x) => !x.p);
    expect(t[2].seg?.map((g) => g.lex)).toEqual(["la_t", "qalam"]);
    expect(t[2].chips).not.toContain("majrur");
    expect(t[3].seg?.map((g) => g.lex)).toEqual(["li", "qalam"]);
    expect(t[4].seg?.map((g) => g.lex)).toEqual(["li", "suf_kum"]);
  });

  it("tells a doer ending (after a sukūn) from an object pronoun (after a vowel)", () => {
    const lx = [...lex, { id: "suf_na", lemma: "ـنَا", gloss: "us", pos: "noun" as const, chips: ["damir", "attached"], root: null }];
    const out = buildCourse({ ...src([{ ar: "هٰذَا قَلَمٌ ذَهَبْنَا ذَهَبَنَا", en: "" }]), lexicon: lx }, null);
    expect(out.report.errors).toEqual([]);
    const t = out.lessons[0].reading.sentences[0].tokens.filter((x) => !x.p);
    expect(t[2].seg).toBeUndefined();
    expect(t[3].seg?.map((g) => g.lex)).toEqual(["dhahaba", "suf_na"]);
  });

  it("fails on unknown words and on new words that never appear", () => {
    const out = buildCourse(src([{ ar: "هٰذَا زَيْدٌ", en: "" }]), null);
    expect(out.report.errors.some((e) => e.includes("no lexeme matches"))).toBe(true);
    expect(out.report.errors.some((e) => e.includes("new word qalam appears in no reading"))).toBe(true);
  });

  it("rejects contradictory chips and bad questions", () => {
    const s = src([{ ar: "هٰذَا{fem} قَلَمٌ", en: "" }]);
    s.chapters[0].lessons[0].quiz = [{ id: "q", type: "choice", prompt: "", options: ["a"], answer: 3, explain: "" }];
    const out = buildCourse(s, null);
    expect(out.report.errors.some((e) => e.includes("contradictory"))).toBe(true);
    expect(out.report.errors.some((e) => e.includes("answer out of range"))).toBe(true);
  });

  it("maps a lexeme to a Qur'an unit only when the match is unique", () => {
    const out = buildCourse(src([{ ar: "هٰذَا قَلَمٌ", en: "" }]), { "قلم|قَلَم": [4, "N"], "|هٰذا": [200, "N"] });
    expect(out.lexicon.find((l) => l.id === "qalam")?.quran).toBe("قلم|قَلَم");
    expect(out.lexicon.find((l) => l.id === "hadha")?.quran).toBe("|هٰذا");
    expect(out.lexicon.find((l) => l.id === "bayt")?.quran).toBeUndefined();
  });

  it("recognises regular dual and sound plural endings on known nouns", () => {
    const out = buildCourse(src([{ ar: "هٰذَا قَلَمٌ كِتَابَانِ مَدْرَسَتَانِ الْمَدْرَسَاتُ", en: "" }]), null);
    expect(out.report.errors).toEqual([]);
    const t = out.lessons[0].reading.sentences[0].tokens.filter((x) => !x.p);
    expect(t[2]).toMatchObject({ lex: "kitab", gloss: "book (two)" });
    expect(t[2].chips).toContain("dual");
    expect(t[3]).toMatchObject({ lex: "madrasa" });
    expect(t[4].chips).toEqual(expect.arrayContaining(["pl", "fem", "marifa"]));
  });

  it("recognises regular verb conjugations of known verbs", () => {
    const out = buildCourse(src([{ ar: "هٰذَا قَلَمٌ ذَهَبَتْ ذَهَبُوا يَذْهَبُونَ تَذْهَبُ سَيَذْهَبُ", en: "" }]), null);
    expect(out.report.errors).toEqual([]);
    const t = out.lessons[0].reading.sentences[0].tokens.filter((x) => !x.p);
    expect(t.slice(2).map((x) => x.lex)).toEqual(["dhahaba", "dhahaba", "dhahaba", "dhahaba", "dhahaba"]);
    expect(t[2].chips).toContain("past");
    expect(t[4].chips).toContain("present");
    expect(t[6].chips).toEqual(expect.arrayContaining(["present", "future"]));
  });

  it("splitLetters keeps marks with their letters", () => {
    expect(splitLetters("وَهٰذَا", [1], 0)).toEqual({ pre: ["وَ"], stem: "هٰذَا", suf: "" });
    expect(splitLetters("كِتَابُهُ", [], 1)).toEqual({ pre: [], stem: "كِتَابُ", suf: "هُ" });
  });
});
