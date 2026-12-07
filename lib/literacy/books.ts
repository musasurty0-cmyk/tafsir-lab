/**
 * The hadith books read in a literacy workspace: Riyāḍ al-Ṣāliḥīn,
 * al-Adab al-Mufrad and Bulūgh al-Marām, in Arabic only.
 *
 * Built once by scripts/build-literacy-data.mts from the freococo/sunnah_dataset
 * (sunnah.com's digital text, CC BY-NC-SA 4.0; see data/hadith/LICENSE.md),
 * keeping only the Arabic, the Arabic chapter titles, the numbering and the
 * gradings with who graded them. The text is never generated or edited here.
 *
 * Server only: each file is a few megabytes, read from disk once and kept.
 * The paths are written out in full so the deployment's file tracing ships
 * them, as app/api/surah-info does with its data file.
 */

import { readFileSync } from "node:fs";
import path from "node:path";

export const BOOK_IDS = ["riyad", "adab", "bulugh"] as const;
export type BookId = (typeof BOOK_IDS)[number];

export interface Grade { grade: string; by: string }
export interface BookHadith {
  /** sunnah.com's number in the collection: the stable key, "riyad:12". */
  id: number;
  /** Position in its kitāb, as the edition numbers it. */
  n: number;
  /** The chain of narrators, as the edition separates it (may be empty). */
  sanad: string;
  /** The words of the hadith itself: what is memorised. */
  matn: string;
  grades: Grade[];
  url: string;
}
export interface BookChapter { n: number; ar: string; hadith: BookHadith[] }
export interface BookPart { n: number; ar: string; chapters: BookChapter[] }
export interface BookFile {
  id: BookId;
  title: string;
  titleAr: string;
  provenance: { work: string; edition: string; dataset: string; licence: string; retrieved: string; kept: string };
  books: BookPart[];
}

const cache = new Map<BookId, BookFile>();

function read(id: BookId): BookFile {
  const file =
    id === "riyad" ? path.join(process.cwd(), "data", "hadith", "riyad.json")
    : id === "adab" ? path.join(process.cwd(), "data", "hadith", "adab.json")
    : path.join(process.cwd(), "data", "hadith", "bulugh.json");
  return JSON.parse(readFileSync(file, "utf8")) as BookFile;
}

export function isBookId(s: string): s is BookId {
  return (BOOK_IDS as readonly string[]).includes(s);
}

export function loadBook(id: BookId): BookFile {
  let b = cache.get(id);
  if (!b) { b = read(id); cache.set(id, b); }
  return b;
}

export interface Located { hadith: BookHadith; part: BookPart; chapter: BookChapter; index: number }

const flat = new Map<BookId, Located[]>();

/** Every hadith of a book in reading order, with where it sits. */
export function inOrder(id: BookId): Located[] {
  let list = flat.get(id);
  if (!list) {
    list = [];
    for (const part of loadBook(id).books) for (const chapter of part.chapters) for (const hadith of chapter.hadith) {
      list.push({ hadith, part, chapter, index: list.length });
    }
    flat.set(id, list);
  }
  return list;
}

export function locate(id: BookId, hadithId: number): Located | null {
  return inOrder(id).find((x) => x.hadith.id === hadithId) ?? null;
}

export const chapterKey = (part: number, chapter: number) => `${part}.${chapter}`;

export function chapterByKey(id: BookId, key: string): { part: BookPart; chapter: BookChapter } | null {
  const [p, c] = key.split(".").map(Number);
  const part = loadBook(id).books.find((b) => b.n === p);
  const chapter = part?.chapters.find((x) => x.n === c);
  return part && chapter ? { part, chapter } : null;
}

/** "Ṣaḥīḥ (al-Albānī)", or "" when the edition gives no grading. */
export function gradeLine(g: Grade[]): string {
  return g.map((x) => (x.by ? `${x.grade} (${x.by})` : x.grade)).join("; ");
}
