import { describe, it, expect } from "vitest";
import { isDue, learningScore, newCard, review, statusOf } from "./fsrs";

const T0 = new Date("2027-01-01T09:00:00Z");
const day = (n: number) => new Date(T0.getTime() + n * 86400000);
const date = (d: Date) => d.toISOString().slice(0, 10);

describe("FSRS adapter", () => {
  it("a new card is due now and status new", () => {
    const c = newCard(T0);
    expect(isDue(c, T0)).toBe(true);
    expect(statusOf(c)).toBe("new");
    expect(learningScore(c)).toBe(0);
  });

  it("Good pushes the due date later than Hard, Hard later than Again", () => {
    const c = newCard(T0);
    const a = review(c, 1, T0, date(T0)), h = review(c, 2, T0, date(T0)), g = review(c, 3, T0, date(T0));
    expect(a.due.getTime()).toBeLessThanOrEqual(h.due.getTime());
    expect(h.due.getTime()).toBeLessThanOrEqual(g.due.getTime());
    expect(statusOf(a)).toBe("needs_practice");
    expect(statusOf(h)).toBe("learning");
    expect(statusOf(g)).toBe("mastered");
  });

  it("is deterministic (no fuzz)", () => {
    const c = newCard(T0);
    expect(review(c, 3, T0, "2027-01-01").due.getTime()).toBe(review(c, 3, T0, "2027-01-01").due.getTime());
  });

  it("status is the latest grade, as in the reference app", () => {
    let c = review(newCard(T0), 3, T0, date(T0));
    expect(statusOf(c)).toBe("mastered");
    expect(learningScore(c)).toBe(100);
    c = review(c, 2, day(1), date(day(1)));
    expect(statusOf(c)).toBe("learning");
    c = review(c, 1, day(2), date(day(2)));
    expect(statusOf(c)).toBe("needs_practice");
    expect(statusOf(review(c, 3, day(3), date(day(3))))).toBe("mastered");
  });

  it("two Goods on the same day count one good date", () => {
    let c = newCard(T0);
    c = review(c, 3, T0, "2027-01-01");
    c = review(c, 3, new Date(T0.getTime() + 600000), "2027-01-01");
    expect(c.goodDates).toEqual(["2027-01-01"]);
  });

  it("learning score is between 0 and 100 for a Hard answer", () => {
    const c = review(newCard(T0), 2, T0, "2027-01-01");
    const s = learningScore(c);
    expect(s).toBeGreaterThan(0);
    expect(s).toBeLessThanOrEqual(95);
  });});
