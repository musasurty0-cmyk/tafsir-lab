import { describe, expect, it } from "vitest";
import { cardText, cloze, clozeCount, fromAnki, fromPlain, intervals, newState, review, sanitizeCard } from "./cards";

const NOW = new Date("2026-12-09T10:00:00Z");

describe("card HTML", () => {
  it("keeps formatting and drops anything that could run", () => {
    const dirty = `<b>Mole</b><script>alert(1)</script><img src=x onerror="alert(1)"><a href="javascript:x">link</a><div style="color:red" onclick="x">ok</div><iframe src="//evil"></iframe>`;
    const clean = sanitizeCard(dirty);
    expect(clean).toBe("<b>Mole</b>link<div>ok</div>");
  });
  it("keeps inline images only as data URLs", () => {
    expect(sanitizeCard(`<img src="data:image/png;base64,iVBORw0KGgo=">`)).toBe(`<img src="data:image/png;base64,iVBORw0KGgo=" alt="">`);
    expect(sanitizeCard(`<img src="https://tracker.example/p.gif">`)).toBe("");
  });
  it("escapes typed text and reads text back out", () => {
    expect(fromPlain("a < b\nc")).toBe("a &lt; b<br>c");
    expect(cardText("<b>x</b><br>y &amp; z")).toBe("x y & z");
  });
});

describe("cloze", () => {
  const t = "The {{c1::mitochondrion}} makes {{c2::ATP::a molecule}}";
  it("makes one card per deletion", () => expect(clozeCount(t)).toBe(2));
  it("hides only the card's own deletion", () => {
    expect(cloze(t, 0, "front")).toBe("The <b>[…]</b> makes ATP");
    expect(cloze(t, 1, "front")).toBe("The mitochondrion makes <b>[a molecule]</b>");
    expect(cloze(t, 1, "back")).toBe("The mitochondrion makes <b>ATP</b>");
  });
});

describe("FSRS", () => {
  it("a new card answered Good comes back soon, then further away", () => {
    let c = newState(NOW);
    c = review(c, 3, NOW);
    expect(c.reps).toBe(1);
    const later = new Date(c.due.getTime() + 60_000);
    const c2 = review(c, 3, later);
    expect(c2.due.getTime()).toBeGreaterThan(c.due.getTime());
  });
  it("Again on a review card is a lapse", () => {
    let c = newState(NOW);
    for (let i = 0; i < 4; i++) c = review(c, 3, new Date(c.due.getTime() + 1000));
    const lapsed = review(c, 1, new Date(c.due.getTime() + 1000));
    expect(lapsed.lapses).toBe(1);
  });
  it("offers an interval for each answer", () => {
    const iv = intervals(newState(NOW), NOW);
    expect(Object.keys(iv)).toEqual(["1", "2", "3", "4"]);
  });
});

describe("Anki scheduling carried over", () => {
  const created = Math.floor(new Date("2026-01-01T00:00:00Z").getTime() / 1000);
  it("keeps a review card's interval and due day", () => {
    const s = fromAnki({ type: 2, queue: 2, ivl: 20, factor: 2500, reps: 6, lapses: 1, due: 340 }, created, NOW);
    expect(s.state).toBe(2);
    expect(s.stability).toBe(20);
    expect(s.lapses).toBe(1);
    expect(s.due.toISOString().slice(0, 10)).toBe("2026-12-07");
  });
  it("prefers Anki's own FSRS memory when it has one", () => {
    const s = fromAnki({ type: 2, queue: 2, ivl: 20, factor: 2500, reps: 6, lapses: 0, due: 340, data: '{"s":31.5,"d":4.2}' }, created, NOW);
    expect(s.stability).toBe(31.5);
    expect(s.difficulty).toBe(4.2);
  });
  it("keeps new cards new and suspended cards suspended", () => {
    expect(fromAnki({ type: 0, queue: 0, ivl: 0, factor: 0, reps: 0, lapses: 0, due: 5 }, created, NOW).state).toBe(0);
    expect(fromAnki({ type: 2, queue: -1, ivl: 3, factor: 2500, reps: 2, lapses: 0, due: 300 }, created, NOW).suspended).toBe(true);
  });
});
