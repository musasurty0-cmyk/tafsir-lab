/**
 * Finding the sūrah someone named, when they did not give you numbers.
 *
 * "What are the main themes in An-Naba?" is about one sūrah, and an answer to it
 * may only list what is in that sūrah (lib/tafsir/surah-context).
 *
 * Server-side only: the names live in `data/surah-info-en.json`, which is
 * 0.9 MB of commentary HTML and has no business in a browser bundle. Read
 * once, cached for the life of the process.
 *
 * The matching is deliberately cautious. Three of the names normalise to three
 * letters — Nās, Fīl, ʿAṣr, Qāf — and a rule loose enough to catch those in
 * running prose would scope half the questions in the app to the wrong sūrah.
 * So a short name only counts when the word "surah" introduces it, and a bare
 * name is only accepted when it is long enough to be unmistakable.
 */

import { readFile } from "node:fs/promises";
import path from "node:path";

/** Below this, a name is only trusted when "surah" precedes it. */
const UNAMBIGUOUS_LEN = 5;

function normalize(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFD").replace(/[̀-ͯ]/g, "")   // drop diacritics
    .replace(/[^a-z0-9]/g, "");                           // and everything else
}

/**
 * The spelling-tolerant form.
 *
 * Transliteration is not standardised and readers do not consult a dataset
 * before typing. The bundled names say "As-Saf"; almost everyone writes
 * "As-Saff", and matching literally missed it. Doubled consonants collapse
 * (saff → saf, muhammad → muhamad) and a trailing h goes (baqarah → baqara,
 * fatihah → fatiha), which covers the variants that actually turn up.
 *
 * Applied to the stored names and the query alike, so the two meet in the
 * middle. Keys that two sūrahs would both claim under this looser form are
 * dropped when the table is built, so loosening cannot create a wrong answer
 * — only a missing one.
 */
function canonical(normalized: string): string {
  return normalized.replace(/(.)\1+/g, "$1").replace(/h$/, "");
}

/**
 * Arabic assimilates the definite article to the following sun letter, so the
 * same sūrah is written Al-, As-, Ash-, An-, Ar-, At-, Az-, Ad-. Readers drop
 * it entirely as often as not: "surah saf" for As-Saff.
 */
function withoutArticle(normalized: string): string | null {
  const m = normalized.match(/^(?:ash|ath|adh|al|as|an|ar|at|az|ad)(.+)$/);
  return m && m[1].length >= 2 ? m[1] : null;
}

/** Names that are also ordinary subjects. "How do I make tawbah", "is a talaq
 *  said in anger valid", "qiyam al-layl" and "who was Ibrahim" are not about
 *  sūrahs, and each was once answered from inside one. Without the word "surah"
 *  in front, these are only a guess (`sure: false`). */
const ALSO_WORDS = new Set([
  3, 4, 8, 9, 10, 11, 12, 13, 14, 17, 19, 21, 22, 23, 24, 25, 26, 28, 30, 31, 32, 33, 35, 42, 47, 48, 50,
  53, 54, 55, 57, 58, 62, 63, 64, 65, 66, 68, 71, 72, 75, 76, 86, 89, 92, 93, 94, 95, 96, 97, 99, 103, 105,
  106, 107, 108, 109, 110, 111, 112, 113, 114,
]);

interface Row { surah_number: number; surah_name: string }

const byNumber = new Map<number, string>();
let cache: Promise<Map<string, number>> | null = null;

function load(): Promise<Map<string, number>> {
  cache ??= (async () => {
    const raw = await readFile(
      path.join(process.cwd(), "data", "surah-info-en.json"), "utf8",
    );
    const parsed = JSON.parse(raw) as Row[] | Record<string, Row>;
    const rows = Array.isArray(parsed) ? parsed : Object.values(parsed);

    /* Keys that two different sūrahs would claim are dropped rather than
       resolved arbitrarily — guessing between them is worse than not
       scoping at all, because a wrong scope returns confident nonsense. */
    const seen = new Map<string, number | null>();
    const claim = (key: string, n: number) => {
      if (!key) return;
      const prior = seen.get(key);
      if (prior === undefined) seen.set(key, n);
      else if (prior !== n) seen.set(key, null);
    };

    for (const r of rows) {
      if (!r?.surah_name || !r.surah_number) continue;
      byNumber.set(r.surah_number, r.surah_name);
      const full = normalize(r.surah_name);
      const bare = withoutArticle(full);
      /* Both the literal and the spelling-tolerant form, with and without the
         article: "assaf", "asaf", "saf" all reach sūrah 61. */
      for (const k of [full, canonical(full), bare, bare ? canonical(bare) : null]) {
        if (k) claim(k, r.surah_number);
      }
    }

    const out = new Map<string, number>();
    for (const [k, v] of seen) if (v !== null) out.set(k, v);
    return out;
  })();
  return cache;
}

/** Names people type as two words, joined: "ya sin", "ali imran", "al ikhlas".
 *  "As" and "at" are English too, so those need the word "surah" in front. */
export function joinNames(text: string): string {
  return text
    .replace(/(?<!\p{L})y[aā][\s-]+s[iī]n(?!\p{L})/giu, "Yasin")
    .replace(/(?<!\p{L})t[aā][\s-]+h[aā](?!\p{L})/giu, "Taha")
    .replace(/(?<!\p{L})[aā]li?\s+['ʿ’]?imr[aā]n(?!\p{L})/giu, "Ali-Imran")
    .replace(/(?<!\p{L})(s[uū]rah?|surat|chapter)\s+(al|an|as|ash|ar|at|az|ad|adh)\s+(?=\p{L})/giu, "$1 $2-")
    .replace(/(?<!\p{L})(al|an|ash|ar|az|ad|adh)\s+(?=\p{L})/giu, "$1-");
}

export interface NamedSurah {
  number: number;
  /** False for a name that may just be the word: "tawbah", "al-Qadr". */
  sure: boolean;
}

/**
 * Every sūrah a question names, the surest first.
 *
 * An explicit "surah <n>", a name introduced by the word surah, then any
 * sufficiently distinctive name appearing on its own.
 */
export async function surahsNamed(typed: string): Promise<NamedSurah[]> {
  if (!typed) return [];
  const text = joinNames(typed);
  const names = await load();
  const found = new Map<number, boolean>();
  const add = (n: number | null, sure: boolean) => { if (n) found.set(n, sure || !!found.get(n)); };

  /* "surah 61", "chapter 2". The number is trusted outright — nobody writes
     it by accident next to that word. */
  for (const m of text.matchAll(/\b(?:s(?:u|ū)rahs?|s(?:u|ū)rat|sura|chapter)\s*[.:#]?\s*(\d{1,3})\b/gi)) {
    const n = Number(m[1]);
    if (n >= 1 && n <= 114) add(n, true);
  }

  /* "surah saf", "sūrat al-baqarah", "surahs mulk and naba". Introduced by the
     word, so even a short name is safe here. Hyphenated names arrive as one
     token. */
  const NAME = "[\\p{L}][\\p{L}'’ʿʾ-]{1,24}";
  const introduced = new RegExp(`\\b(?:s(?:u|ū)rahs?|s(?:u|ū)rat|sura|chapter)\\s+(${NAME}(?:\\s*(?:,|&|\\band\\b|\\bor\\b|\\bwith\\b|\\bvs\\b)\\s*${NAME})*)`, "giu");
  for (const m of text.matchAll(introduced)) {
    for (const name of m[1].split(/\s*(?:,|&|\band\b|\bor\b|\bwith\b|\bvs\b)\s*/i)) add(lookup(names, normalize(name)), true);
  }

  /* No introducing word: "what is al-baqarah about". Only names long enough
     to mean nothing else, so "the people" never resolves to an-Nās. */
  for (const token of text.match(/[\p{L}][\p{L}'’ʿʾ-]{3,24}/gu) ?? []) {
    const key = normalize(token);
    if (key.length < UNAMBIGUOUS_LEN) continue;
    // Spelt loosely, "Allah" and al-Aʿlā come to the same letters.
    if (/^(?:al)?alla+hs?$/.test(key)) continue;
    const hit = lookup(names, key);
    if (hit) add(hit, !ALSO_WORDS.has(hit));
  }

  return [...found].map(([number, sure]) => ({ number, sure })).sort((a, b) => Number(b.sure) - Number(a.sure));
}

/** The one sūrah a question certainly names, or null. */
export async function findSurahInText(text: string): Promise<number | null> {
  return (await surahsNamed(text)).find((s) => s.sure)?.number ?? null;
}

/** "An-Naba" for 78. */
export async function surahNameOf(number: number): Promise<string> {
  await load();
  return byNumber.get(number) ?? String(number);
}

/** The sūrah a page is about, from its name alone. */
export async function surahNumberOf(name: string): Promise<number | null> {
  return lookup(await load(), normalize(name));
}

/** Literal, then spelling-tolerant, each with and without the article. */
function lookup(names: Map<string, number>, key: string): number | null {
  const bare = withoutArticle(key);
  for (const k of [key, canonical(key), bare, bare ? canonical(bare) : null]) {
    if (!k) continue;
    const hit = names.get(k);
    if (hit) return hit;
  }
  return null;
}
