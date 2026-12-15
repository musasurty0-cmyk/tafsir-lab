/**
 * The root dictionary (spec §15): word families and Qur'an occurrences.
 * Two sources, never mixed up: the course lexicon (taught words, with forms
 * and senses) and the Quranic Arabic Corpus (every Qur'an lemma by root, with
 * counts). A root is only ever shown from those sources, never guessed.
 */
import rootsFile from "@/public/data/quran-roots.json";
import occFile from "@/lib/arabic-course/quran-occ.json";
import { fetchChapters, fetchVerses } from "@/lib/quran-api";
import { plainTranslation } from "@/lib/quran-text";
import { rootKey, skeleton, transliterate } from "@/lib/arabic-course/arabic";
import { derivedForms, verbForm } from "@/lib/arabic-course/verb-form";
import * as Content from "./content";
import * as Learner from "./learner";

type RootLemma = [string, number, string, string, string, ...unknown[]]; // lemma, count, pos, verb form, gloss, forms…
const ROOTS = (rootsFile as unknown as { roots: Record<string, [number, ...RootLemma[]]> }).roots;
const OCC = occFile as unknown as Record<string, string[]>;

export interface FamilyMember {
  itemId: string; ar: string; gloss: string; pos: string; pattern: string | null; forms: string[];
  quranCount: number | null; status: string | null; score: number; source: "course" | "quran";
  /** for the dictionary entry view (the reference's root page) */
  tr: string; detail: { ar: string; kind: string; tr?: string }[]; senses: string[]; chips: string[];
  /** where the course teaches it, "2.4.1" (level.chapter.lesson) */
  lessonRef: string | null; vform: string | null;
}

const ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
/** "l2.c04.01" → "2.4.1" */
const lessonRef = (id: string | undefined) => {
  const m = id?.match(/^l(\d+)\.c(\d+)\.(\d+)$/);
  return m ? `${Number(m[1])}.${Number(m[2])}.${Number(m[3])}` : null;
};

export async function rootFamily(userId: string, rootRaw: string) {
  const root = rootKey(rootRaw);
  const [lex, ws] = await Promise.all([Content.lexicon(), Learner.words(userId)]);
  const mine = new Map(ws.map((w) => [w.itemId, w]));
  const mineByUnit = new Map(ws.filter((w) => w.quran).map((w) => [w.quran!, w]));
  const members: FamilyMember[] = [];
  const unitsTaken = new Set<string>();
  for (const l of lex.values()) {
    if (l.root !== root) continue;
    const w = mine.get(l.id);
    if (l.quran) unitsTaken.add(l.quran);
    members.push({ itemId: l.id, ar: l.lemma, gloss: l.gloss, pos: l.pos, pattern: l.pattern, forms: l.forms.map((f) => f.ar),
      quranCount: l.quran ? Learner.unitInfo(l.quran)?.freq ?? null : null, status: w?.status ?? null, score: w?.score ?? 0, source: "course",
      tr: l.pos === "verb" ? transliterate(l.lemma, false) : l.tr || transliterate(l.lemma), detail: l.forms.map((f) => ({ ar: f.ar, kind: f.kind, tr: f.tr })), senses: l.senses ?? [], chips: l.chips ?? [],
      lessonRef: lessonRef(l.lessons[0]), vform: l.pos === "verb" ? verbForm(l.lemma, root) : null });
  }
  const q = ROOTS[root];
  if (q) for (const entry of q.slice(1) as RootLemma[]) {
    const [lemma, count, pos, form, gloss] = entry;
    const unit = `${root}|${lemma}`;
    if (unitsTaken.has(unit)) continue;
    const w = mine.get(`q:${unit}`) ?? mineByUnit.get(unit);
    const vform = pos === "V" ? (ROMAN[Number(form)] || verbForm(lemma, root)) : null;
    // the corpus spells many derived verbs half-vowelled; a sound root's form gives the full spelling
    const built = vform && vform !== "I" ? derivedForms(root, vform) : null;
    members.push({ itemId: `q:${unit}`, ar: built?.past ?? lemma, gloss, pos: pos === "V" ? "verb" : pos === "P" ? "particle" : "noun", pattern: null, forms: [],
      quranCount: count, status: w?.status ?? null, score: w?.score ?? 0, source: "quran",
      tr: transliterate(built?.past ?? lemma, pos !== "V"), detail: built ? [{ ar: built.present, kind: "present" }] : [], senses: [], chips: [], lessonRef: null, vform });
  }
  if (!members.length) return null;
  const known = members.filter((m) => m.status);
  const rest = members.filter((m) => !m.status).sort((a, b) => (b.quranCount ?? 0) - (a.quranCount ?? 0));
  // the entry view: verbs by form (I, II, …) then by use; nouns by how often the Qur'an uses them
  const formN = (v: string | null) => (v ? ROMAN.indexOf(v) : 99);
  const verbs = members.filter((m) => m.pos === "verb").sort((a, b) => formN(a.vform) - formN(b.vform) || (b.quranCount ?? 0) - (a.quranCount ?? 0));
  const nouns = members.filter((m) => m.pos !== "verb").sort((a, b) => (b.quranCount ?? 0) - (a.quranCount ?? 0) || (a.source === "course" ? -1 : 1));
  return { root, total: q?.[0] ?? null, known, rest, verbs, nouns };
}

/** Where a word occurs in the Qur'an, a page at a time, with the canonical verse text and Saheeh International. */
export async function occurrences(itemId: string, page = 1, per = 20) {
  const lex = await Content.lexicon();
  const l = itemId.startsWith("q:") ? null : lex.get(itemId);
  const unit = itemId.startsWith("q:") ? itemId.slice(2) : l?.quran ?? null;
  if (!unit || !OCC[unit]) return { unit, word: l ? { ar: l.lemma, gloss: l.gloss } : null, total: 0, verses: 0, items: [], page: 1, pages: 0 };
  const refs = OCC[unit];
  const verseKeys = [...new Set(refs.map((r) => r.split(":").slice(0, 2).join(":")))];
  const pages = Math.ceil(verseKeys.length / per);
  const p = Math.max(1, Math.min(pages, page));
  const slice = verseKeys.slice((p - 1) * per, p * per);
  const surahs = [...new Set(slice.map((k) => Number(k.split(":")[0])))];
  const [chapters, ...versesBySurah] = await Promise.all([fetchChapters(), ...surahs.map((s) => fetchVerses(s))]);
  const vmap = new Map(versesBySurah.flat().map((v) => [v.verse_key, v]));
  const hits = new Map<string, Set<number>>();
  for (const r of refs) { const [s, a, w] = r.split(":"); const k = `${s}:${a}`; if (!hits.has(k)) hits.set(k, new Set()); hits.get(k)!.add(Number(w)); }
  const items = slice.map((k) => {
    const v = vmap.get(k);
    const s = Number(k.split(":")[0]);
    return {
      key: k,
      surah: chapters.find((c) => c.id === s)?.name_simple ?? `Sūrah ${s}`,
      words: (v?.words ?? []).filter((w) => w.char_type_name === "word").map((w) => ({ t: w.text, pos: w.position, hit: hits.get(k)!.has(w.position) })),
      translation: plainTranslation(v?.translations?.[0]?.text ?? ""),
      firstHit: Math.min(...hits.get(k)!),
    };
  });
  const lemma = unit.split("|")[1];
  return {
    unit, word: { ar: l?.lemma ?? (lemma.startsWith("PRON:") ? lemma : lemma), gloss: l?.gloss ?? Learner.unitInfo(unit)?.gloss ?? "" },
    total: refs.length, verses: verseKeys.length, items, page: p, pages,
  };
}

/** The course lexicon in a compact form for the in-browser search index (Qur'an lemmas come from /data/quran-roots.json). */
export async function searchIndex() {
  const lex = await Content.lexicon();
  return [...lex.values()].filter((l) => !l.id.startsWith("suf_")).map((l) => [l.id, l.lemma, l.gloss, l.root ?? "", l.tr, l.forms.map((f) => f.ar).join(" "), l.senses.join("; "), l.pos]);
}

export const hasRoot = (r: string) => !!ROOTS[rootKey(r)];
export { skeleton };
