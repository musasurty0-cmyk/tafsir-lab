/**
 * Lab AI changing a page. What matters most here is what it must not do: lose
 * a line nobody asked to lose, change the wrong page, or call something a verse
 * that is not one.
 */
import { describe as group, expect, it } from "vitest";
import { buildEdit, describe, readPlan, type Json, type PageEdit, type PagePlan } from "./edit";
import { citedRuns, findVerses, indexQuran, onlyAQuote } from "./find-verses";
import { matchPage, type PageRef } from "./find-page";
import { outline, parseRun, withCards } from "./plan";
import { asksToEditPage } from "@/lib/lab-intent";

const Q = indexQuran([
  { key: "55:33", text: "يَا مَعْشَرَ الْجِنِّ وَالْإِنسِ إِنِ اسْتَطَعْتُمْ أَن تَنفُذُوا مِنْ أَقْطَارِ السَّمَاوَاتِ وَالْأَرْضِ فَانفُذُوا ۚ لَا تَنفُذُونَ إِلَّا بِسُلْطَانٍ" },
  { key: "55:34", text: "فَبِأَيِّ آلَاءِ رَبِّكُمَا تُكَذِّبَانِ" },
  { key: "55:35", text: "يُرْسَلُ عَلَيْكُمَا شُوَاظٌ مِّن نَّارٍ وَنُحَاسٌ فَلَا تَنتَصِرَانِ" },
  { key: "55:36", text: "فَبِأَيِّ آلَاءِ رَبِّكُمَا تُكَذِّبَانِ" },
  { key: "70:3", text: "مِّنَ اللَّهِ ذِي الْمَعَارِجِ" },
  { key: "70:4", text: "تَعْرُجُ الْمَلَائِكَةُ وَالرُّوحُ إِلَيْهِ فِي يَوْمٍ كَانَ مِقْدَارُهُ خَمْسِينَ أَلْفَ سَنَةٍ" },
  { key: "99:1", text: "إِذَا زُلْزِلَتِ الْأَرْضُ زِلْزَالَهَا" },
  { key: "99:2", text: "وَأَخْرَجَتِ الْأَرْضُ أَثْقَالَهَا" },
  { key: "99:3", text: "وَقَالَ الْإِنسَانُ مَا لَهَا" },
]);
const runs = (t: string) => findVerses(Q, t).runs.map((r) => `${r.surah}:${r.from}-${r.to}`);

group("findVerses", () => {
  it("finds a passage of several āyāt, however it is spelt", () => {
    expect(runs("﴿إِذَا زُلْزِلَتِ الْأَرْضُ زِلْزَالَهَا وَأَخْرَجَتِ الْأَرْضُ أَثْقَالَهَا﴾ When the earth is shaken")).toEqual(["99:1-2"]);
    expect(runs("اذا زلزلت الارض زلزالها")).toEqual(["99:1-1"]);
  });
  it("finds part of an āyah", () => {
    expect(runs("﴿فِي يَوْمٍ كَانَ مِقْدَارُهُ خَمْسِينَ أَلْفَ سَنَةٍ﴾")).toEqual(["70:4-4"]);
  });
  it("sees that an āyah was skipped, and does not add it", () => {
    expect(runs("﴿يَا مَعْشَرَ الْجِنِّ وَالْإِنْسِ إِنِ اسْتَطَعْتُمْ أَنْ تَنْفُذُوا مِنْ أَقْطَارِ السَّمَاوَاتِ وَالْأَرْضِ فَانْفُذُوا لَا تَنْفُذُونَ إِلَّا بِسُلْطَانٍ يُرْسَلُ عَلَيْكُمَا شُوَاظٌ مِنْ نَارٍ وَنُحَاسٌ فَلَا تَنْتَصِرَانِ﴾"))
      .toEqual(["55:33-33", "55:35-35"]);
  });
  it("says when the words stand in more than one place, unless the number is given", () => {
    const refrain = "﴿فَبِأَيِّ آلَاءِ رَبِّكُمَا تُكَذِّبَانِ﴾";
    expect(findVerses(Q, refrain).unsure).toBe(true);
    expect(findVerses(Q, `${refrain} (55:36)`)).toMatchObject({ unsure: false, runs: [{ surah: 55, from: 36, to: 36 }] });
  });
  it("does not take commentary for a verse", () => {
    expect(runs("قال المفسرون في يوم كان الناس فيه على خوف شديد من ربهم")).toEqual([]);
  });
  it("reads numbers, and not a time or a number past the sūrah's end", () => {
    expect(citedRuns("See 2:183-185 and 78:18.")).toEqual([{ surah: 2, from: 183, to: 185 }, { surah: 78, from: 18, to: 18 }]);
    expect(citedRuns("at 20:60:10, or 1:9")).toEqual([]);
  });
});

const p = (text: string): Json => ({ type: "paragraph", ...(text ? { content: [{ type: "text", text }] } : {}) });
const h = (text: string): Json => ({ type: "heading", attrs: { level: 2 }, content: [{ type: "text", text }] });
const line: Json = { type: "horizontalRule" };
const PAGE = [p("An introduction."), line, h("1. The Day"), p(""), p("It is long:"), p("﴿…﴾ On a Day"), line, h("2. The Earth"), p("﴿…﴾ When"), p("Sources: [1] a book")];
const NONE: PagePlan = { cards: null, keep: null, remove: null, insert: [], move: [], headings: [] };
const edit = (plan: Partial<PagePlan>, more: Partial<PageEdit> = {}): PageEdit => ({
  plan: { ...NONE, ...plan }, unsure: [], quotes: [6, 9],
  verses: { 6: [{ surah: 70, from: 4, to: 4 }], 9: [{ surah: 99, from: 1, to: 3 }] },
  rows: { "70:4": { ar: "أ ٤", en: "a" }, "99:1": { ar: "ب ١", en: "b" }, "99:2": { ar: "ج ٢", en: "c" }, "99:3": { ar: "د ٣", en: "d" } }, ...more,
});
const shape = (content: Json[], e: PageEdit) => buildEdit(content, e).items.map((it) => {
  const n = it.node ?? content[it.from! - 1];
  return n.type === "ayahBlock" ? `${n.attrs!.verseKey}${n.attrs!.endAyah ? `-${n.attrs!.endAyah}` : ""}` : describe([n])[0].text || n.type;
});

group("buildEdit", () => {
  it("does what was asked for: cards for the verses, headings kept, the rest gone", () => {
    const e = edit({ cards: { blocks: "all", each: true, replace: true }, keep: { kinds: ["heading", "divider"], blocks: [] } });
    expect(shape(PAGE, e)).toEqual(["1. The Day", "70:4", "horizontalRule", "2. The Earth", "99:1", "99:2", "99:3", "paragraph"]);
    const out = buildEdit(PAGE, e);
    expect(out).toMatchObject({ cards: 4, replaced: 2 });
    expect(out.removed.map((b) => b.text)).toEqual(["An introduction.", "It is long:", "Sources: [1] a book"]);
    expect(out.items[1].node!.attrs).toMatchObject({ arabicText: "أ ٤", translationText: "a", surahNumber: 70 });
  });
  it("keeps commentary when only the verses were to be cards", () => {
    const e = edit({ cards: { blocks: "all", each: true, replace: true } }, { quotes: [6] });
    expect(shape(PAGE, e)).toContain("﴿…﴾ When");
    expect(buildEdit(PAGE, e).removed).toEqual([]);
  });
  it("puts a passage on one card, joining cards that are already there", () => {
    const e = edit({ cards: { blocks: "all", each: false, replace: true }, keep: { kinds: ["heading", "divider"], blocks: [] } });
    expect(shape(PAGE, e)).toContain("99:1-3");
    const cards = buildEdit(PAGE, edit({ cards: { blocks: "all", each: true, replace: true } })).items.flatMap((i) => i.node?.type === "ayahBlock" ? [i.node] : []);
    const joined = edit({ cards: { blocks: "all", each: false, replace: true } }, { verses: {}, quotes: [] });
    expect(shape(cards, joined)).toEqual(["70:4", "99:1-3", "paragraph"]);
  });
  it("changes nothing when the page is already like that", () => {
    const e = edit({ keep: { kinds: ["heading"], blocks: [] } });
    expect(buildEdit([h("One")], { ...e, verses: {}, quotes: [] }).changed).toBe(false);
  });
  it("moves a section, inserts a verse, and makes a heading", () => {
    expect(shape(PAGE, edit({ move: [{ blocks: [8, 9], after: 2 }] })).slice(0, 5)).toEqual(["An introduction.", "horizontalRule", "2. The Earth", "﴿…﴾ When", "1. The Day"]);
    expect(shape(PAGE, edit({ insert: [{ run: { surah: 99, from: 1, to: 2 }, after: 0 }] })).slice(0, 3)).toEqual(["99:1", "99:2", "An introduction."]);
    expect(buildEdit(PAGE, edit({ headings: [{ blocks: [5, 3], level: 2 }] })).headed).toBe(1);
  });
  it("removes only what was named", () => {
    const out = buildEdit(PAGE, edit({ remove: { kinds: [], blocks: [10] } }));
    expect(out.removed.map((b) => b.text)).toEqual(["Sources: [1] a book"]);
    expect(out.items.filter((i) => i.from)).toHaveLength(9);
  });
});

group("readPlan", () => {
  it("reads ranges and drops blocks and kinds that do not exist", () => {
    const plan = readPlan('```json\n{"remove":{"kinds":["heading","banana"],"blocks":["2-4",99]}}\n```', 10, parseRun);
    expect(plan!.remove).toEqual({ kinds: ["heading"], blocks: [2, 3, 4] });
  });
  it("is null for nothing, and for a reply that is not JSON", () => {
    expect(readPlan("{}", 10, parseRun)).toBeNull();
    expect(readPlan("Sure! I have deleted it.", 10, parseRun)).toBeNull();
    expect(readPlan('{"insert":[{"ref":"1:9","after":2}]}', 10, parseRun)).toBeNull();
  });
});

group("withCards", () => {
  const drop: PagePlan = { ...NONE, keep: { kinds: ["heading"], blocks: [] } };
  it("puts back the cards a model left out, so the verses are not deleted", () => {
    for (const q of ["add every ayah as an ayah card and keep the seperation headers but delete everything else", "turn the verses into cards and delete the rest"]) {
      expect(withCards(q, drop)!.cards).toEqual({ blocks: "all", each: true, replace: true });
    }
    expect(withCards("put the verses on cards, one card per passage, delete the rest", drop)!.cards!.each).toBe(false);
  });
  it("adds none that were not asked for", () => {
    expect(withCards("delete everything except the headings", drop)).toBe(drop);
    expect(withCards("delete the ayah cards", drop)).toBe(drop);
  });
});

it("tells a quotation from commentary on one", () => {
  const found = { runs: [{ surah: 99, from: 1, to: 1 }], unsure: false, share: 1 };
  expect(onlyAQuote({ kind: "text", text: "﴿إذا زلزلت﴾ When the earth is shaken. [5][6]" }, found, 40)).toBe(true);
  expect(onlyAQuote({ kind: "text", text: `﴿إذا زلزلت﴾ ${"My own reflection on this verse. ".repeat(8)}` }, found, 40)).toBe(false);
});

it("names the verses in the outline and leaves the Arabic out", () => {
  expect(outline([{ kind: "heading", text: "1. The Day" }, { kind: "text", text: "﴿فِي يَوْمٍ﴾ On a Day" }], { 2: [{ surah: 70, from: 4, to: 4 }] }))
    .toBe("1 heading: 1. The Day\n2 text (quotes 70:4): On a Day");
});

group("matchPage", () => {
  const pages: PageRef[] = [
    { id: "q", title: "Mountains - described by Allah", surah: 78, workspaceId: "w" },
    { id: "r78", title: "9. Personal Reflections", surah: 78, workspaceId: "w" },
    { id: "r61", title: "9. Personal Reflections", surah: 61, workspaceId: "w" },
    { id: "s", title: "6. Structure and Order", surah: 61, workspaceId: "w" },
  ];
  const asked = "go onto surah naba go to the notes and look for mountains described by allah. add every ayah as an ayah card and keep the seperation headers but delete everything else";
  it("finds the page by its title, from anywhere", () => {
    expect(matchPage(asked, pages, "s", 78)).toEqual({ page: pages[0] });
    expect(matchPage(asked, pages, null, 78)).toEqual({ page: pages[0] });
    expect(matchPage(asked, pages, "q", 78)).toEqual({ here: true });
  });
  it("stays on the page when no other is named", () => {
    expect(matchPage("delete everything except the headings", pages, "s", null)).toEqual({ here: true });
    expect(matchPage("remove the verses from al-Baqarah", pages, "s", 2)).toEqual({ here: true });
  });
  it("asks rather than guesses", () => {
    expect(matchPage("go to personal reflections and delete the lists", pages, null, null)).toMatchObject({ titled: true });
    expect(matchPage("go to surah naba and delete the lists", pages, "s", 78)).toMatchObject({ titled: false });
    expect(matchPage("go to surah mulk and delete the lists", pages, "s", 67)).toEqual({ none: "surah" });
    expect(matchPage("delete the lists", pages, null, null)).toEqual({ none: "page" });
  });
});

group("asksToEditPage", () => {
  it.each([
    "add every ayah as an ayah card and keep the seperation headers but delete everything else",
    "turn the verses into ayah cards", "delete everything except the headings", "remove the empty lines",
    "can you delete the sources at the bottom", "make line 3 a heading", "move the last section to the top",
    "put each passage on one card", "keep only the headings",
  ])("is asked to by: %s", (q) => expect(asksToEditPage(q)).toBe(true));
  it.each([
    "How do I delete a page?", "What breaks wudu?", "add a summary of this to my notes", "Can I combine prayers when travelling?",
    "What are the main themes in An-Naba?", "Who was Abu Hanifa?", "Summarise my notes on this page", "make a mindmap of this",
    "explain the straight path", "tell me about patience", "Is this allowed: praying in shoes?",
  ])("is not asked to by: %s", (q) => expect(asksToEditPage(q)).toBe(false));
});
