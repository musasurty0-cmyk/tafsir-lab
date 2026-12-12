/**
 * Dictionary search, run in the browser over the course lexicon and the
 * Qur'an's roots (spec §15). Arabic with or without vowels, roots typed with
 * spaces or hyphens, Latin root letters (ktb), transliteration (kataba) and
 * English meanings. Results are grouped and ranked; nothing is guessed: a root
 * appears only if the data has it.
 */
import { hasArabic, rootKey, searchKey } from "./arabic";

export type CourseRow = [string, string, string, string, string, string, string, string]; // id, lemma, gloss, root, tr, forms, senses, pos
export type QuranRoots = Record<string, [number, ...[string, number, string, string, string, ...unknown[]][]]>;

const LAT: Record<string, string> = {
  "ا": "", "أ": "", "إ": "", "آ": "", "ء": "", "ئ": "", "ؤ": "", "ب": "b", "ت": "t", "ث": "th", "ج": "j", "ح": "h", "خ": "kh", "د": "d", "ذ": "dh",
  "ر": "r", "ز": "z", "س": "s", "ش": "sh", "ص": "s", "ض": "d", "ط": "t", "ظ": "z", "ع": "", "غ": "gh", "ف": "f", "ق": "q", "ك": "k", "ل": "l",
  "م": "m", "ن": "n", "ه": "h", "و": "w", "ي": "y", "ى": "y", "ة": "t",
};
export const rootLatin = (root: string) => [...root].map((c) => LAT[c] ?? "").join("");
const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[ʿʾ'`’‘\-\s.]/g, "");
const consonants = (s: string) => fold(s).replace(/[aeiou]/g, "");

export interface RootHit { root: string; count: number | null; exact: boolean; members: number }
export interface WordHit { id: string; ar: string; gloss: string; root: string | null; source: "course" | "quran"; quranCount: number | null; rank: number }

export function search(q: string, course: CourseRow[], roots: QuranRoots | null): { roots: RootHit[]; words: WordHit[] } {
  const raw = q.trim();
  if (!raw) return { roots: [], words: [] };
  const rootHits = new Map<string, RootHit>();
  const words: WordHit[] = [];
  const addRoot = (r: string, exact: boolean) => {
    if (!r) return;
    const inQ = roots?.[r];
    const members = course.filter((c) => c[3] === r).length + (inQ ? inQ.length - 1 : 0);
    if (!members) return;
    const prev = rootHits.get(r);
    rootHits.set(r, { root: r, count: inQ ? inQ[0] : null, exact: exact || !!prev?.exact, members });
  };
  if (hasArabic(raw)) {
    const rk = rootKey(raw), sk = searchKey(raw);
    if ([...rk].length >= 2 && [...rk].length <= 4 && (roots?.[rk] || course.some((c) => c[3] === rk))) addRoot(rk, true);
    for (const c of course) {
      const keys = [c[1], ...c[5].split(" ").filter(Boolean)].map(searchKey);
      const rank = keys.some((k) => k === sk) ? 0 : keys.some((k) => k.startsWith(sk)) ? 2 : -1;
      if (rank >= 0) { words.push({ id: c[0], ar: c[1], gloss: c[2], root: c[3] || null, source: "course", quranCount: null, rank }); addRoot(c[3], false); }
    }
    if (roots) for (const [r, entry] of Object.entries(roots)) for (const l of entry.slice(1) as [string, number, string, string, string][]) {
      const k = searchKey(l[0]);
      const rank = k === sk ? 1 : k.startsWith(sk) && sk.length >= 3 ? 3 : -1;
      if (rank >= 0) { words.push({ id: `q:${r}|${l[0]}`, ar: l[0], gloss: l[4], root: r, source: "quran", quranCount: l[1], rank }); addRoot(r, false); }
    }
  } else {
    const cons = consonants(raw), f = fold(raw), word = raw.toLowerCase();
    const re = new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i");
    if (cons.length >= 2 && cons.length <= 6 && roots) for (const r of Object.keys(roots)) if (rootLatin(r) === cons) addRoot(r, cons === f);
    for (const c of course) {
      const tr = fold(c[4]);
      const rank = tr === f ? 0 : re.test(c[2]) ? (c[2].toLowerCase() === word ? 0 : 1) : re.test(c[6]) ? 3 : tr.startsWith(f) && f.length >= 3 ? 2 : -1;
      if (rank >= 0) { words.push({ id: c[0], ar: c[1], gloss: c[2], root: c[3] || null, source: "course", quranCount: null, rank }); addRoot(c[3], false); }
    }
    if (roots && word.length >= 3) for (const [r, entry] of Object.entries(roots)) for (const l of entry.slice(1) as [string, number, string, string, string][]) {
      if (re.test(l[4])) { words.push({ id: `q:${r}|${l[0]}`, ar: l[0], gloss: l[4], root: r, source: "quran", quranCount: l[1], rank: l[4].toLowerCase() === word ? 2 : 4 }); }
    }
  }
  // a course word and the same Qur'an lemma are one result: keep the course one
  const seen = new Set<string>();
  const out = words.sort((a, b) => a.rank - b.rank || (b.quranCount ?? 0) - (a.quranCount ?? 0)).filter((w) => {
    const k = `${w.root ?? ""}|${searchKey(w.ar)}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  const rs = [...rootHits.values()].sort((a, b) => Number(b.exact) - Number(a.exact) || (b.count ?? 0) - (a.count ?? 0));
  return { roots: rs.slice(0, 8), words: out.slice(0, 30) };
}
