/**
 * How much each person has written on a shared page, by the names its lines
 * carry (lib/collab/authorship). Counts and nothing else: what was written is
 * never read out to an organiser.
 */
import { parseBy } from "@/lib/collab/authorship";

/** User id → words in the lines they wrote in. A line two people wrote counts
 *  for both, since it cannot be known whose word is whose. A heading that asks
 *  a question is the prompt and not an answer. */
export function wordsBy(doc: unknown): Map<string, number> {
  const out = new Map<string, number>();
  const textOf = (n: { text?: string; content?: unknown[] }): string =>
    n.text ?? (n.content ?? []).map((c) => textOf((c ?? {}) as { text?: string; content?: unknown[] })).join(" ");
  const walk = (node: unknown) => {
    if (!node || typeof node !== "object") return;
    const n = node as { type?: string; attrs?: { by?: unknown }; content?: unknown[] };
    const { people } = parseBy(n.attrs?.by);
    if (people.length) {
      const text = textOf(n);
      if (n.type === "heading" && text.trim().endsWith("?")) return;
      const words = text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
      if (words) for (const id of new Set(people.map((p) => p.id))) out.set(id, (out.get(id) ?? 0) + words);
      return;
    }
    (n.content ?? []).forEach(walk);
  };
  walk(doc);
  return out;
}
