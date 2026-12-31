/**
 * What an answer offers for the notes, and going on with one that was cut off.
 */
import { describe, expect, it } from "vitest";
import { parseBlocks } from "@/lib/lab-markdown";
import { cutBack, declined, joiner, withoutRepeat } from "@/lib/lab-continue";
import { applyEvent, followReply, resumed, stillMore, stopTurn, type CiteRef, type Turn } from "@/lib/lab-chat";
import { readChat } from "@/lib/lab-history";
import { pieceNodes, piecesOf } from "@/lib/lab-pieces";

const turn = (over: Partial<Turn> = {}): Turn =>
  ({ id: "t", question: "q", cites: [], others: [], text: "", sentences: [], running: false, ...over });
const TAFSIR: CiteRef = { n: 1, sourceName: "Ibn Kathir", verseKey: "78:18", language: "en", text: "The trumpet", slug: "ibn-kathir-en" };
const BOOK: CiteRef = { n: 2, sourceName: "Fath al-Bari, Ibn Hajar, vol. 4, p. 233", verseKey: "", book: "Fath al-Bari", author: "Ibn Hajar", at: "vol. 4, p. 233",
  language: "ar", text: "قال الحافظ <b>كلام</b>. ثم قال شيئا آخر لم يتم…", url: "https://qaf.ai/x" };
const NOTE: CiteRef = { n: 3, sourceName: "Your note: One", verseKey: "", quote: "mine" };

describe("piecesOf", () => {
  it("offers nothing for an answer that is only the AI's own words", () => {
    expect(piecesOf(turn({ text: "Patience is a virtue, and here is why it matters." }))).toEqual([]);
    expect(piecesOf(turn({ text: "Wa ʿalaykum as-salām!" }))).toEqual([]);
  });
  it("offers the āyāt, the tafsīr and the books it used, and not the ones it did not", () => {
    const p = piecesOf(turn({ text: "The horn is blown in 78:18 [1]. Ibn Hajar says [2].", cites: [TAFSIR, BOOK, { ...BOOK, n: 4 }] }));
    expect(p.map((x) => [x.kind, x.label])).toEqual([["ayah", "78:18"], ["tafsir", "Ibn Kathir"], ["book", "Fath al-Bari"]]);
  });
  it("does not offer somebody's own notes back to them", () => {
    expect(piecesOf(turn({ text: "You wrote this [3].", cites: [NOTE] }))).toEqual([]);
  });
  it("lists a verse once, inside the longest stretch it is in", () => {
    const p = piecesOf(turn({ question: "What does 2:183 mean?", text: "See 2:183-185, 2:184 and 78:1." }));
    expect(p.map((x) => x.label)).toEqual(["2:183-185", "78:1"]);
  });
});

describe("pieceNodes", () => {
  const nodes = (t: Partial<Turn>) => piecesOf(turn(t)).map((p) => pieceNodes(p));
  it("makes a card for each āyah, whose words come from the muṣḥaf and not from the answer", () => {
    const [n] = nodes({ text: "See 78:18-19." });
    expect(n.map((x) => [x.type, x.attrs?.verseKey])).toEqual([["ayahBlock", "78:18"], ["ayahBlock", "78:19"], ["paragraph", undefined]]);
    expect(n[0].attrs).toMatchObject({ arabicText: "", endAyah: null });
  });
  it("keeps a very long stretch on one card", () => {
    expect(nodes({ text: "See 2:1-100." })[0][0].attrs).toMatchObject({ verseKey: "2:1", endAyah: 100 });
  });
  it("makes a tafsīr card, and a card for another book with its text made safe", () => {
    const [, t, b] = nodes({ text: "78:18 [1] [2]", cites: [TAFSIR, BOOK] });
    expect(t[0]).toMatchObject({ type: "tafsirBlock", attrs: { verseKey: "78:18", sourceSlug: "ibn-kathir-en", contentHtml: "" } });
    expect(b[0]).toMatchObject({ type: "tafsirBlock", attrs: { sourceSlug: "book", partial: true, url: "https://qaf.ai/x" } });
    expect(b[0].attrs!.contentHtml).toBe('<p dir="rtl" lang="ar">قال الحافظ &lt;b&gt;كلام&lt;/b&gt;. ثم قال شيئا آخر لم يتم…</p>');
  });
});

describe("going on with an answer", () => {
  it("goes back to the end of the last sentence", () => {
    expect(cutBack("First point [1]. Second one is that the first part and the second part (wa iyy".padStart(10))).toBe("First point [1]. Second one is that the first part and the second part (wa iyy");
    expect(cutBack(`${"A whole sentence here. ".repeat(6)}And then it sto`)).toBe("A whole sentence here. ".repeat(6).trimEnd());
    expect(cutBack(`${"A sentence. ".repeat(8)}**It ends here** [2].\n\n3. The thi`)).toBe(`${"A sentence. ".repeat(8)}**It ends here** [2].\n\n`);
  });
  it("joins as a sentence, or as a new line", () => {
    expect(joiner("One.", "Two.")).toBe(" ");
    expect(joiner("One.", "- Two")).toBe("\n");
    expect(joiner("One.\n\n", "Two.")).toBe("");
  });
  it("goes on numbering a list from where it was", () => {
    const [a, b] = parseBlocks("1. One\n2. Two\n\n3. Three");
    expect(a).not.toHaveProperty("start");
    expect(b).toMatchObject({ t: "ol", start: 3 });
  });
  it("does not add a refusal to an answer", () => {
    expect(declined("I’m sorry, but I can’t continue that request.")).toBe(true);
    expect(declined("Sorrow is the third condition.")).toBe(false);
  });
  it("takes out what is said twice", () => {
    expect(withoutRepeat("He was patient. That is the first.", "That is the first. The second is hope.")).toBe("The second is hope.");
    expect(withoutRepeat("He was patient.", "The second is hope.")).toBe("The second is hope.");
  });
  it("adds to the same answer, and offers the button again only if there is more", async () => {
    let t = resumed(turn({ text: "One.", more: true, note: "Stopped.", cites: [TAFSIR] }));
    expect(t).toMatchObject({ running: true, more: undefined, note: undefined, from: 4 });
    const lines = [{ step: "answer", detail: "Going on" }, { token: " Two [1]." }, { answerEnd: { text: "One. Two [1].", more: false } }, { done: true }];
    await followReply(new Response(lines.map((l) => JSON.stringify(l)).join("\n") + "\n"), (fn) => { t = fn(t); });
    t = stillMore(t);
    expect(t).toMatchObject({ text: "One. Two [1].", running: false });
    expect(t.more).toBeUndefined();
    expect(applyEvent(t, { answerEnd: { more: true } }).more).toBe(true);
  });
  it("can be asked for again when nothing came", async () => {
    let t = resumed(turn({ text: "One.", more: true }));
    await followReply(new Response(JSON.stringify({ done: true, note: "Try again" }) + "\n"), (fn) => { t = fn(t); });
    expect(stillMore(t)).toMatchObject({ more: true, note: "Try again", text: "One." });
    expect(stopTurn(resumed(turn({ text: "One.", more: true }))).more).toBe(true);
  });
  it("puts the button on an old chat that asked them to type it", () => {
    const text = `${"A sentence. ".repeat(5)}And the sec…\n\n*That is as much as one answer holds. Ask me to go on.*`;
    const c = readChat("x", JSON.stringify({ turns: [turn({ text })] }))!;
    expect(c.turns[0]).toMatchObject({ more: true, text: "A sentence. ".repeat(5).trimEnd() });
  });
});
