import { describe, it, expect } from "vitest";
import { grade, gradeQuestion, stableOrder, unanswered } from "./grade";
import type { Question } from "./types";

const qs: Question[] = [
  { id: "q1", type: "choice", prompt: "Which type of word is [قَلَمٌ]?", options: ["[فِعْلٌ] (verb)", "[حَرْفٌ] (particle)", "[اِسْمٌ] (noun)", "none of these"], answer: 2, explain: "It names a thing." },
  { id: "q2", type: "blanks", en: "This is a pen. This is a book.", text: "هٰذَا ___. هٰذَا ___.", blanks: [["قَلَمٌ"], ["كِتَابٌ"]], chips: ["قَلَمٌ", "بَابٌ", "كِتَابٌ"], explain: "" },
  { id: "q3", type: "build", en: "This is a house.", words: ["هٰذَا", "بَيْتٌ"], extra: ["بَابٌ"], explain: "" },
  { id: "q4", type: "match", pairs: [["كِتَابٌ", "book"], ["بَيْتٌ", "house"], ["قَلَمٌ", "pen"], ["بَابٌ", "door"]] },
  { id: "q5", type: "type", en: "That is a school and this is a house.", accept: ["ذٰلِكَ مَدْرَسَةٌ وَهٰذَا بَيْتٌ"], explain: "" },
];

describe("grader", () => {
  it("full marks only for the right answers", () => {
    const r = grade(qs, { q1: 2, q2: ["قَلَمٌ", "كِتَابٌ"], q3: ["هٰذَا", "بَيْتٌ"], q4: [0, 1, 2, 3], q5: "ذلك مدرسة وهذا بيت." });
    expect(r.score).toBe(100);
    expect(r.results.every((x) => x.correct)).toBe(true);
  });
  it("never marks an empty attempt correct", () => {
    const r = grade(qs, {});
    expect(r.score).toBe(0);
    expect(r.results.some((x) => x.correct)).toBe(false);
  });
  it("gives fractional credit for blanks and matching", () => {
    expect(gradeQuestion(qs[1], ["قَلَمٌ", "بَابٌ"]).earned).toBe(0.5);
    expect(gradeQuestion(qs[3], [0, 2, 1, 3]).earned).toBe(0.5);
  });
  it("grades build by logical order", () => {
    expect(gradeQuestion(qs[2], ["بَيْتٌ", "هٰذَا"]).correct).toBe(false);
  });
  it("typed answers ignore tashkil but not distinct letters", () => {
    expect(gradeQuestion(qs[4], "ذلك مدرسه وهذا بيت").correct).toBe(false);
    expect(gradeQuestion(qs[4], "ذَلِكَ مَدْرَسَةٌ وَهَذَا بَيْتٌ").correct).toBe(true);
  });
  it("reports unanswered questions in order", () => {
    expect(unanswered(qs, { q1: 0, q2: ["قَلَمٌ"] })).toEqual(["q2", "q3", "q4", "q5"]);
  });
  it("score stays within 0..100", () => {
    const r = grade([{ ...qs[0], weight: 3 }], { q1: 2 });
    expect(r.score).toBe(100);
  });
  it("stable shuffles are permutations and repeatable", () => {
    const a = stableOrder(4, "att1:q1");
    expect([...a].sort()).toEqual([0, 1, 2, 3]);
    expect(stableOrder(4, "att1:q1")).toEqual(a);
  });
});
