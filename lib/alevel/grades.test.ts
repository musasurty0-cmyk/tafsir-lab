import { describe, expect, it } from "vitest";
import { estimate, fullSets, gradeFor, gradePapers, type Boundaries, type OfficialAttempt } from "./grades";

/* The real June 2024 9MA0 boundaries (Pearson, notional component and subject). */
const B: Boundaries = {
  "9MA0": {
    "2024-06": {
      overall: { max: 300, "A*": 251, A: 205, B: 167, C: 130, D: 93, E: 56 },
      papers: {
        "1": { max: 100, "A*": 81, A: 66, B: 53, C: 40, D: 28, E: 16 },
        "2": { max: 100, "A*": 81, A: 65, B: 53, C: 42, D: 31, E: 20 },
        "3": { max: 100, "A*": 89, A: 74, B: 60, C: 46, D: 33, E: 20 },
      },
    },
  },
};
const NOW = new Date("2026-12-10T12:00:00Z");
const att = (paper: string, marks: number, daysAgo = 5, more: Partial<OfficialAttempt> = {}): OfficialAttempt => ({
  id: `${paper}-${marks}-${daysAgo}`, subject: "maths", series: "2024-06", paper, marks, maxMarks: 100,
  at: new Date(NOW.getTime() - daysAgo * 86_400_000), unseen: true, assisted: false, ...more,
});

describe("grades from real boundaries", () => {
  it("a mark on the boundary gets that grade", () => {
    expect(gradeFor(B["9MA0"]["2024-06"].papers!["1"], 81).grade).toBe("A*");
    expect(gradeFor(B["9MA0"]["2024-06"].papers!["1"], 80)).toEqual({ grade: "A", next: "A*", toNext: 1 });
    expect(gradeFor(B["9MA0"]["2024-06"].papers!["1"], 10).grade).toBe("U");
  });
  it("a paper is graded against its own series and paper", () => {
    const r = gradePapers([att("3", 85)], B);
    expect(r[0].grade).toBe("A");
    expect(r[0].aStarGap).toBe(4);
  });
  it("no grade where the series isn't published, or the total doesn't match", () => {
    expect(gradePapers([att("1", 70, 5, { series: "2018-06" })], B)).toEqual([]);
    expect(gradePapers([att("1", 70, 5, { maxMarks: 80 })], B)).toEqual([]);
  });
  it("all three papers of a series give the real overall grade", () => {
    const r = gradePapers([att("1", 85), att("2", 84), att("3", 82)], B);
    const full = fullSets(r, B);
    expect(full[0].total).toBe(251);
    expect(full[0].grade).toBe("A*");
    expect(fullSets(gradePapers([att("1", 85), att("2", 84)], B), B)).toEqual([]);
  });
});

describe("the estimate is cautious", () => {
  it("says there's nothing without papers", () => expect(estimate([], NOW).status).toBe("none"));
  it("needs two independent unseen papers", () => {
    expect(estimate(gradePapers([att("1", 85)], B), NOW).status).toBe("thin");
    expect(estimate(gradePapers([att("1", 85), att("2", 84, 3, { unseen: false })], B), NOW).status).toBe("thin");
    expect(estimate(gradePapers([att("1", 85), att("2", 84, 3, { assisted: true })], B), NOW).status).toBe("thin");
  });
  it("averages recent independent papers into a provisional grade", () => {
    const e = estimate(gradePapers([att("1", 85), att("2", 70)], B), NOW);
    expect(e.status).toBe("provisional");
    expect(["A*", "A"]).toContain(e.grade);
    expect(e.weakest?.paper).toBe("2");
  });
  it("ignores papers older than four months", () => {
    expect(estimate(gradePapers([att("1", 85, 200), att("2", 84, 190)], B), NOW).status).toBe("thin");
  });
});
