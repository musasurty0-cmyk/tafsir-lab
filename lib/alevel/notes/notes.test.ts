import { describe, expect, it } from "vitest";
import { parse, inline, type Block } from "./parse";
import { allSources } from "./index";
import { WIDGETS } from "./widget-names";
import { check } from "@/lib/alevel/check";

const walk = (bs: Block[], f: (b: Block) => void) => {
  for (const b of bs) {
    f(b);
    if (b.t === "box") walk(b.body, f);
    if (b.t === "check" || b.t === "choose") { walk(b.question, f); walk(b.explain, f); }
    if (b.t === "steps") b.steps.forEach((s) => walk(s, f));
  }
};
const html = (b: Block): string[] => b.t === "p" || b.t === "h" || b.t === "math" ? [b.html] : b.t === "ul" || b.t === "ol" ? b.items : b.t === "table" ? [...b.head, ...b.rows.flat()] : b.t === "choose" ? b.options.map((o) => o.html) : [];

describe("the notes format", () => {
  it("renders maths, chemistry and emphasis", () => {
    expect(inline("**bold** and $x^2$ and $\ce{H2O}$")).toMatch(/<b>bold<\/b>.*katex.*katex/);
    expect(inline("costs \$5")).toBe("costs $5");
  });
  it("parses boxes, checks and steps", () => {
    const b = parse(":::tip T\nhello\n:::\n:::check {\"kind\":\"number\",\"value\":2}\nQ?\n---\nBecause.\n:::\n:::steps\none\n+++\ntwo\n:::");
    expect(b.map((x) => x.t)).toEqual(["box", "check", "steps"]);
    expect((b[2] as { steps: unknown[] }).steps).toHaveLength(2);
  });
  it("refuses an unclosed block", () => expect(() => parse(":::tip\nno end")).toThrow());
});

describe("every note", () => {
  for (const [key, src] of allSources()) {
    it(`${key} parses, its maths renders, its widgets exist and its checks are answerable`, () => {
      const blocks = parse(src);
      walk(blocks, (b) => {
        for (const h of html(b)) expect(h, `${key}: maths that KaTeX can't render`).not.toContain("ax-texerr");
        if (b.t === "widget") expect(WIDGETS as readonly string[], `${key}: unknown widget`).toContain(b.name);
        if (b.t === "choose") expect(b.options.filter((o) => o.right).length, `${key}: a choice needs one right answer`).toBe(1);
        if (b.t === "check") {
          /* An integral's check holds the integrand; its note gives a model answer to test with. */
          const e = b.expected as { kind: string; value?: unknown; constant?: boolean; answer?: string };
          if (e.constant) expect(e.answer, `${key}: an integral check needs a model answer`).toBeTruthy();
          const answer = e.answer ?? (e.kind === "number" || e.kind === "expression" ? String(e.value) : null);
          if (answer) expect(check(answer, b.expected).result, `${key}: its own answer is marked wrong`).toBe("correct");
        }
      });
    });
  }
});
