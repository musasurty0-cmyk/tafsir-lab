import { describe, it, expect } from "vitest";
import { addDays, coverage, lastDays, localDate, streak, type UnitTable } from "./stats";

describe("coverage", () => {
  const units: UnitTable = { "|a": [100, "P"], "b|b": [1, "N"] };
  it("frequency vs distinct on a known fixture", () => {
    const c = coverage(units, ["|a"]);
    expect(c.weighted).toBe(99);
    expect(c.distinct.pct).toBe(50);
    expect(c.byKind.P).toEqual({ known: 1, total: 1, pct: 100 });
    expect(c.byKind.N.pct).toBe(0);
  });
  it("duplicate keys and words not in the corpus do not inflate", () => {
    const c = coverage(units, ["|a", "|a", "zzz|z"]);
    expect(c.distinct.known).toBe(1);
    expect(c.weighted).toBe(99);
  });
  it("zero known is 0, missing data is unavailable", () => {
    expect(coverage(units, []).available).toBe(true);
    expect(coverage(units, []).weighted).toBe(0);
    expect(coverage(null, ["|a"]).available).toBe(false);
  });
  it("never exceeds 100", () => {
    expect(coverage(units, ["|a", "b|b"]).weighted).toBe(100);
  });
});

describe("dates and streaks", () => {
  it("local date follows the zone, across midnight and BST", () => {
    const t = new Date("2027-03-28T23:30:00Z"); // BST started that morning
    expect(localDate(t, "Europe/London")).toBe("2027-03-29");
    expect(localDate(t, "UTC")).toBe("2027-03-28");
    expect(localDate(t, "America/New_York")).toBe("2027-03-28");
  });
  it("addDays crosses months and DST without drift", () => {
    expect(addDays("2027-03-27", 2)).toBe("2027-03-29");
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
  });
  it("today not yet studied keeps yesterday's streak", () => {
    expect(streak(["2027-01-01", "2027-01-02"], "2027-01-03")).toMatchObject({ current: 2, today: false });
  });
  it("a missed whole day resets current but keeps best", () => {
    expect(streak(["2027-01-01", "2027-01-02", "2027-01-03"], "2027-01-05")).toMatchObject({ current: 0, best: 3 });
  });
  it("first ever day", () => {
    expect(streak(["2027-01-05"], "2027-01-05")).toEqual({ current: 1, best: 1, today: true, firstDay: true });
  });
  it("duplicates count once", () => {
    expect(streak(["2027-01-05", "2027-01-05"], "2027-01-05").current).toBe(1);
  });
  it("lastDays is oldest first and ends today", () => {
    expect(lastDays("2027-01-03", 3)).toEqual(["2027-01-01", "2027-01-02", "2027-01-03"]);
  });
});
