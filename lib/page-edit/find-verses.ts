/**
 * Which āyāt a piece of writing quotes, by its letters.
 *
 * Not by asking a model, which gives a confident wrong number now and then.
 * Marks, alifs and hamzas are ignored, because every website and book spells
 * them its own way. What is left is looked for in the whole Qurʾān, a quotation
 * may skip an āyah or start inside one, and one that stands in several places
 * is said to be unsure.
 */
import { ayahCount } from "@/lib/quran-meta";
import type { Block, Run } from "./edit";

const LETTER = /[\u0621-\u064A\u0671]/;

/** The letters that every spelling agrees on. */
export function letters(s: string): string {
  return s.normalize("NFC")
    .replace(/و\u0670/g, "")                       // ٱلصَّلَوٰةَ is الصلاة
    .replace(/[ىئ]\u0670/g, "ي")
    .replace(/[اأإآٱءؤئ]/g, "")
    .replace(/ى/g, "ي").replace(/ة/g, "ه")
    .replace(/[^\u0621-\u064A]/g, "").replace(/ـ/g, "");
}

export interface QuranIndex { text: string; starts: number[]; keys: { surah: number; ayah: number }[]; words: Set<number> }

export function indexQuran(verses: { key: string; text: string }[]): QuranIndex {
  const ix: QuranIndex = { text: "", starts: [], keys: [], words: new Set() };
  const parts: string[] = [];
  let at = 0;
  for (const v of verses) {
    const [surah, ayah] = v.key.split(":").map(Number);
    ix.starts.push(at); ix.keys.push({ surah, ayah });
    for (const w of v.text.split(/\s+/)) { ix.words.add(at); const f = letters(w); parts.push(f); at += f.length; }
  }
  ix.words.add(at);
  ix.text = parts.join("");
  return ix;
}

/** The verse a letter is in. */
function verseAt(ix: QuranIndex, pos: number): number {
  let lo = 0, hi = ix.starts.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (ix.starts[mid] <= pos) lo = mid; else hi = mid - 1; }
  return lo;
}

interface Hit { runs: Run[]; first: number; last: number; whole: boolean; clean: boolean }
function hitsOf(ix: QuranIndex, part: string): Hit[] {
  const out: Hit[] = [];
  for (let p = ix.text.indexOf(part); p >= 0 && out.length < 40; p = ix.text.indexOf(part, p + 1)) {
    const first = verseAt(ix, p), last = verseAt(ix, p + part.length - 1);
    const runs: Run[] = [];
    for (let i = first; i <= last; i++) join(runs, { surah: ix.keys[i].surah, from: ix.keys[i].ayah, to: ix.keys[i].ayah });
    out.push({
      runs, first, last,
      whole: p === ix.starts[first] && p + part.length === (ix.starts[last + 1] ?? ix.text.length),
      clean: ix.words.has(p) && ix.words.has(p + part.length),
    });
  }
  const clean = out.filter((h) => h.clean);
  return clean.length ? clean : out;
}

function join(runs: Run[], r: Run) {
  const last = runs[runs.length - 1];
  if (last && last.surah === r.surah && r.from >= last.from && r.from <= last.to + 1) last.to = Math.max(last.to, r.to);
  else runs.push({ ...r });
}
const overlaps = (a: Run, b: Run) => a.surah === b.surah && a.from <= b.to && b.from <= a.to;

/** "78:18", "2:183-185" */
export function citedRuns(text: string): Run[] {
  const out: Run[] = [];
  for (const m of text.matchAll(/(?<![\d:.])(\d{1,3}):(\d{1,3})(?:\s?[-–]\s?(\d{1,3}))?(?![\d:])/g)) {
    const r = { surah: Number(m[1]), from: Number(m[2]), to: Number(m[3] ?? m[2]) };
    if (r.surah >= 1 && r.surah <= 114 && r.from >= 1 && r.to >= r.from && r.to <= ayahCount(r.surah)) out.push(r);
  }
  return out;
}

export interface Found { runs: Run[]; unsure: boolean; /** How much of the Arabic is Qurʾān, 0 to 1. */ share: number }

export function findVerses(ix: QuranIndex, text: string): Found {
  const cited = citedRuns(text);
  const bracketed = [...text.matchAll(/[﴿{]([^﴾}]+)[﴾}]/g)].map((m) => m[1]).filter((s) => LETTER.test(s));
  const loose = (bracketed.length ? text.replace(/[﴿{][^﴾}]+[﴾}]/g, "\n") : text)
    .match(/[\u0610-\u061A\u0621-\u06ED][\u0610-\u06ED\s،؛۔.۝]*/g) ?? [];
  const runs: Run[] = [];
  let unsure = false, matched = 0, all = 0, near = -1;

  const read = (segment: string, sure: boolean) => {
    const w = segment.split(/\s+/).map(letters).filter(Boolean);
    const size = w.join("").length;
    all += size;
    const mine: Run[] = [];
    let got = 0, words = 0, doubt = false, last = near;
    for (let i = 0; i < w.length;) {
      /* The longest stretch from here that is in the Qurʾān. */
      let lo = 0, hi = w.length - i;
      if (ix.text.includes(w.slice(i).join(""))) lo = hi;
      else while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (ix.text.includes(w.slice(i, i + mid).join(""))) lo = mid; else hi = mid - 1; }
      const part = w.slice(i, i + lo).join("");
      const hits = lo ? hitsOf(ix, part) : [];
      const enough = lo >= 3 && part.length >= 9
        || (sure && lo === w.length && (hits.length === 1 || hits.some((h) => h.whole)));
      if (!hits.length || !enough) { i++; continue; }
      const byRef = hits.find((h) => h.runs.some((r) => cited.some((c) => overlaps(r, c))));
      const next = last >= 0 ? hits.filter((h) => h.first >= last && h.first <= last + 3).sort((a, b) => a.first - b.first)[0] : undefined;
      const hit = byRef ?? next ?? hits.find((h) => h.whole) ?? hits[0];
      if (!byRef && !next && hits.length > 1) doubt = true;
      for (const r of hit.runs) join(mine, r);
      last = hit.last; got += part.length; words += lo; i += lo;
    }
    /* Arabic outside the brackets is mostly commentary, and commentary borrows
       the Qurʾān's phrases. It is a verse when nearly all of it is one. */
    if (!got || (!sure && (words < 4 || got / size < 0.7))) return;
    matched += got; near = last;
    if (doubt) unsure = true;
    for (const r of mine) if (!runs.some((x) => x.surah === r.surah && x.from <= r.from && x.to >= r.to)) join(runs, r);
  };
  for (const s of bracketed) read(s, true);
  for (const s of loose) read(s, false);
  for (const c of cited) if (!runs.some((r) => overlaps(r, c))) runs.push(c);
  return { runs, unsure, share: all ? matched / all : cited.length ? 1 : 0 };
}

/** Is this block a verse with its translation, and nothing somebody would miss?
 *  Judged by how much English there is beside how long the translation is. */
export function onlyAQuote(block: Block, found: Found, translation: number): boolean {
  if (block.kind !== "text" && block.kind !== "quote") return false;
  const rest = block.text.replace(/[\u0600-\u06FF﴿﴾{}]+/g, " ").replace(/\[\d+\]|\d+:\d+(?:[-–]\d+)?/g, " ").replace(/\s+/g, " ").trim();
  return found.runs.length > 0 && found.share >= 0.7 && rest.length <= 40 + translation * 1.6;
}
