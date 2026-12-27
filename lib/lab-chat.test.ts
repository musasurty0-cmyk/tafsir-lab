import { describe, expect, it } from "vitest";
import { answerForCopy, applyEvent, followReply, historyOf, type Turn } from "@/lib/lab-chat";
import { waitText } from "@/lib/lab-limits";

const turn = (over: Partial<Turn> = {}): Turn =>
  ({ id: "t", question: "q", cites: [], others: [], text: "", sentences: [], running: true, ...over });

/** A reply split at awkward places, as a network splits it. */
function reply(lines: object[], size = 7): Response {
  const bytes = new TextEncoder().encode(lines.map((l) => JSON.stringify(l) + "\n").join(""));
  return new Response(new ReadableStream({
    start(c) {
      for (let i = 0; i < bytes.length; i += size) c.enqueue(bytes.slice(i, i + size));
      c.close();
    },
  }));
}
async function follow(res: Response | null, t = turn()) {
  await followReply(res, (fn) => { t = fn(t); });
  return t;
}

describe("followReply", () => {
  it("puts an answer together from a split stream", async () => {
    const t = await follow(reply([
      { step: "search", detail: "الصبر" },
      { sources: { count: 2, others: [{ sourceName: "B", verseKey: "" }] } },
      { answerStart: { cites: [{ n: 1, sourceName: "A", verseKey: "" }] } },
      { token: "الصبر " }, { token: "is patience [1]." }, { done: true },
    ]));
    expect(t).toMatchObject({ text: "الصبر is patience [1].", running: false, step: { detail: "الصبر" } });
    expect(t.others).toHaveLength(1);
  });
  it("drops a half-written answer when quotes replace it", () => {
    const t = applyEvent(turn({ text: "Half a sen" }), { answer: { sentences: [{ sourceName: "A", verseKey: "", text: "x" }] } });
    expect(t.text).toBe("");
    expect(t.sentences).toHaveLength(1);
  });
  it("says what the server said, and otherwise that it was not reached", async () => {
    expect((await follow(new Response(JSON.stringify({ error: "Too many" }), { status: 429 }))).error).toBe("Too many");
    expect((await follow(null))).toMatchObject({ running: false, error: expect.stringContaining("Could not reach") });
  });
  it("never leaves a turn running", async () => {
    expect((await follow(reply([{ token: "a" }]))).running).toBe(false);
  });
});

it("a failed question is left out of the conversation the model sees", () => {
  expect(historyOf([turn({ error: "x" }), turn({ text: "a" })])).toHaveLength(2);
});

it("copies the answer with only the books it cited", () => {
  const cites = [{ n: 1, sourceName: "A", verseKey: "2:255" }, { n: 2, sourceName: "B", verseKey: "" }];
  expect(answerForCopy(turn({ text: "**Yes** [1]", cites }))).toBe("Yes [1]\n\nSources\n[1] A, on 2:255");
});

it("says how long to wait in words", () => {
  expect([20, 61, 900, 3600, 7300].map(waitText)).toEqual(["a minute", "2 minutes", "15 minutes", "an hour", "2 hours"]);
});
