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
