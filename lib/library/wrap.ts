/**
 * Stored Library books (lib/library/text.ts) carry their commentary as HTML.
 * Only a few tags are allowed through, and the reader numbers each commentary
 * word as a .lr-w span, as TimedParas does, so tap-for-meaning works. Pure:
 * used on the server (cleaning) and in the browser (wrapping).
 */

/** The only markup a stored sūrah file may carry; any other tag is dropped. */
const TAG_OK = /^<(\/?)(p|h4|div|span)(?: class="(q|q q-missing|fn)")?>$/;
const unescape = (s: string) =>
  s.replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

/** Wraps each commentary word (not the quoted āyāt or the notes) as a numbered .lr-w span, as TimedParas does. */
export function wrapWords(html: string): { html: string; words: string[] } {
  const words: string[] = [];
  const open: boolean[] = [];           // for each open tag: is it a quote or the notes?
  let inside = 0, out = "";
  for (const tok of html.split(/(<[^>]*>)/)) {
    if (!tok) continue;
    if (tok.startsWith("<")) {
      const m = TAG_OK.exec(tok);
      if (!m) continue;
      if (m[1]) { if (open.pop()) inside--; }
      else { const skip = !!m[3]; open.push(skip); if (skip) inside++; }
      out += tok;
      continue;
    }
    if (inside) { out += tok; continue; }
    out += tok.replace(/\S+/g, (w) => {
      const n = words.length;
      words.push(unescape(w));
      return `<span class="lr-w" data-w="${n}">${w}</span>`;
    });
  }
  return { html: out, words };
}

/** The allowed markup only, words left as they are. */
export function cleanBookHtml(html: string): string {
  return html.split(/(<[^>]*>)/).filter((t) => !t.startsWith("<") || TAG_OK.test(t)).join("");
}

export type Block = { kind: "h4" | "p" | "fn"; html: string };

/** The passage's top-level blocks (heading, paragraph, notes), each with its inner HTML. */
export function splitBlocks(html: string): Block[] {
  const out: Block[] = [];
  let depth = 0, cur: Block | null = null;
  for (const tok of html.split(/(<[^>]*>)/)) {
    if (!tok) continue;
    const m = /^<(\/?)(p|h4|div|span)\b[^>]*>$/.exec(tok);
    if (m) {
      if (m[1]) {
        depth--;
        if (depth === 0) { if (cur) out.push(cur); cur = null; continue; }
      } else {
        depth++;
        if (depth === 1) { cur = { kind: m[2] === "h4" ? "h4" : m[2] === "div" ? "fn" : "p", html: "" }; if (m[2] === "span") cur.html += tok; continue; }
      }
    }
    if (cur) cur.html += tok;
    else if (tok.trim()) out.push({ kind: "p", html: tok });
  }
  if (cur) out.push(cur);
  return out;
}

/** A paragraph for translation: its text with each quoted āyah replaced by ⟦n⟧, and the āyāt in order. */
export function forTranslation(inner: string): { text: string; quotes: string[] } {
  const quotes: string[] = [];
  const text = inner
    .replace(/<span class="q[^"]*">([\s\S]*?)<\/span>/g, (_, q: string) => { quotes.push(unescape(q.replace(/<[^>]+>/g, ""))); return ` ⟦${quotes.length}⟧ `; })
    .replace(/<[^>]+>/g, "");
  return { text: unescape(text).replace(/\s+/g, " ").trim(), quotes };
}

/** Arabic without its vowel marks: each one costs the model a token and tells it little. */
export const unvowelled = (s: string) => s.replace(/[\u064B-\u0652\u0670\u0640]/g, "");

/** Paragraphs grouped into translation requests of about 2,400 characters (vowels not counted): the same for every reader, so the CDN serves repeats. */
export function chunkParas(lengths: number[], budget = 2400, most = 8): [number, number][] {
  const out: [number, number][] = [];
  let a = 0, size = 0;
  lengths.forEach((n, i) => {
    if (i > a && (size + n > budget || i - a >= most)) { out.push([a, i - 1]); a = i; size = 0; }
    size += n;
  });
  if (lengths.length) out.push([a, lengths.length - 1]);
  return out;
}

/** The stored books' section headings, in English. */
const HEADS: Record<string, string> = {
  "مناسبة الآية لما قبلها": "How it follows on from what came before",
  "مناسبة الآيات لما قبلها": "How it follows on from what came before",
  "مناسبة الآيتين لما قبلهما": "How it follows on from what came before",
  "المعنى الإجمالي": "The overall meaning",
  "مناسبة الافتتاح بهذه السورة": "Why the Qurʾān opens with this sūrah",
  "مناسبة الافتتاح بهذه الآية": "Why it opens with this āyah",
  "مناسبة الافتتاح بهاتين الآيتين": "Why it opens with these two āyāt",
  "مناسبة سورة البقرة لسورة الفاتحة": "How al-Baqarah follows on from al-Fātiḥah",
  "بين يدي السورة": "Introducing the sūrah",
  "شرح المفردات": "The words explained",
  "الإيضاح اللغوي والبلاغي": "Language and rhetoric",
  "الفروق المعجمية": "Shades of meaning between similar words",
  "الفوائد العلمية واللطائف": "Points of knowledge and subtleties",
  "الفوائد التربوية": "Lessons for the soul",
  "غريب الكلمات": "Uncommon words",
  "تفسير الآيات": "Explanation of the āyāt",
  "تفسير الآيتين": "Explanation of the two āyāt",
  "تفسير الآية": "Explanation of the āyah",
  "بلاغة الآيات": "Rhetoric of the āyāt",
  "بلاغة الآيتين": "Rhetoric of the two āyāt",
  "بلاغة الآية": "Rhetoric of the āyah",
  "مشكل الإعراب": "Difficult points of grammar",
  "القراءات ذات الأثر في التفسير": "Readings that bear on the meaning",
  "مقاصد السورة": "The aims of the sūrah",
  "أسماء السورة": "Names of the sūrah",
  "بيان المكي والمدني": "Makkan or Madinan",
  "موضوعات السورة": "Topics of the sūrah",
  "فضائل السورة وخصائصها": "Virtues and features of the sūrah",
};
export function headingInEnglish(inner: string): string | null {
  const t = unescape(inner.replace(/<[^>]+>/g, "")).replace(/[\u064B-\u065F\u0670\u0640:：]/g, "").replace(/\s+/g, " ").trim();
  return HEADS[t] ?? null;
}

/** What the model puts into English: every paragraph, and the headings that have no English of their own above. */
export const needsEnglish = (b: Block) => b.kind === "p" || (b.kind === "h4" && headingInEnglish(b.html) === null);
