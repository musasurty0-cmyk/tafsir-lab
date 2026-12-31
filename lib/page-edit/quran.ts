/** The Qurʾān for editing a page: its letters to search, and what a card says. */
import { plainTranslation, verseArabic } from "@/lib/quran-text";
import { indexQuran, type QuranIndex } from "./find-verses";
import type { PageEdit, Run } from "./edit";

const API = "https://api.quran.com/api/v4";
const KEEP = { next: { revalidate: 30 * 86_400 } };

let index: Promise<QuranIndex> | null = null;
/** Read once for the life of the server. A failure is not kept. */
export function quranIndex(): Promise<QuranIndex> {
  index ??= (async () => {
    const res = await fetch(`${API}/quran/verses/imlaei`, { ...KEEP, signal: AbortSignal.timeout(15_000) });
    if (!res.ok) throw new Error(`quran text ${res.status}`);
    const { verses } = await res.json() as { verses: { verse_key: string; text_imlaei: string }[] };
    if (verses?.length !== 6236) throw new Error("quran text incomplete");
    return indexQuran(verses.map((v) => ({ key: v.verse_key, text: v.text_imlaei })));
  })().catch((err) => { index = null; throw err; });
  return index;
}

export async function cardRows(runs: Run[]): Promise<PageEdit["rows"]> {
  const want = new Set(runs.flatMap((r) => Array.from({ length: r.to - r.from + 1 }, (_, i) => `${r.surah}:${r.from + i}`)));
  const surahs = [...new Set(runs.map((r) => r.surah))];
  const rows: PageEdit["rows"] = {};
  const one = async (surah: number) => {
    const res = await fetch(`${API}/verses/by_chapter/${surah}?translations=20&fields=text_qpc_hafs&per_page=286`,
      { ...KEEP, signal: AbortSignal.timeout(10_000) });
    if (!res.ok) return;
    const { verses } = await res.json() as { verses?: { verse_key: string; text_qpc_hafs?: string; translations?: { text: string }[] }[] };
    for (const v of verses ?? []) {
      if (want.has(v.verse_key) && v.text_qpc_hafs) rows[v.verse_key] = { ar: verseArabic(v), en: plainTranslation(v.translations?.[0]?.text) };
    }
  };
  // Eight at a time. One that fails leaves its cards to look themselves up.
  for (let i = 0; i < surahs.length; i += 8) await Promise.allSettled(surahs.slice(i, i + 8).map(one));
  return rows;
}
