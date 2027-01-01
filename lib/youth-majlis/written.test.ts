import { expect, it } from "vitest";
import { wordsBy } from "./written";

const line = (text: string, by: string | null, type = "paragraph") => ({ type, attrs: { by }, content: [{ type: "text", text }] });
it("counts each person's words on a page everyone writes on", () => {
  const doc = { type: "doc", content: [
    line("What are its names?", "u1~Musa", "heading"),
    line("The Great News", "u1~Musa"),
    { type: "bulletList", content: [{ type: "listItem", content: [line("so called by many", "u2~Yusuf")] }] },
    line("both of us", "u1~Musa|u2~Yusuf"),
    line("pasted before names were kept", null),
  ] };
  expect([...wordsBy(doc)]).toEqual([["u1", 6], ["u2", 7]]);
  expect(wordsBy(null).size).toBe(0);
});
