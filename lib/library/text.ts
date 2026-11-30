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

const CDN = "https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir";
const RAW = "https://raw.githubusercontent.com/spa5k/tafsir_api/main/tafsir";

export interface LibraryGroup {
  /** First and last āyah of the group. */
  from: number;
  to:   number;
  /** The commentary, as paragraphs of plain text. */
  paras: string[];
}

export interface LibrarySurah {
  surah:  number;
  /** qpc_hafs text per āyah, 1-based (index 0 unused). */
  ayat:   string[];
  groups: LibraryGroup[];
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

export async function librarySurah(edition: string, surah: number): Promise<LibrarySurah> {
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
