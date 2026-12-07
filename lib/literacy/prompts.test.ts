import { describe, expect, it } from "vitest";
import { gradeTicks, askable, promptText, foldSearch, topicMatches, type Held } from "./prompts";

const held: Held[] = [
  { ref: "ayah:2:153", kind: "ayah" },
  { ref: "ayah:2:155", kind: "ayah" },
  { ref: "riyad:25", kind: "hadith" },
  { ref: "riyad:26", kind: "hadith" },
  { ref: "seerah:taif", kind: "event" },
];

describe("recall with many right answers", () => {
  it("counts any one valid answer for an open prompt, whichever it is", () => {
    expect(gradeTicks({ type: "open" }, held, [])).toBe("again");
    expect(gradeTicks({ type: "open" }, held, ["seerah:taif"])).toBe("good");     // not the āyah the app might expect
    expect(gradeTicks({ type: "open" }, held, ["riyad:26", "ayah:2:153"])).toBe("easy");
    expect(gradeTicks({ type: "open" }, held, ["not-held"])).toBe("again");
  });

  it("asks for n in a multiple prompt, never more than are held", () => {
    expect(gradeTicks({ type: "multiple", n: 3 }, held, ["riyad:25", "riyad:26", "ayah:2:155"])).toBe("good");
    expect(gradeTicks({ type: "multiple", n: 3 }, held, ["riyad:25", "riyad:26"])).toBe("hard");
    expect(gradeTicks({ type: "multiple", n: 3 }, held, ["riyad:25"])).toBe("again");
    expect(gradeTicks({ type: "multiple", n: 9 }, held.slice(0, 2), held.slice(0, 2).map((h) => h.ref))).toBe("good");
  });

  it("needs one of each kind for a cross-subject prompt", () => {
    expect(gradeTicks({ type: "cross" }, held, ["ayah:2:153", "riyad:25"])).toBe("good");
    expect(gradeTicks({ type: "cross" }, held, ["ayah:2:153", "ayah:2:155"])).toBe("hard");
    expect(gradeTicks({ type: "cross" }, held, [])).toBe("again");
  });

  it("grades a comprehensive prompt by share, 100% Easy before 80% Good", () => {
    const five = held.map((h) => h.ref);
    expect(gradeTicks({ type: "comprehensive" }, held, five)).toBe("easy");
    expect(gradeTicks({ type: "comprehensive" }, held, five.slice(0, 4))).toBe("good");   // 80%
    expect(gradeTicks({ type: "comprehensive" }, held, five.slice(0, 3))).toBe("hard");   // 60%
    expect(gradeTicks({ type: "comprehensive" }, held, five.slice(0, 2))).toBe("again");  // 40%
  });

  it("only asks what can be answered", () => {
    expect(askable({ type: "cross" }, held.filter((h) => h.kind === "ayah"))).toBe(false);
    expect(askable({ type: "multiple" }, held.slice(0, 1))).toBe(false);
    expect(askable({ type: "open" }, [])).toBe(false);
    expect(promptText({ type: "multiple", n: 9 }, "patience", held.slice(0, 2))).toBe("Recall 2 things about patience.");
  });

  it("finds a topic by any name, without ḥarakāt or diacritics", () => {
    expect(foldSearch("الصَّبْر")).toBe("الصبر");
    expect(foldSearch("Ṣabr")).toBe("sabr");
    expect(topicMatches(["Patience", "الصبر", "sabr"], "صبر")).toBe(true);
    expect(topicMatches(["Patience", "الصبر", "ṣabr"], "sabr")).toBe(true);
    expect(topicMatches(["Patience"], "anger")).toBe(false);
  });
});
