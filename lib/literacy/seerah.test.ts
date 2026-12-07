import { describe, expect, it } from "vitest";
import { MILESTONES, PERIODS, ordered, yearLabel, previous, sequenceDrill, shuffled, checkOrder, span, narrativeSpan, milestoneRef } from "./seerah";

describe("the Seerah timeline", () => {
  it("has every milestone in a known period, with unique ids", () => {
    const periods = new Set(PERIODS.map((p) => p.id));
    expect(MILESTONES.every((m) => periods.has(m.period))).toBe(true);
    expect(new Set(MILESTONES.map((m) => m.id)).size).toBe(MILESTONES.length);
    expect(MILESTONES.length).toBeGreaterThanOrEqual(50);
  });

  it("places the reader's events after the one they were added beneath, in the order added", () => {
    const ev = ordered([
      { ref: "own:b", title: "B", period: "events", after: milestoneRef("uhud"), createdAt: 2 },
      { ref: "own:a", title: "A", period: "events", after: milestoneRef("uhud"), createdAt: 1 },
      { ref: "own:c", title: "C", period: "events", after: "own:a", createdAt: 3 },
    ]);
    const i = ev.findIndex((e) => e.ref === milestoneRef("uhud"));
    expect(ev.slice(i, i + 5).map((e) => e.ref)).toEqual([milestoneRef("uhud"), "own:a", "own:c", "own:b", milestoneRef("rajii")]);
  });

  it("keeps an event whose anchor is gone, at the end of its period", () => {
    const ev = ordered([{ ref: "own:x", title: "X", period: "hijrah", after: "own:deleted", createdAt: 1 }]);
    const i = ev.findIndex((e) => e.ref === "own:x");
    expect(ev[i - 1].ref).toBe(milestoneRef("madinah"));
    expect(ev[i + 1].period).toBe("community");
  });

  it("never sorts by year, so an uncertain year changes nothing", () => {
    const ev = ordered([{ ref: "own:y", title: "Y", period: "before", after: milestoneRef("jahiliyyah"), createdAt: 1, ce: 640 }]);
    expect(ev[1].ref).toBe("own:y");
  });

  it("labels years plainly", () => {
    expect(yearLabel({ ce: 570, approx: true })).toBe("c. 570");
    expect(yearLabel({ ce: 622, ah: 1 })).toBe("622 · 1 AH");
    expect(yearLabel({ ah: 7, approx: true })).toBe("c. 7 AH");
    expect(yearLabel({})).toBe("");
  });

  it("finds what came before", () => {
    const ev = ordered([]);
    expect(previous(ev, milestoneRef("uhud"))?.ref).toBe(milestoneRef("qaynuqa"));
    expect(previous(ev, milestoneRef("jahiliyyah"))).toBeNull();
  });
});

describe("Seerah drills", () => {
  const ev = ordered([]);

  it("picks events in true order from one stretch, the same for the same seed", () => {
    const a = sequenceDrill(ev, 4, 42), b = sequenceDrill(ev, 4, 42);
    expect(a.map((e) => e.ref)).toEqual(b.map((e) => e.ref));
    const idx = a.map((e) => ev.indexOf(e));
    expect([...idx].sort((x, y) => x - y)).toEqual(idx);
    expect(idx[3] - idx[0]).toBeLessThanOrEqual(6);
  });

  it("never shows the drill already in order", () => {
    const a = sequenceDrill(ev, 4, 7);
    for (let s = 0; s < 20; s++) expect(shuffled(a, s).map((e) => e.ref)).not.toEqual(a.map((e) => e.ref));
  });

  it("credits the neighbouring pairs that are right", () => {
    const r = checkOrder(["a", "b", "c", "d"], ["a", "b", "d", "c"]);
    expect(r.allRight).toBe(false);
    expect([...r.pairsRight].sort()).toEqual(["a", "b"]);
    expect(checkOrder(["a", "b"], ["a", "b"]).allRight).toBe(true);
  });

  it("gives a stretch to narrate and its events", () => {
    const s = narrativeSpan(ev, 3)!;
    const between = span(ev, s.from.ref, s.to.ref);
    expect(between.length).toBeGreaterThanOrEqual(4);
    expect(between.length).toBeLessThanOrEqual(7);
    expect(between[0]).toBe(s.from);
  });
});
