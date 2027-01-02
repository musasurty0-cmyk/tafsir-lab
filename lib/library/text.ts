/**
 * A sūrah of a Library book, as the reader shows it: the āyāt grouped as
 * the commentary groups them, each group with its commentary once.
 *
 * Server-only. The commentary comes from the spa5k/tafsir_api sūrah file
 * (jsDelivr, else GitHub); the āyāt in the qpc_hafs text the King Fahd face
 * is built for. Nothing touches the database: the route caches the result on
 * the CDN, and the text never changes.
 *
 * Grouping. al-Saʿdī comments on a passage and the dataset repeats that
 * passage's text on every āyah in it; Jalālayn leaves a few āyāt out (their
 * gloss sits with the āyah before). So consecutive āyāt with the same text,
 * or none, form one group.
 */

import { fetchQpcSurah } from "@/lib/quran-api";
import { ayahCount } from "@/lib/quran-meta";
import type { Book } from "@/lib/library/books";
import { cleanBookHtml } from "@/lib/library/wrap";

const CDN = "https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir";
const RAW = "https://raw.githubusercontent.com/spa5k/tafsir_api/main/tafsir";

export interface LibraryGroup {
  /** First and last āyah of the group. */
  from: number;
  to:   number;
  /** The commentary, as paragraphs of plain text. Empty from the server for a stored book; the reader fills it from `html`. */
  paras: string[];
  /** Stored books: the commentary as HTML (headings, quoted āyāt, reference notes). The reader wraps its words (lib/library/wrap.ts). */
  html?: string;
}

export interface LibrarySurah {
  surah:  number;
  /** qpc_hafs text per āyah, 1-based (index 0 unused). */
  ayat:   string[];
  groups: LibraryGroup[];
  /** A long sūrah of a stored book comes a part at a time: all the parts, and which one this is. */
  parts?: LibraryPart[];
  part?:  number;
}

async function sourceFile(edition: string, surah: number): Promise<{ ayah: number; text: string }[]> {
  for (const base of [CDN, RAW]) {
    const res = await fetch(`${base}/${edition}/${surah}.json`, { next: { revalidate: 60 * 60 * 24 * 30 } });
    if (!res.ok) continue;
    const data = await res.json() as unknown;
    const list = Array.isArray(data) ? data : (data as { ayahs?: unknown[] })?.ayahs;
    if (!Array.isArray(list)) throw new Error("Unexpected sūrah payload");
    return list.map((it, i) => {
      const o = it as { ayah?: number; text?: string };
      return { ayah: typeof o.ayah === "number" ? o.ayah : i + 1, text: String(o.text ?? "") };
    });
  }
  throw new Error(`No text for ${edition} ${surah}`);
}

/** Hard-wrapped lines joined; blank lines are paragraph breaks. */
function paragraphs(text: string): string[] {
  return text
    .replace(/\r/g, "")
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s*\n\s*/g, " ").replace(/\s{2,}/g, " ").trim())
    .filter(Boolean);
}

// ── Stored books: our own edition in R2 ──────────────────────────────────

/** The realtime worker that serves R2's public/ folder. Dev has no local copy of R2, so it reads production too. */
const MEDIA = (() => {
  const h = process.env.NEXT_PUBLIC_PARTYKIT_HOST;
  return `https://${h && !/^(localhost|127\.0\.0\.1)(:|$)/.test(h) ? h : "tafsir-lab-realtime.tafsir-lab.workers.dev"}/media/library`;
})();

type StoredGroup = { from: number; to: number; html: string };
/** Āyāt from..to: one helping of a long sūrah. */
export interface LibraryPart { from: number; to: number }
type StoredFile = { groups: StoredGroup[]; parts: LibraryPart[] | null };
const storedCache = new Map<string, Promise<StoredFile>>();

/**
 * A stored book's file from R2, its markup cleaned, kept in memory a while
 * (al-Baqarah is too big for the fetch cache). Only the allowed tags travel; the
 * browser numbers the words (lib/library/wrap.ts). A book whose long sūrahs would
 * be too much to send or to lay out keeps them in parts: NNN.json then only lists
 * them, and each is NNN-PP.json.
 */
function storedFile(id: string, name: string): Promise<StoredFile> {
  const k = `${id}/${name}`;
  let p = storedCache.get(k);
  if (!p) {
    p = fetch(`${MEDIA}/${id}/text/${name}.json`, { cache: "no-store", signal: AbortSignal.timeout(15000) })
      .then(async (res) => {
        if (!res.ok) throw new Error(`No text for ${k} (${res.status})`);
        const data = await res.json() as { groups?: StoredGroup[]; parts?: LibraryPart[] };
        // «-1قوله» was printed «1- قوله»
        return {
          parts: data.parts ?? null,
          groups: (data.groups ?? []).map((g) => ({ from: g.from, to: g.to, html: cleanBookHtml(String(g.html ?? "")).replace(/<p>-(\d{1,3})\s*/g, "<p>$1- ") })),
        };
      });
    p.catch(() => storedCache.delete(k));
    if (storedCache.size >= 24) storedCache.delete(storedCache.keys().next().value!);
    storedCache.set(k, p);
  }
  return p;
}
const surahFile = (surah: number) => String(surah).padStart(3, "0");
const partFile = (surah: number, part: number) => `${surahFile(surah)}-${String(part + 1).padStart(2, "0")}`;

/** The passage of a stored book that starts at āyah `from`. */
export async function storedGroup(id: string, surah: number, from: number): Promise<StoredGroup | null> {
  let f = await storedFile(id, surahFile(surah));
  if (f.parts) {
    const p = partOf(f.parts, from);
    f = await storedFile(id, partFile(surah, p));
  }
  return f.groups.find((g) => g.from === from) ?? null;
}

/** Which part an āyah is in (the last one that starts at or before it). */
export function partOf(parts: LibraryPart[], ayah: number): number {
  let p = 0;
  parts.forEach((x, i) => { if (x.from <= ayah) p = i; });
  return p;
}

async function storedSurah(id: string, surah: number, part: number): Promise<LibrarySurah> {
  const [whole, qpc] = await Promise.all([storedFile(id, surahFile(surah)), fetchQpcSurah(surah)]);
  const n = ayahCount(surah);
  const parts = whole.parts, at = parts ? Math.min(Math.max(part, 0), parts.length - 1) : 0;
  const stored = parts ? (await storedFile(id, partFile(surah, at))).groups : whole.groups;
  const first = parts && at > 0 ? parts[at].from : 1;
  const last = parts && at < parts.length - 1 ? parts[at + 1].from - 1 : n;
  const ayat = [""];
  for (let a = 1; a <= n; a++) ayat.push(a >= first && a <= last ? qpc[`${surah}:${a}`] ?? "" : "");

  // In āyah order, clipped to the sūrah; an āyah no group covers is shown on its own.
  const groups: LibraryGroup[] = [];
  let next = first;
  for (const g of [...stored].sort((a, b) => a.from - b.from)) {
    const from = Math.max(g.from, next), to = Math.min(g.to, last);
    if (to < from) continue;
    if (from > next) groups.push({ from: next, to: from - 1, paras: [] });
    groups.push({ from, to, paras: [], html: g.html });
    next = to + 1;
  }
  if (next <= last) groups.push({ from: next, to: last, paras: [] });
  return { surah, ayat, groups, ...(parts && parts.length > 1 ? { parts, part: at } : {}) };
}

/** `part`: which helping of a long sūrah, for a stored book kept in parts. */
export async function librarySurah(book: Book, surah: number, part = 0): Promise<LibrarySurah> {
  if (book.stored) return storedSurah(book.id, surah, part);
  const edition = book.edition;
  const [items, qpc] = await Promise.all([sourceFile(edition, surah), fetchQpcSurah(surah)]);
  const n = ayahCount(surah);
  const textOf = new Map(items.map((it) => [it.ayah, it.text.trim()]));

  const ayat = [""];
  for (let a = 1; a <= n; a++) ayat.push(qpc[`${surah}:${a}`] ?? "");

  const groups: LibraryGroup[] = [];
  let last: { group: LibraryGroup; text: string } | null = null;
  for (let a = 1; a <= n; a++) {
    const text = textOf.get(a) ?? "";
    if (last && (!text || text === last.text)) { last.group.to = a; continue; }
    const group: LibraryGroup = { from: a, to: a, paras: paragraphs(text) };
    groups.push(group);
    last = { group, text };
  }
  return { surah, ayat, groups };
}
