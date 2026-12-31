/**
 * What an answer has in it that is worth putting in somebody's notes.
 *
 * Never the answer itself: the owner's rule. An AI's paragraphs in a page of
 * study notes read as though the reader had written them. What does belong is
 * what the answer stood on, each as the card the app already has for it: an
 * āyah as an āyah card, a tafsīr as a tafsīr card, a passage from another book
 * as a card that names the book. An answer with none of these offers nothing.
 */
import type { Turn } from "@/lib/lab-chat";
import { citedRuns } from "@/lib/page-edit/find-verses";
import { runLabel, type Json, type Run } from "@/lib/page-edit/edit";

export type Piece =
  | { kind: "ayah"; id: string; label: string; run: Run }
  | { kind: "tafsir"; id: string; label: string; verseKey: string; slug: string; name: string }
  | { kind: "book"; id: string; label: string; under: string; name: string; text: string; language: string; url: string };

const within = (a: Run, b: Run) => a.surah === b.surah && a.from >= b.from && a.to <= b.to;

export function piecesOf(turn: Turn): Piece[] {
  if (!turn.text) return [];
  const used = turn.cites.filter((c) => turn.text.includes(`[${c.n}]`));

  const runs: Run[] = [];
  const told = [turn.question, turn.text, ...used.map((c) => c.verseKey)].flatMap(citedRuns);
  for (const r of told) {
    if (runs.some((x) => within(r, x))) continue;
    // A longer stretch takes the place of the parts of it already listed.
    const at = runs.findIndex((x) => within(x, r));
    const rest = runs.filter((x) => !within(x, r));
    rest.splice(at < 0 ? rest.length : Math.min(at, rest.length), 0, r);
    runs.splice(0, runs.length, ...rest);
  }

  const out: Piece[] = runs.map((run) => ({ kind: "ayah", id: `ayah:${runLabel(run)}`, label: runLabel(run), run }));
  for (const c of used) {
    if (!c.text) continue;                       // their own note is in their notes
    if (c.slug && c.verseKey) {
      out.push({ kind: "tafsir", id: `tafsir:${c.slug}:${c.verseKey}`, label: c.sourceName, verseKey: c.verseKey, slug: c.slug, name: c.sourceName });
    } else if (c.book) {
      const under = [c.author, c.at].filter(Boolean).join(", ");
      out.push({
        kind: "book", id: `book:${c.n}`, label: c.book, under, name: [c.book, under].filter(Boolean).join(", "),
        text: whole(c.quote ?? c.text), language: c.language ?? "ar", url: c.url ?? "",
      });
    }
  }
  return out.filter((p, i) => out.findIndex((x) => x.id === p.id) === i);
}

/** A long passage arrives cut short with "…": end it at a sentence instead. */
function whole(text: string): string {
  if (!text.endsWith("…")) return text.trim();
  const end = Math.max(text.lastIndexOf("."), text.lastIndexOf("؟"), text.lastIndexOf("\n"));
  return (end > text.length / 2 ? text.slice(0, end + 1) : text).trim();
}

const escaped = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** More āyāt than this under one number stay together on one card. */
const APART = 10;

/** The card, and a line under it so that writing can go on. */
export function pieceNodes(p: Piece): Json[] {
  const line: Json = { type: "paragraph" };
  if (p.kind === "ayah") {
    const { surah, from, to } = p.run;
    const one = (a: number, end: number | null): Json => ({
      type: "ayahBlock",
      // The card looks its own text up. A model's Arabic never gets here.
      attrs: { verseKey: `${surah}:${a}`, surahNumber: surah, ayahNumber: a, endAyah: end, arabicText: "", translationText: "", showTranslation: true },
    });
    if (to - from >= APART) return [one(from, to), line];
    return [...Array.from({ length: to - from + 1 }, (_, i) => one(from + i, null)), line];
  }
  if (p.kind === "tafsir") {
    return [{ type: "tafsirBlock", attrs: { verseKey: p.verseKey, contentHtml: "", sourceName: p.name, sourceSlug: p.slug, partial: false } }, line];
  }
  const rtl = p.language === "ar";
  const html = p.text.split(/\n+/).filter((t) => t.trim())
    .map((t) => `<p${rtl ? ' dir="rtl" lang="ar"' : ""}>${escaped(t.trim())}</p>`).join("");
  return [{ type: "tafsirBlock", attrs: { verseKey: "", contentHtml: html, sourceName: p.name, sourceSlug: "book", partial: true, url: p.url } }, line];
}
