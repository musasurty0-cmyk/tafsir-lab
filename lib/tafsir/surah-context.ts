/**
 * The sūrah a question is about, put in front of the model.
 *
 * Asked for the themes of an-Nabaʾ, it answered with "scattered locusts"
 * (al-Qamar) and "eat and enjoy yourselves" (al-Mursalāt, which ends on the
 * page of the book where an-Nabaʾ begins). Telling it to be careful was not
 * enough: it could not see where one sūrah stopped. So it is given the sūrah.
 */
import { foldArabic } from "@/lib/arabic/parse";
import { plainTranslation } from "@/lib/quran-text";

/** Up to here the whole sūrah fits beside the passages in a model's minute.
 *  It covers most of the last four juzʾ and all of the short sūrahs. */
const WHOLE_SURAH_CHARS = 5000;

export interface SurahContext {
  number: number;
  /** Every verse, numbered, in English. Null for a sūrah too long to include. */
  verses: string | null;
  arabic: Set<string>;
}

/** Letters only: books and the muṣḥaf spell and mark the same words differently. */
const words = (arabic: string) => foldArabic(arabic).split(/[^\u0621-\u064A]+/).filter(Boolean);
/** Runs of three words: long enough not to match by chance. */
function runs(arabic: string): string[] {
  const w = words(arabic);
  return w.slice(2).map((_, i) => `${w[i]} ${w[i + 1]} ${w[i + 2]}`);
}

export function contextFrom(
  number: number, verses: { verse_number: number; text_imlaei_simple: string; translations?: { text: string }[] }[],
): SurahContext {
  const english = verses.map((v) => `${number}:${v.verse_number} ${plainTranslation(v.translations?.[0]?.text)}`).join("\n");
  return {
    number,
    verses: english.length <= WHOLE_SURAH_CHARS ? english : null,
    // By verse, so a run never crosses from one into the next.
    arabic: new Set(verses.flatMap((v) => runs(v.text_imlaei_simple))),
  };
}

export async function surahContext(number: number): Promise<SurahContext | null> {
  try {
    const res = await fetch(
      `https://api.quran.com/api/v4/verses/by_chapter/${number}?translations=20&fields=text_imlaei_simple&per_page=300`,
      { next: { revalidate: 30 * 86_400 }, signal: AbortSignal.timeout(4000) },
    );
    if (!res.ok) return null;
    const { verses } = await res.json();
    return Array.isArray(verses) && verses.length ? contextFrom(number, verses) : null;
  } catch { return null; }
}

/**
 * Is this passage explaining some other sūrah? True when it quotes verses, in
 * the brackets books use for them, and not one is from this sūrah. A passage
 * that quotes none, such as a hadith on the sūrah's virtue, is left alone.
 */
export function explainsAnother(ctx: SurahContext, passage: string): boolean {
  const quoted = [...passage.matchAll(/[﴿{]([^﴾}]{6,})[﴾}]/g)].map((m) => m[1]);
  return quoted.some((q) => words(q).length >= 3) && !runs(passage).some((r) => ctx.arabic.has(r));
}
