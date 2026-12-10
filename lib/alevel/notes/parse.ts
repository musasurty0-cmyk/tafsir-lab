/**
 * Notes are written in a small markdown, turned into blocks on the server
 * with their text already rendered to HTML (KaTeX for maths and chemical
 * equations), so the page ships no maths library.
 *
 *   ### Heading             paragraphs, - lists, 1. lists, | tables |
 *   **bold**  _italic_  `code`  $x^2$  $\ce{H2O}$   $$ display maths $$
 *
 *   :::tip Title            boxes: tip, exam, mistake, key, example, remember
 *   …
 *   :::
 *   :::widget name {"json": "props"}     an interactive, from the widget registry
 *   caption
 *   :::
 *   :::check {"kind":"number","value":2.5,"sf":2}   a typed answer, checked by lib/alevel/check
 *                           (an integral: value is the integrand, constant: true, and "answer" a model answer)
 *   question
 *   ---
 *   explanation
 *   :::
 *   :::choose               [x] right  [ ] wrong, then --- and the explanation
 *   :::steps Title          steps separated by a line of +++
 *
 * The text is ours (written in this repo), so the HTML is trusted.
 */

import katex from "katex";
import "katex/contrib/mhchem";
import type { Expected } from "@/lib/alevel/check";

export type BoxKind = "tip" | "exam" | "mistake" | "key" | "example" | "remember";
export type Block =
  | { t: "p"; html: string }
  | { t: "h"; html: string }
  | { t: "ul" | "ol"; items: string[] }
  | { t: "math"; html: string }
  | { t: "table"; head: string[]; rows: string[][] }
  | { t: "box"; kind: BoxKind; title: string | null; body: Block[] }
  | { t: "widget"; name: string; props: Record<string, unknown>; caption: string | null }
  | { t: "check"; expected: Expected; question: Block[]; explain: Block[] }
  | { t: "choose"; question: Block[]; options: { html: string; right: boolean }[]; explain: Block[] }
  | { t: "steps"; title: string | null; steps: Block[][] };

const BOXES = new Set<BoxKind>(["tip", "exam", "mistake", "key", "example", "remember"]);

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function tex(src: string, display: boolean): string {
  try { return katex.renderToString(src, { displayMode: display, throwOnError: true, strict: "ignore", output: "html" }); }
  catch (e) { return `<code class="ax-texerr" title="${esc(String((e as Error).message))}">${esc(src)}</code>`; }
}

/** Inline text: maths first (so * and _ inside it are left alone), then emphasis and code. */
export function inline(s: string): string {
  const parts: string[] = [];
  let rest = s;
  const re = /(?<!\\)\$([^$]+?)(?<!\\)\$/;
  for (;;) {
    const m = re.exec(rest);
    if (!m) { parts.push(text(rest)); break; }
    parts.push(text(rest.slice(0, m.index)));
    parts.push(tex(m[1], false));
    rest = rest.slice(m.index + m[0].length);
  }
  return parts.join("");
}
function text(s: string): string {
  return esc(s.replace(/\\\$/g, "$"))
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>")
    .replace(/(^|[\s(])_([^_]+)_(?=[\s.,;:!?)]|$)/g, "$1<i>$2</i>")
    .replace(/ -- /g, " – ");
}

/** Split on a separator line, outside nothing (fences don't nest). */
function split(lines: string[], sep: string): string[][] {
  const out: string[][] = [[]];
  for (const l of lines) { if (l.trim() === sep) out.push([]); else out[out.length - 1].push(l); }
  return out;
}

function json(s: string, where: string): Record<string, unknown> {
  if (!s.trim()) return {};
  try { return JSON.parse(s); } catch { throw new Error(`Bad JSON in ${where}: ${s}`); }
}

export function parse(src: string): Block[] {
  const lines = src.replace(/\r/g, "").split("\n");
  const out: Block[] = [];
  let para: string[] = [];
  const flush = () => { if (para.length) { out.push({ t: "p", html: inline(para.join(" ")) }); para = []; } };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const tr = line.trim();
    if (!tr) { flush(); continue; }
    /* A fenced block. */
    const f = /^:::(\w+)\s*(.*)$/.exec(tr);
    if (f) {
      flush();
      const body: string[] = [];
      let j = i + 1;
      while (j < lines.length && lines[j].trim() !== ":::") body.push(lines[j++]);
      if (j >= lines.length) throw new Error(`Unclosed :::${f[1]} at line ${i + 1}`);
      i = j;
      const [kind, rest] = [f[1], f[2]];
      if (BOXES.has(kind as BoxKind)) out.push({ t: "box", kind: kind as BoxKind, title: rest ? inline(rest) : null, body: parse(body.join("\n")) });
      else if (kind === "widget") {
        const m = /^([\w-]+)\s*(.*)$/.exec(rest);
        if (!m) throw new Error(`Widget without a name at line ${i + 1}`);
        out.push({ t: "widget", name: m[1], props: json(m[2], `widget ${m[1]}`), caption: body.join(" ").trim() ? inline(body.join(" ").trim()) : null });
      } else if (kind === "check") {
        const [q, ex = []] = split(body, "---");
        out.push({ t: "check", expected: json(rest, "check") as unknown as Expected, question: parse(q.join("\n")), explain: parse(ex.join("\n")) });
      } else if (kind === "choose") {
        const [q, ex = []] = split(body, "---");
        const opts = q.filter((l) => /^\s*\[[x ]\]/.test(l)).map((l) => ({ right: /^\s*\[x\]/.test(l), html: inline(l.replace(/^\s*\[[x ]\]\s*/, "")) }));
        out.push({ t: "choose", question: parse(q.filter((l) => !/^\s*\[[x ]\]/.test(l)).join("\n")), options: opts, explain: parse(ex.join("\n")) });
      } else if (kind === "steps") out.push({ t: "steps", title: rest ? inline(rest) : null, steps: split(body, "+++").map((s) => parse(s.join("\n"))) });
      else throw new Error(`Unknown block :::${kind} at line ${i + 1}`);
      continue;
    }
    /* Display maths, one line or several. */
    if (tr.startsWith("$$")) {
      flush();
      let buf = tr.slice(2);
      let j = i;
      while (!buf.trimEnd().endsWith("$$") && j + 1 < lines.length) buf += "\n" + lines[++j];
      i = j;
      out.push({ t: "math", html: tex(buf.trimEnd().replace(/\$\$$/, ""), true) });
      continue;
    }
    if (tr.startsWith("### ")) { flush(); out.push({ t: "h", html: inline(tr.slice(4)) }); continue; }
    if (/^[-*] /.test(tr) || /^\d+\. /.test(tr)) {
      flush();
      const ordered = /^\d+\. /.test(tr);
      const items: string[] = [];
      let j = i;
      while (j < lines.length && (ordered ? /^\s*\d+\. /.test(lines[j]) : /^\s*[-*] /.test(lines[j]))) {
        let item = lines[j].trim().replace(ordered ? /^\d+\. / : /^[-*] /, "");
        /* Continuation lines, indented. */
        while (j + 1 < lines.length && /^\s{2,}\S/.test(lines[j + 1]) && !/^\s*([-*]|\d+\.) /.test(lines[j + 1])) item += " " + lines[++j].trim();
        items.push(inline(item));
        j++;
      }
      i = j - 1;
      out.push({ t: ordered ? "ol" : "ul", items });
      continue;
    }
    if (tr.startsWith("|")) {
      flush();
      const rows: string[][] = [];
      let j = i;
      while (j < lines.length && lines[j].trim().startsWith("|")) {
        const cells = lines[j].trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
        if (!cells.every((c) => /^:?-{2,}:?$/.test(c))) rows.push(cells.map(inline));
        j++;
      }
      i = j - 1;
      out.push({ t: "table", head: rows[0] ?? [], rows: rows.slice(1) });
      continue;
    }
    para.push(tr);
  }
  flush();
  return out;
}
