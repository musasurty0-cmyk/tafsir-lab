import { describe, expect, it } from "vitest";
import { parsePlan, blockFor, DEFAULT_PLAN, PlanError } from "./plan";
import { dayKey, planWeek, weekRange, mondayOf, greeting, adhkarTime, formatMinutes, daysBetween } from "./time";
import { captureStatus } from "./status";

describe("parsePlan", () => {
  it("gives the default plan for nothing", () => {
    expect(parsePlan(null)).toEqual(DEFAULT_PLAN);
  });

  it("migrates a plan saved before versions existed", () => {
    const p = parsePlan({ timezone: "Europe/London", blocks: [{ from: 1, to: 4, project: "Seerah", habits: "Duʿāʾ" }] });
    expect(p.version).toBe(1);
    expect(p.blocks[0]).toEqual({ from: 1, to: 4, project: "Seerah", habits: "Duʿāʾ" });
  });

  it("refuses a plan from a newer version", () => {
    expect(() => parsePlan({ version: 99 })).toThrow(PlanError);
  });

  it("sorts the weeks and refuses overlaps", () => {
    const p = parsePlan({ version: 1, blocks: [{ from: 5, to: 8, project: "B" }, { from: 1, to: 4, project: "A" }] });
    expect(p.blocks.map((b) => b.project)).toEqual(["A", "B"]);
    expect(() => parsePlan({ version: 1, blocks: [{ from: 1, to: 4 }, { from: 4, to: 8 }] })).toThrow(/overlap/);
  });

  it("refuses a block that ends before it starts, a bad zone and a bad date", () => {
    expect(() => parsePlan({ blocks: [{ from: 5, to: 2 }] })).toThrow(/ends before/);
    expect(() => parsePlan({ timezone: "Mars/Olympus" })).toThrow(/not a time zone/);
    expect(() => parsePlan({ startDate: "next tuesday" })).toThrow(/date/);
  });

  it("drops empty goals and accepts numbers typed as text", () => {
    const p = parsePlan({ weeklyMinutes: "330", goals: [{ label: "Hadith memorised", target: "80–100" }, { label: "", target: "" }] });
    expect(p.weeklyMinutes).toBe(330);
    expect(p.goals).toHaveLength(1);
  });

  it("finds the block a week is in", () => {
    const p = parsePlan({ blocks: [{ from: 1, to: 4, project: "Seerah" }, { from: 9, to: 12, project: "Riyāḍ" }] });
    expect(blockFor(p, 3)?.project).toBe("Seerah");
    expect(blockFor(p, 6)).toBeNull();
    expect(blockFor(p, null)).toBeNull();
  });
});

describe("days and weeks in the plan's zone", () => {
  it("keeps a London evening on its own day in summer and winter", () => {
    // 23:30 in London on 1 Jul (BST) is 22:30 UTC: still 1 Jul.
    expect(dayKey(new Date("2026-07-01T22:30:00Z"), "Europe/London")).toBe("2026-07-01");
    // 00:30 on 2 Jul in London is 23:30 UTC on 1 Jul.
    expect(dayKey(new Date("2026-07-01T23:30:00Z"), "Europe/London")).toBe("2026-07-02");
    // In winter London is UTC.
    expect(dayKey(new Date("2026-12-06T23:30:00Z"), "Europe/London")).toBe("2026-12-06");
  });

  it("counts calendar days across the clocks going back", () => {
    // BST ends on 25 Oct 2026: that day is 25 hours long.
    expect(daysBetween("2026-10-24", "2026-10-26")).toBe(2);
    expect(planWeek("2026-10-19", "2026-10-26")).toBe(2);
  });

  it("numbers the plan's weeks from the start date", () => {
    expect(planWeek("2026-12-07", "2026-12-06")).toBeNull();
    expect(planWeek("2026-12-07", "2026-12-07")).toBe(1);
    expect(planWeek("2026-12-07", "2026-12-13")).toBe(1);
    expect(planWeek("2026-12-07", "2026-12-14")).toBe(2);
    expect(planWeek(null, "2026-12-14")).toBeNull();
  });

  it("runs a week from the start date's weekday, or Monday without one", () => {
    expect(weekRange("2026-12-03", "2026-12-12")).toEqual(["2026-12-10", "2026-12-16"]);
    expect(weekRange(null, "2026-12-06")).toEqual(["2026-11-30", "2026-12-06"]);
    expect(mondayOf("2026-12-07")).toBe("2026-12-07");
  });

  it("greets and offers adhkār by the hour in the zone", () => {
    expect(greeting(new Date("2026-12-06T08:00:00Z"), "Europe/London")).toBe("Good morning");
    expect(greeting(new Date("2026-12-06T20:00:00Z"), "Europe/London")).toBe("Good evening");
    expect(adhkarTime(new Date("2026-12-06T06:00:00Z"), "Europe/London")).toBe("morning");
    expect(adhkarTime(new Date("2026-12-06T17:00:00Z"), "Europe/London")).toBe("evening");
  });

  it("writes minutes the way the page shows them", () => {
    expect(formatMinutes(0)).toBe("0m");
    expect(formatMinutes(45)).toBe("45m");
    expect(formatMinutes(135)).toBe("2h 15m");
    expect(formatMinutes(330)).toBe("5h 30m");
    expect(formatMinutes(120)).toBe("2h");
  });
});

describe("captureStatus", () => {
  it("holds a captured hadith, duʿāʾ or āyah as pending until checked", () => {
    expect(captureStatus("hadith", true)).toBe("pending");
    expect(captureStatus("dua", false)).toBe("pending");
    expect(captureStatus("ayah", false)).toBe("pending");
  });
  it("attributes anything else to its resource, or to the reader", () => {
    expect(captureStatus("person", true)).toBe("notes");
    expect(captureStatus("concept", false)).toBe("personal");
  });
});
