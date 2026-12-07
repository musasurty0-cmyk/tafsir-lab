import { describe, expect, it } from "vitest";
import {
  applyAnswer, cardsForIntent, demonstratedLevel, isEstablished, isPassed, levelEstablished,
  NEW_CARD, type CardKind, type CardState,
} from "./levels";
import { startBox, startDue, suggestedIntent } from "./placement";
import { buildQueue, dueCount, priority, type QueueCard } from "./budget";
import { markWords, opening } from "./words";

const DAY = 86_400_000;
const T0 = Date.parse("2026-12-07T09:00:00Z");

function answers(kind: CardKind, list: [number, "again" | "hard" | "good" | "easy", boolean?][]): CardState {
  let s: CardState = { ...NEW_CARD };
  for (const [day, r, hint] of list) s = applyAnswer(kind, s, r, !!hint, T0 + day * DAY);
  return s;
}

describe("levels", () => {
  it("builds each intention's cards cumulatively", () => {
    expect(cardsForIntent("hadith", "familiar")).toEqual(["recognise", "meaning"]);
    expect(cardsForIntent("hadith", "memorised")).toEqual(["recognise", "meaning", "topic", "complete", "recite_topic", "recite_number"]);
    expect(cardsForIntent("dua", "memorised")).toEqual(["meaning", "complete", "recall"]);
  });

  it("passes a card on one unhinted success, a topic on two on different days", () => {
    expect(isPassed("meaning", answers("meaning", [[0, "good"]]))).toBe(true);
    expect(isPassed("topic", answers("topic", [[0, "good"], [0, "good"]]))).toBe(false);
    expect(isPassed("topic", answers("topic", [[0, "good"], [1, "good"]]))).toBe(true);
  });

  it("never counts a hinted answer toward the wording", () => {
    const s = answers("complete", [[0, "good", true], [1, "easy", true]]);
    expect(s.successes).toBe(0);
    expect(isPassed("complete", s)).toBe(false);
    expect(s.box).toBeGreaterThan(0); // still scheduled, as hard answers
  });

  it("establishes after three successes across three weeks", () => {
    expect(isEstablished(answers("meaning", [[0, "good"], [3, "good"], [10, "good"]]))).toBe(false);
    expect(isEstablished(answers("meaning", [[0, "good"], [10, "good"], [22, "good"]]))).toBe(true);
  });

  it("keeps the level through one lapse and loses it after two in a row", () => {
    const est = answers("complete", [[0, "good"], [10, "good"], [22, "good"]]);
    const once = applyAnswer("complete", est, "again", false, T0 + 40 * DAY);
    expect(once.box).toBe(2);                  // reinforced, not relearnt
    expect(isPassed("complete", once)).toBe(true);
    const twice = applyAnswer("complete", once, "again", false, T0 + 41 * DAY);
    expect(isPassed("complete", twice)).toBe(false);
    const recovered = applyAnswer("complete", once, "good", false, T0 + 41 * DAY);
    expect(recovered.consecutiveLapses).toBe(0);
  });

  it("works out the demonstrated level from the cards, never from the intention", () => {
    const good = answers("meaning", [[0, "good"]]);
    const cards = [
      { kind: "recognise" as const, state: answers("recognise", [[0, "good"]]) },
      { kind: "meaning" as const, state: good },
      { kind: "topic" as const, state: answers("topic", [[0, "good"]]) }, // once: not yet recall
      { kind: "complete" as const, state: answers("complete", [[0, "good"]]) },
    ];
    expect(demonstratedLevel("hadith", cards, { encountered: false })).toBe("familiar");
    expect(demonstratedLevel("hadith", [], { encountered: true })).toBe("encountered");
    expect(demonstratedLevel("hadith", [], { encountered: false })).toBeNull();
  });

  it("counts a duʿāʾ as practised only when memorised and said on 20 of 30 days", () => {
    const g = (k: CardKind) => ({ kind: k, state: answers(k, [[0, "good"]]) });
    const cards = [g("meaning"), g("complete"), g("recall")];
    expect(demonstratedLevel("dua", cards, { encountered: true, practisedDays: 19 })).toBe("memorised");
    expect(demonstratedLevel("dua", cards, { encountered: true, practisedDays: 20 })).toBe("practised");
    expect(levelEstablished("dua", "memorised", cards)).toBe(false);
  });
});

describe("placement", () => {
  it("starts the schedule from what is said, without counting it as evidence", () => {
    expect(startBox("never", "complete")).toBe(0);
    expect(startBox("recognise", "meaning")).toBe(3);
    expect(startBox("recognise", "complete")).toBe(0);
    expect(startBox("memorised_before", "complete")).toBe(2);
    expect(startBox("memorised_now", "recite_number")).toBe(3);
    expect(suggestedIntent("memorised_now")).toBe("memorised");
    expect(suggestedIntent("never")).toBe("familiar");
  });
  it("spreads placed cards so they do not all fall due together", () => {
    const dues = Array.from({ length: 10 }, (_, i) => startDue(3, T0, i));
    expect(new Set(dues).size).toBeGreaterThan(5);
    expect(startDue(0, T0, 3)).toBe(T0);
  });
});

describe("the review queue", () => {
  const card = (id: string, kind: CardKind, over: Partial<QueueCard>): QueueCard => ({ ...NEW_CARD, id, kind, due: T0, ...over });

  it("puts memorisation at risk first, then the new and recent, then the rest", () => {
    const now = T0 + 30 * DAY;
    const risk = card("a", "complete", { box: 3, successes: 2, firstSuccessAt: T0, lastSuccessAt: T0 + DAY, consecutiveLapses: 1, due: now - 1 });
    const fresh = card("b", "meaning", { box: 0 });
    const est = card("c", "meaning", { box: 5, successes: 3, firstSuccessAt: T0, lastSuccessAt: T0 + 25 * DAY, due: now - 1 });
    const plain = card("d", "topic", { box: 2, due: now - 1 });
    expect([risk, fresh, est, plain].map((c) => priority(c, now))).toEqual([1, 2, 4, 3]);
    expect(buildQueue([est, plain, fresh, risk], now, { minutes: 10, maxNew: 10 }).map((c) => c.id)).toEqual(["a", "b", "d", "c"]);
  });

  it("leaves out cards not yet due and caps the new", () => {
    const now = T0;
    const later = card("x", "meaning", { box: 3, due: now + DAY });
    const news = Array.from({ length: 30 }, (_, i) => card("n" + String(i).padStart(2, "0"), "recognise", { box: 0 }));
    const q = buildQueue([later, ...news], now, { minutes: 60, maxNew: 10 });
    expect(q.find((c) => c.id === "x")).toBeUndefined();
    expect(q).toHaveLength(10);
    expect(dueCount([later, ...news], now, 10)).toBe(10);
  });

  it("stops filling at about the time budget", () => {
    const now = T0;
    const many = Array.from({ length: 100 }, (_, i) => card("m" + i, "recite_number", { box: 2, due: now - 1 }));
    const q = buildQueue(many, now, { minutes: 10, maxNew: 10 });
    expect(q.length).toBe(15); // 10 min × 1.5 margin ÷ 60 s
  });
});

describe("word check", () => {
  it("marks the words of the text that were recited, ignoring ḥarakāt", () => {
    const r = markWords("إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ، وَإِنَّمَا لِكُلِّ امْرِئٍ مَا نَوَى", "انما الاعمال بالنيات وانما لكل ما نوى");
    expect(r.total).toBe(8);
    expect(r.found).toBe(7);
    expect(r.words.find((w) => !w.ok)?.word).toBe("امْرِئٍ");
  });
  it("gives the opening words as a hint", () => {
    expect(opening("a b c d e f g h", 3)).toBe("a b c …");
    expect(opening("a b", 3)).toBe("a b");
  });
});
