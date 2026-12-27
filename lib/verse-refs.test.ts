import { expect, it } from "vitest";
import { splitVerseRefs } from "@/lib/verse-refs";
import { readChat } from "@/lib/lab-history";

const refs = (s: string) => splitVerseRefs(s).filter((p) => typeof p !== "string");

it("finds a verse and a range, and keeps every word around them", () => {
  const p = splitVerseRefs("See 78:18, then (2:183-185).");
  expect(p.map((x) => (typeof x === "string" ? x : x.label)).join("")).toBe("See 78:18, then (2:183-185).");
  expect(refs("See 78:18, then (2:183-185).")).toMatchObject([{ surah: 78, from: 18, to: 18 }, { surah: 2, from: 183, to: 185 }]);
});
it("leaves what cannot be a verse", () => {
  // An-Nabaʾ has 40 āyāt, and there is no sūrah 115.
  for (const s of ["78:41", "115:1", "2:5-3", "at 0:30", "1:2:3"]) expect(refs(s)).toEqual([]);
});
it("reads a chat saved before there was a list", () => {
  const t = { id: "a", question: "q", text: "x", running: true };
  expect(readChat("page1", JSON.stringify([t]))).toMatchObject({ pageId: "page1", owner: undefined, turns: [{ running: false, cites: [] }] });
  expect(readChat("x", JSON.stringify({ at: 5, owner: "u", pageId: null, turns: [t] }))).toMatchObject({ pageId: null, owner: "u", at: 5 });
  expect(readChat("x", "not json")).toBeNull();
});
