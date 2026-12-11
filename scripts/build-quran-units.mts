/**
 * Build lib/arabic-course/quran-units.json: the Qur'an's vocabulary units for
 * the Arabic course's coverage figures (docs/arabic/implementation-status.md,
 * decision D4).
 *
 *   unit  = the corpus lemma of each word's stem, keyed "<root>|<lemma>"
 *           (root is "" for rootless words: particles, pronouns, some names)
 *   freq  = how many words of the Qur'an have that stem lemma
 *   kind  = the corpus class of the stem: N (nominal, incl. pronouns), V, P
 *
 * Every word in public/data/morph/*.json is counted once. Attached prefixes
 * (wa-, bi-, al-) and suffix pronouns are not separate units. Built from the
 * Quranic Arabic Corpus data already in public/data (GPL, see NOTICE.txt).
 *
 *   npx tsx scripts/build-quran-units.mts
 */
import { readFileSync, writeFileSync } from "node:fs";

type Word = [string, string, string, string, string]; // root, lemma, POS, tags, gloss
const units: Record<string, { freq: number; kinds: Record<string, number>; gloss: Record<string, number> }> = {};
let words = 0;
let skipped = 0;
for (let s = 1; s <= 114; s++) {
  const m = JSON.parse(readFileSync(`public/data/morph/${s}.json`, "utf8")) as { a: Record<string, Word[]> };
  for (const ws of Object.values(m.a)) for (const [root, lemma, pos, tags, gloss] of ws) {
    words++;
    // The corpus gives detached and attached-only pronoun stems (هُمْ, لَكُمْ) no
    // lemma; key them by their person tag instead, which the corpus does give.
    const person = !lemma && tags.includes("PRON") ? tags.split("|").find((t) => /^[123][MF]?[SDP]$/.test(t)) : undefined;
    if (!lemma && !person) { skipped++; continue; }
    const key = lemma ? `${root}|${lemma}` : `|PRON:${person}`;
    const u = (units[key] ??= { freq: 0, kinds: {}, gloss: {} });
    u.freq++;
    u.kinds[pos] = (u.kinds[pos] ?? 0) + 1;
    const g = gloss.replace(/[()]/g, "").trim().toLowerCase();
    if (g && g !== "-") u.gloss[g] = (u.gloss[g] ?? 0) + 1;
  }
}
const top = (o: Record<string, number>) => Object.entries(o).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
const out: Record<string, [number, string, string]> = {};
for (const [k, u] of Object.entries(units).sort((a, b) => b[1].freq - a[1].freq)) out[k] = [u.freq, top(u.kinds), top(u.gloss)];
const counted = Object.values(out).reduce((s, x) => s + x[0], 0);
writeFileSync("lib/arabic-course/quran-units.json", JSON.stringify({
  v: 1, source: "Quranic Arabic Corpus v0.4 (GPL) via public/data/morph", words, counted, skipped, units: out,
}));
console.log(`${Object.keys(out).length} units over ${counted} of ${words} words (${skipped} without lemma or person tag)`);
