/**
 * The texts the literacy workspace teaches, by stable reference.
 *
 *   nawawi:<n>     an-Nawawī's Forty (data/nawawi-40.json, via lib/hadith)
 *   adhkar:<id>    the morning and evening adhkār of Ḥiṣn al-Muslim (lib/adhkar)
 *
 * The texts come only from those vendored sources, never from a model. The
 * reader's own words (their meaning) live on their LitItem, separately.
 */

import { HADITHS, getHadith, COLLECTION_ENGLISH } from "@/lib/hadith";
import { ADHKAR } from "@/lib/adhkar";
import type { LitSubject } from "./levels";
import { isBookId, locate, chapterByKey, gradeLine, type BookId } from "./books";
import { hisnChapter, parseHisnRef } from "./hisn";

export type Collection = "nawawi" | "adhkar";

export interface Text {
  ref: string;
  subject: LitSubject;
  /** Position in its collection, for ordering and "Recite Nawawī 12". */
  n: number;
  /** A short English label: the app's own navigation title, not a translation. */
  title: string;
  arabic: string;
  /** A translation from the named source, when the source has one. */
  english: string | null;
  /** Where the text comes from, as a line under it. */
  source: string;
  /** The same text on a reference site, to read more. */
  link: string | null;
  /** Morning, evening or both, for adhkār. */
  when?: "morning" | "evening" | "both";
  /** How many times it is said, for adhkār. */
  count?: number;
  /** For the hadith books: the chain of narrators, shown smaller above the words. */
  sanad?: string;
  /** For the hadith books: the chapter (bāb) it sits in, in Arabic. */
  chapter?: string;
  /** For the hadith books: the grading and who gave it, as the edition records it. */
  grade?: string;
}

export const BOOK_TITLES: Record<BookId, string> = {
  riyad: "Riyāḍ al-Ṣāliḥīn", adab: "al-Adab al-Mufrad", bulugh: "Bulūgh al-Marām",
};

/** A hadith from one of the books. Its "title" is the chapter, until the reader names its topic. */
function bookText(book: BookId, id: number): Text | null {
  const at = locate(book, id);
  if (!at) return null;
  const h = at.hadith;
  return {
    ref: `${book}:${id}`, subject: "hadith", n: h.n,
    title: at.chapter.ar, arabic: h.matn || h.sanad, english: null,
    source: `${BOOK_TITLES[book]}, ${h.n}`, link: h.url || null,
    sanad: h.sanad, chapter: at.chapter.ar, grade: gradeLine(h.grades),
  };
}

/** The texts of one chapter of a book, in order. */
export function chapterTexts(book: BookId, key: string): Text[] {
  const c = chapterByKey(book, key);
  if (!c) return [];
  return c.chapter.hadith.map((h) => bookText(book, h.id)!).filter(Boolean);
}

export const COLLECTIONS: Record<Collection, { title: string; subject: LitSubject; size: number }> = {
  nawawi: { title: "an-Nawawī’s Forty", subject: "hadith", size: HADITHS.length },
  adhkar: { title: "Morning and evening adhkār", subject: "dua", size: ADHKAR.length },
};

function nawawi(n: number): Text | null {
  const h = getHadith(n);
  if (!h) return null;
  return {
    ref: `nawawi:${n}`, subject: "hadith", n, title: h.title,
    arabic: h.arabic, english: h.english,
    source: `${COLLECTION_ENGLISH}, ${n}`,
    link: `https://sunnah.com/nawawi40:${n}`,
  };
}

function adhkar(i: number): Text | null {
  const d = ADHKAR[i];
  if (!d) return null;
  const firstEn = d.en.split(/(?<=[.!?])\s/)[0];
  return {
    ref: `adhkar:${d.id}`, subject: "dua", n: i + 1,
    title: d.title ?? (firstEn.length > 70 ? firstEn.slice(0, 68).trimEnd() + "…" : firstEn),
    arabic: d.parts.map((p) => p.ar).join(" "),
    english: d.en,
    source: `Ḥiṣn al-Muslim, the morning and evening adhkār · ${d.source}`,
    link: null,
    when: d.when, count: d.count,
  };
}

export function collectionTexts(c: Collection): Text[] {
  if (c === "nawawi") return HADITHS.map((_, i) => nawawi(i + 1)!).filter(Boolean);
  return ADHKAR.map((_, i) => adhkar(i)!).filter(Boolean);
}

/* Ḥiṣn al-Muslim is read from hisnmuslim.com when needed (lib/literacy/hisn)
   and held here for the life of the server process; textFor answers from
   this, so call primeRefs (or textForAsync) first. Nothing is stored. */
const hisnTexts = new Map<string, Text>();

async function primeChapter(id: number): Promise<Text[]> {
  const ch = await hisnChapter(id);
  if (!ch) return [];
  return ch.items.map((d, i) => {
    const t: Text = {
      ref: `hisn:${ch.id}:${d.id}`, subject: "dua", n: i + 1,
      title: ch.titleEn || ch.titleAr, arabic: d.ar, english: d.en || null,
      source: `Ḥiṣn al-Muslim, ${ch.titleEn || ch.titleAr} (hisnmuslim.com)`, link: null,
      count: d.repeat, chapter: ch.titleAr,
    };
    hisnTexts.set(t.ref, t);
    return t;
  });
}

/** Make textFor able to answer for these refs (fetches any Ḥiṣn occasions they need). */
export async function primeRefs(refs: string[]): Promise<void> {
  const need = new Set<number>();
  for (const r of refs) { const h = parseHisnRef(r); if (h && !hisnTexts.has(r)) need.add(h.chapter); }
  await Promise.all([...need].map((c) => primeChapter(c).catch(() => [])));
}

export async function textForAsync(ref: string): Promise<Text | null> {
  await primeRefs([ref]);
  return textFor(ref);
}

/** One occasion of Ḥiṣn al-Muslim, as texts. Throws HisnUnavailable if the feed cannot be reached. */
export async function hisnTextsFor(chapter: number): Promise<Text[]> {
  return primeChapter(chapter);
}

export function textFor(ref: string): Text | null {
  const [col, key] = ref.split(":");
  if (col === "hisn") return hisnTexts.get(ref) ?? null;
  if (isBookId(col)) return bookText(col, Number(key));
  if (col === "nawawi") return nawawi(Number(key));
  if (col === "adhkar") { const i = ADHKAR.findIndex((d) => d.id === key); return i < 0 ? null : adhkar(i); }
  return null;
}

export function collectionOf(ref: string): Collection | null {
  const col = ref.split(":")[0];
  return col === "nawawi" || col === "adhkar" ? col : null;
}
