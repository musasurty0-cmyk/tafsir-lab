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
    expect(statusOf(g)).toBe("learning");
  });

  it("is deterministic (no fuzz)", () => {
    const c = newCard(T0);
    expect(review(c, 3, T0, "2027-01-01").due.getTime()).toBe(review(c, 3, T0, "2027-01-01").due.getTime());
  });

  it("reaches mastered only after successes on two separate days and stability ≥ 21", () => {
    let c = newCard(T0);
    let now = T0;
    let guard = 0;
    while (statusOf(c) !== "mastered" && guard++ < 30) {
      now = c.due.getTime() > now.getTime() ? c.due : now;
      c = review(c, 3, now, date(now));
    }
    expect(statusOf(c)).toBe("mastered");
    expect(c.stability).toBeGreaterThanOrEqual(21);
    expect(new Set(c.goodDates).size).toBeGreaterThanOrEqual(2);
    expect(learningScore(c)).toBe(100);
    // a lapse sends it back to needs practice
    const lapsed = review(c, 1, day(400), date(day(400)));
    expect(statusOf(lapsed)).toBe("needs_practice");
  });

  it("two Goods on the same day count one good date", () => {
    let c = newCard(T0);
    c = review(c, 3, T0, "2027-01-01");
    c = review(c, 3, new Date(T0.getTime() + 600000), "2027-01-01");
    expect(c.goodDates).toEqual(["2027-01-01"]);
  });

  it("learning score is bounded below 100 until mastered", () => {
    let c = newCard(T0);
    c = review(c, 3, T0, "2027-01-01");
    const s = learningScore(c);
    expect(s).toBeGreaterThan(0);
    expect(s).toBeLessThanOrEqual(95);
  });
});
