/**
 * An answer that ran out of room, and going on with it.
 *
 * It stops wherever the allowance does, often inside a word ("the second part
 * (wa iyy"). So it is taken back to the end of its last sentence, and the rest
 * is written from there into the same answer.
 */

/** The answer up to its last whole sentence. A line break after it is kept,
 *  so what follows knows it starts a new paragraph. */
export function cutBack(text: string): string {
  let end = 0;
  for (const m of text.matchAll(/[.!?؟](?:\*{1,2}|["”»)])*(?:\s?\[\d{1,2}\])*(?:\*{1,2})?(?=\s|$)|[^\s](?=\n)/g)) {
    // "1." opens an item, it does not end a sentence.
    if (/(?:^|\n)\s*\d{1,2}\.$/.test(text.slice(0, m.index + 1))) continue;
    end = m.index + m[0].length;
  }
  // Nothing whole near the end: better to keep it than to lose half of it.
  if (end < text.length * 0.5) return text.trimEnd();
  const after = text.slice(end).match(/^\s*/)?.[0] ?? "";
  return text.slice(0, end) + (/\n\s*\n/.test(after) ? "\n\n" : after.includes("\n") ? "\n" : "");
}

/** What goes between the answer and the rest of it. */
export function joiner(before: string, next: string): string {
  if (!before || /\s$/.test(before)) return "";
  return /^\s*(?:\n|#{1,6}\s|[-*]\s|\d{1,2}[.)]\s)/.test(next) ? "\n" : " ";
}

/** A model declining to go on, which is not part of anybody's answer. */
export const declined = (next: string): boolean =>
  next.length < 300 && /^\s*(?:I['’]?m sorry|Sorry|I apologi[sz]e|I can(?:no|['’])t)\b/i.test(next);

/** The rest, without any of the answer said over again at its start. */
export function withoutRepeat(before: string, next: string): string {
  const tail = before.trimEnd(), start = next.trimStart();
  for (let n = Math.min(tail.length, start.length, 400); n >= 12; n--) {
    if (tail.endsWith(start.slice(0, n))) return start.slice(n).trimStart();
  }
  return start;
}
