/**
 * Checking a recitation word by word. When the reader types what they
 * recited, the text is shown beside it with the words they missed marked, so
 * the self-check is strict without the app pretending to grade it. Compared
 * without ḥarakāt and letter variants, which a typed recitation rarely has.
 */

import { foldArabic } from "@/lib/arabic/parse";

export interface WordMark { word: string; ok: boolean }

const split = (s: string) => s.split(/\s+/).map((w) => w.replace(/[،؛.,:;!?«»"“”()\[\]{}ـ]/g, "")).filter(Boolean);

/** The answer's words, each marked found (in order) in what was typed or not. */
export function markWords(answer: string, typed: string): { words: WordMark[]; found: number; total: number } {
  const a = answer.split(/\s+/).filter(Boolean);
  const af = a.map((w) => foldArabic(split(w).join("")));
  const t = split(typed).map(foldArabic);
  // Longest common subsequence over folded words.
  const n = af.length, m = t.length;
  const L: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) {
    L[i][j] = af[i] && af[i] === t[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  }
  const ok = new Array(n).fill(false);
  for (let i = 0, j = 0; i < n && j < m;) {
    if (af[i] && af[i] === t[j]) { ok[i] = true; i++; j++; }
    else if (L[i + 1][j] >= L[i][j + 1]) i++;
    else j++;
  }
  const words = a.map((word, i) => ({ word, ok: ok[i] || !af[i] }));
  const total = af.filter(Boolean).length;
  return { words, found: ok.filter(Boolean).length, total };
}

/** The first few words of a text, as a hint or a prompt. */
export function opening(text: string, words = 6): string {
  const w = text.split(/\s+/).filter(Boolean);
  return w.slice(0, words).join(" ") + (w.length > words ? " …" : "");
}
