/**
 * Qurʾān overviews: the reader's own picture of each sūrah, in Mushaf order,
 * and the themes and stories that run across sūrahs.
 *
 * The overview is deliberately small. Its essential part is the central
 * objective, a few themes, the basic divisions and the key āyāt, and it
 * counts as done once the objective and one theme are written: about five
 * minutes after studying a short sūrah. Everything else (context, links to
 * other sūrahs, reflections) is optional depth added later.
 */

import { ayahCount } from "@/lib/quran-meta";

export interface Division { from: number; to: number; label: string }
export interface KeyAyah { ayah: number; note: string; topicId?: string | null }
export interface Connection { surah: number; note: string }
export interface SurahFields {
  objective?: string;
  structure?: Division[];
  keyAyat?: KeyAyah[];
  context?: string;
  connections?: Connection[];
  reflections?: string;
  sources?: string;
}

export interface Passage { surah: number; from: number; to: number; emphasis: string }

export class QuranInputError extends Error { readonly code = "INVALID"; }

/** "2:153" → { surah: 2, ayah: 153 }, or null if it is not a real āyah. */
export function parseVerseRef(s: string): { surah: number; ayah: number } | null {
  const m = /^\s*(\d{1,3})\s*[:.]\s*(\d{1,3})\s*$/.exec(s);
  if (!m) return null;
  const surah = Number(m[1]), ayah = Number(m[2]);
  if (surah < 1 || surah > 114 || ayah < 1 || ayah > ayahCount(surah)) return null;
  return { surah, ayah };
}

/** The essential overview is in: an objective and at least one theme. */
export function overviewDone(f: SurahFields | null | undefined, themeCount: number): boolean {
  return !!f?.objective?.trim() && themeCount > 0;
}

const int = (v: unknown) => (typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN);
const str = (v: unknown, max: number, what: string) => {
  if (v == null) return "";
  if (typeof v !== "string") throw new QuranInputError(`${what} must be text.`);
  if (v.length > max) throw new QuranInputError(`${what} is too long.`);
  return v.trim();
};

/** Divisions of a sūrah: in range, each from ≤ to, sorted, never overlapping. Gaps are allowed. */
export function readStructure(surah: number, raw: unknown): Division[] {
  if (raw == null) return [];
  if (!Array.isArray(raw) || raw.length > 60) throw new QuranInputError("The divisions must be a short list.");
  const n = ayahCount(surah);
  const rows = raw.map((r, i) => {
    const o = (r ?? {}) as Record<string, unknown>;
    const from = int(o.from), to = int(o.to ?? o.from);
    if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to > n || from > to) {
      throw new QuranInputError(`Division ${i + 1} must run between āyāt 1 and ${n}.`);
    }
    return { from, to, label: str(o.label, 300, `Division ${i + 1}`) };
  }).sort((a, b) => a.from - b.from);
  for (let i = 1; i < rows.length; i++) {
    if (rows[i].from <= rows[i - 1].to) throw new QuranInputError(`Divisions ${rows[i - 1].from}–${rows[i - 1].to} and ${rows[i].from}–${rows[i].to} overlap.`);
  }
  return rows;
}

export function readKeyAyat(surah: number, raw: unknown): KeyAyah[] {
  if (raw == null) return [];
  if (!Array.isArray(raw) || raw.length > 40) throw new QuranInputError("The key āyāt must be a short list.");
  const n = ayahCount(surah);
  const seen = new Set<number>();
  const out: KeyAyah[] = [];
  for (const [i, r] of raw.entries()) {
    const o = (r ?? {}) as Record<string, unknown>;
    const ayah = int(o.ayah);
    if (!Number.isInteger(ayah) || ayah < 1 || ayah > n) throw new QuranInputError(`Key āyah ${i + 1} must be from 1 to ${n}.`);
    if (seen.has(ayah)) continue;
    seen.add(ayah);
    out.push({ ayah, note: str(o.note, 600, `Key āyah ${i + 1}’s note`), topicId: typeof o.topicId === "string" ? o.topicId : null });
  }
  return out.sort((a, b) => a.ayah - b.ayah);
}

export function readConnections(raw: unknown): Connection[] {
  if (raw == null) return [];
  if (!Array.isArray(raw) || raw.length > 30) throw new QuranInputError("The connections must be a short list.");
  return raw.map((r, i) => {
    const o = (r ?? {}) as Record<string, unknown>;
    const surah = int(o.surah);
    if (!Number.isInteger(surah) || surah < 1 || surah > 114) throw new QuranInputError(`Connection ${i + 1} needs a sūrah.`);
    return { surah, note: str(o.note, 600, `Connection ${i + 1}`) };
  });
}

export function readPassages(raw: unknown): Passage[] {
  if (raw == null) return [];
  if (!Array.isArray(raw) || raw.length > 40) throw new QuranInputError("The passages must be a short list.");
  return raw.map((r, i) => {
    const o = (r ?? {}) as Record<string, unknown>;
    const surah = int(o.surah), from = int(o.from), to = int(o.to ?? o.from);
    if (!Number.isInteger(surah) || surah < 1 || surah > 114) throw new QuranInputError(`Passage ${i + 1} needs a sūrah.`);
    const n = ayahCount(surah);
    if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to > n || from > to) {
      throw new QuranInputError(`Passage ${i + 1} must run between āyāt 1 and ${n} of sūrah ${surah}.`);
    }
    return { surah, from, to, emphasis: str(o.emphasis, 1000, `Passage ${i + 1}’s note`) };
  }).sort((a, b) => a.surah - b.surah || a.from - b.from);
}

/** One of a list, the same all day and a different one the next. */
export function ofTheDay<T>(items: T[], salt: string, now = Date.now()): T | null {
  if (!items.length) return null;
  const day = Math.floor(now / 86_400_000);
  let h = day;
  for (const ch of salt) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return items[h % items.length];
}

/** "2:153", "2:153–157". */
export function rangeLabel(surah: number, from: number, to: number): string {
  return from === to ? `${surah}:${from}` : `${surah}:${from}–${to}`;
}
