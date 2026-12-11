import { describe, it, expect } from "vitest";
import { courseState, rings } from "./progress";

const L = (id: string, levelId: string, globalOrder: number, chapterId = "c") => ({ id, levelId, globalOrder, chapterId, order: 1, titleEn: "", titleAr: "", words: [], minutes: 5, stages: [] }) as never;
const cat = { lessons: [L("a1", "L1", 1, "c0"), L("b1", "L2", 2), L("b2", "L2", 3), L("b3", "L2", 4)] };

describe("courseState", () => {
  it("a new script-literate learner starts at Level 2, lesson 1; Level 1 stays open", () => {
    const s = courseState(cat, new Map(), 2);
    expect(s.next).toBe("b1");
    expect(s.lessons.get("a1")).toBe("available");
    expect(s.lessons.get("b1")).toBe("available");
    expect(s.lessons.get("b2")).toBe("locked");
  });
  it("passing opens the next one only", () => {
    const s = courseState(cat, new Map([["b1", { status: "passed" }]]), 2);
    expect(s.lessons.get("b2")).toBe("available");
    expect(s.lessons.get("b3")).toBe("locked");
    expect(s.next).toBe("b2");
  });
  it("a started but failed lesson does not open the next", () => {
    const s = courseState(cat, new Map([["b1", { status: "started" }]]), 2);
    expect(s.lessons.get("b1")).toBe("started");
    expect(s.lessons.get("b2")).toBe("locked");
  });
  it("a beginner starts at Level 1", () => {
    expect(courseState(cat, new Map(), 1).next).toBe("a1");
    expect(courseState(cat, new Map(), 1).lessons.get("b1")).toBe("locked");
  });
  it("unlock everything opens all without passing them", () => {
    const s = courseState(cat, new Map(), 2, true);
    expect(s.lessons.get("b3")).toBe("available");
    expect(s.next).toBe("b1");
  });
  it("rings count required lessons only", () => {
    const s = courseState(cat, new Map([["b1", { status: "passed" }], ["a1", { status: "passed" }]]), 2);
    expect(rings(cat, s, "b2")).toEqual({ chapter: { done: 1, total: 3, pct: 33 }, level: { done: 1, total: 3, pct: 33 }, total: { done: 1, total: 3, pct: 33 } });
  });
});
