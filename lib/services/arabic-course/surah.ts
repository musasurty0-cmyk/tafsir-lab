/**
 * Sūrah lessons: an extra lesson outside the curriculum that teaches every word of a sūrah of
 * Juz ʿAmma (78–114), so the learner understands all of it. The words come from the Quranic
 * Arabic Corpus (each word position → its dictionary form, "root|lemma"), the text is King Fahd
 * text_qpc_hafs with Quran.com's word-by-word English and Saheeh International, never machine-made.
 * Finishing puts every word of the sūrah into the learner's vocabulary as a Qur'an word ("q:" item),
 * so it is reviewed like any other.
 */
import occFile from "@/lib/arabic-course/quran-occ.json";
import { fetchChapters, fetchVerses } from "@/lib/quran-api";
import { plainTranslation } from "@/lib/quran-text";
import { ayahCount } from "@/lib/quran-meta";
import { db } from "@/lib/db";
import * as Learner from "./learner";
import * as Content from "./content";
import { unitDisplay } from "@/lib/arabic-course/quran-pronouns";

export const JUZ_AMMA = Array.from({ length: 37 }, (_, i) => 78 + i);
const SAHEEH = 20;

/** word position "s:a:w" → corpus unit "root|lemma", built once */
let POS: Map<string, string> | null = null;
function positions(): Map<string, string> {
  if (POS) return POS;
  const m = new Map<string, string>();
  for (const [unit, refs] of Object.entries(occFile as unknown as Record<string, string[]>)) {
    for (const r of refs) { const s = Number(r.slice(0, r.indexOf(":"))); if (s >= 78) m.set(r, unit); }
  }
  POS = m;
  return m;
}
/** the units of one sūrah, by position */
function surahUnits(n: number) {
  const out: { a: number; w: number; unit: string }[] = [];
  for (const [pos, unit] of positions()) {
    const [s, a, w] = pos.split(":").map(Number);
    if (s === n) out.push({ a, w, unit });
  }
  return out;
}

/** what the learner already knows, as corpus units */
async function knownUnits(userId: string): Promise<Set<string>> {
  const ws = await Learner.words(userId);
  const k = new Set<string>();
  for (const w of ws) { if (w.itemId.startsWith("q:")) k.add(w.itemId.slice(2)); if (w.quran) k.add(w.quran); }
  return k;
}

export async function list(userId: string) {
  const [chapters, known] = await Promise.all([fetchChapters(), knownUnits(userId)]);
  const byId = new Map(chapters.map((c) => [c.id, c]));
  return JUZ_AMMA.map((n) => {
    const us = surahUnits(n);
    const unique = new Set(us.map((u) => u.unit));
    const knownTokens = us.filter((u) => known.has(u.unit)).length;
    const c = byId.get(n);
    return {
      n, nameEn: c?.name_simple ?? `Sūrah ${n}`, nameAr: c?.name_arabic ?? "", meaning: c?.translated_name?.name ?? "",
      ayat: ayahCount(n), words: us.length, unique: unique.size,
      newWords: [...unique].filter((u) => !known.has(u)).length,
      coverage: us.length ? Math.round((100 * knownTokens) / us.length) : 0,
    };
  });
}

export interface SurahWord { t: string; gloss: string; tr: string; unit: string | null; lemma: string | null; known: boolean }
export interface SurahCard { unit: string; lemma: string; root: string | null; gloss: string; kind: "N" | "V" | "P"; pronoun?: boolean; freq: number; known: boolean; example: { t: string; gloss: string; key: string } }

export async function lesson(userId: string, n: number) {
  if (!JUZ_AMMA.includes(n)) throw new Learner.LearnerError("NOT_FOUND", "Sūrah lessons cover Juz ʿAmma (78–114)");
  const [chapters, verses, known, lex] = await Promise.all([fetchChapters(), fetchVerses(n), knownUnits(userId), Content.lexicon()]);
  const byUnit = new Map([...lex.values()].filter((x) => x.quran).map((x) => [x.quran!, x]));
  const c = chapters.find((x) => x.id === n);
  const units = new Map(surahUnits(n).map((u) => [`${u.a}:${u.w}`, u.unit]));
  const cards: SurahCard[] = [];
  const seen = new Set<string>();
  const ayat = verses.map((v) => ({
    key: v.verse_key,
    n: v.verse_number,
    en: plainTranslation(v.translations?.find((t) => t.resource_id === SAHEEH)?.text ?? v.translations?.[0]?.text ?? ""),
    words: (v.words ?? []).filter((w) => w.char_type_name === "word").map((w): SurahWord => {
      const unit = units.get(`${v.verse_number}:${w.position}`) ?? null;
      const info = unit ? Learner.unitInfo(unit) : null;
      if (unit && info && !seen.has(unit)) {
        seen.add(unit);
        // the card's meaning: the course dictionary's if the course teaches it, else what it means right here
        const d = unitDisplay(unit, info.gloss, byUnit.get(unit)?.gloss ?? cleanGloss(w.translation?.text));
        cards.push({ unit, lemma: d.ar, root: unit.split("|")[0] || null, gloss: d.gloss, kind: d.pronoun ? "P" : info.kind, pronoun: d.pronoun, freq: info.freq, known: known.has(unit),
          example: { t: w.text, gloss: w.translation?.text ?? "", key: `${v.verse_key}` } });
      }
      return { t: w.text, gloss: w.translation?.text ?? "", tr: w.transliteration?.text ?? "", unit, lemma: unit ? unitDisplay(unit, "").ar : null, known: !!unit && known.has(unit) };
    }),
  }));
  return {
    n, nameEn: c?.name_simple ?? `Sūrah ${n}`, nameAr: c?.name_arabic ?? "", meaning: c?.translated_name?.name ?? "",
    ayat,
    /** every word of the sūrah once, in order of first appearance; the lesson teaches the ones not known */
    cards,
  };
}

/** Finish: every word of the sūrah into the vocabulary, each with a review card due now. */
export async function complete(userId: string, n: number, now = new Date()) {
  if (!JUZ_AMMA.includes(n)) throw new Learner.LearnerError("NOT_FOUND", "Sūrah lessons cover Juz ʿAmma (78–114)");
  const items = [...new Set(surahUnits(n).map((u) => u.unit))].filter((u) => Learner.unitInfo(u)).map((u) => `q:${u}`);
  const existing = await db.arWord.findMany({ where: { userId, itemId: { in: items } }, select: { itemId: true, removedAt: true } });
  const have = new Map(existing.map((w) => [w.itemId, w]));
  const fresh = items.filter((id) => !have.has(id));
  await db.$transaction([
    db.arWord.createMany({ data: fresh.map((itemId) => ({ userId, itemId, origin: "manual", introducedAt: now })), skipDuplicates: true }),
    db.arWord.updateMany({ where: { userId, itemId: { in: existing.filter((w) => w.removedAt).map((w) => w.itemId) } }, data: { removedAt: null } }),
    db.arCard.createMany({ data: items.map((itemId) => ({ userId, itemId, due: now })), skipDuplicates: true }),
  ]);
  return { added: fresh.length, total: items.length };
}

/** Quran.com's word-by-word English as a card meaning: brackets dropped, lower case unless a name */
function cleanGloss(g: string | undefined): string | null {
  if (!g) return null;
  const t = g.replace(/[()]/g, "").replace(/\s+/g, " ").trim();
  return /^(Allah|Lord)\b/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1);
}
