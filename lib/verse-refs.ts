/** Verse numbers inside a sentence: "78:18", "2:183-185". */
import { ayahCount } from "@/lib/quran-meta";

export interface VerseRef { surah: number; from: number; to: number; label: string }
export type Piece = string | VerseRef;

/** The most āyāt one number opens. */
const MOST = 10;

/** Only numbers that are really verses: a time, "20:60", is left as text. */
export function splitVerseRefs(text: string): Piece[] {
  const out: Piece[] = [];
  let last = 0;
  for (const m of text.matchAll(/(?<![\d:.])(\d{1,3}):(\d{1,3})(?:\s?[-–]\s?(\d{1,3}))?(?![\d:])/g)) {
    const surah = Number(m[1]), from = Number(m[2]), end = Number(m[3] ?? m[2]);
    if (surah < 1 || surah > 114 || from < 1 || end < from || end > ayahCount(surah)) continue;
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push({ surah, from, to: Math.min(end, from + MOST - 1), label: m[0] });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
