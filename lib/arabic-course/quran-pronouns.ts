/**
 * The Quranic Arabic Corpus files independent pronouns under codes ("|PRON:3MS") rather than an
 * Arabic dictionary form, with a gloss taken from one context ("for them"). These are the forms
 * and meanings to show instead, wherever a Qur'an word is displayed.
 */
import juz30 from "./quran-gloss-juz30.json";
const JUZ30 = juz30 as Record<string, string>;
export const QURAN_PRONOUNS: Record<string, { ar: string; gloss: string }> = {
  "PRON:1S": { ar: "أَنَا", gloss: "I" },
  "PRON:1P": { ar: "نَحْنُ", gloss: "we" },
  "PRON:2MS": { ar: "أَنْتَ", gloss: "you (one man)" },
  "PRON:2FS": { ar: "أَنْتِ", gloss: "you (one woman)" },
  "PRON:2D": { ar: "أَنْتُمَا", gloss: "you two" },
  "PRON:2MP": { ar: "أَنْتُمْ", gloss: "you (all)" },
  "PRON:2FP": { ar: "أَنْتُنَّ", gloss: "you (women)" },
  "PRON:3MS": { ar: "هُوَ", gloss: "he, it" },
  "PRON:3FS": { ar: "هِيَ", gloss: "she, it" },
  "PRON:3D": { ar: "هُمَا", gloss: "they two" },
  "PRON:3MP": { ar: "هُمْ", gloss: "they" },
  "PRON:3FP": { ar: "هُنَّ", gloss: "they (women)" },
};

/**
 * The display form and meaning of a corpus unit "root|lemma". The meaning, best first: a pronoun's
 * fixed meaning; the course dictionary's, where the course teaches the word (courseGloss); the meaning
 * Quran.com's word by word gives it most often in Juz ʿAmma (scripts/arabic-juz30-glosses.mts); the
 * corpus file's own, which comes from a single occurrence.
 */
export function unitDisplay(unit: string, gloss: string, courseGloss?: string | null): { ar: string; gloss: string; pronoun: boolean } {
  const lemma = unit.split("|")[1] ?? unit;
  const p = QURAN_PRONOUNS[lemma];
  if (p) return { ar: p.ar, gloss: p.gloss, pronoun: true };
  return { ar: lemma, gloss: courseGloss || JUZ30[unit] || gloss, pronoun: false };
}
