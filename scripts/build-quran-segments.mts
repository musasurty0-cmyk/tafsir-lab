/**
 * Build public/data/qseg/<sūrah>.json: every word of the Qurʾān split into its
 * corpus segments (prefixes, stem, suffixes), for the Arabic course's word
 * inspector (compound words such as وَثُلَٰثَ = وَ + ثُلَٰثَ).
 *
 *   { v: 1, a: { "<ayah>": [ [ [form, pos, tags, lemma, root], …segments ], …words ] } }
 *
 * Source: Quranic Arabic Corpus v0.4 (corpus.quran.com, GNU GPL), via
 * github.com/mustafa0x/quran-morphology, the same file scripts/build-quran-data.mts
 * reads. Forms, tags, lemmas and roots are used unaltered; only the ROOT:/LEM:
 * prefixes are moved into their own fields.
 *
 *   npx tsx scripts/build-quran-segments.mts
 */
import { mkdirSync, writeFileSync } from "node:fs";

const CORPUS = "https://raw.githubusercontent.com/mustafa0x/quran-morphology/master/quran-morphology.txt";
const text = await (await fetch(CORPUS)).text();
type Seg = [string, string, string, string, string];
const bySurah = new Map<number, Map<number, Map<number, Seg[]>>>();
let n = 0;
for (const line of text.split("\n")) {
  const [loc, form, pos, feats] = line.split("\t");
  if (!loc || !feats) continue;
  const [s, a, w] = loc.split(":").map(Number);
  const f = feats.split("|");
  const root = f.find((x) => x.startsWith("ROOT:"))?.slice(5) ?? "";
  const lemma = f.find((x) => x.startsWith("LEM:"))?.slice(4) ?? "";
  const tags = f.filter((x) => !x.startsWith("ROOT:") && !x.startsWith("LEM:")).join("|");
  const sm = bySurah.get(s) ?? new Map(); bySurah.set(s, sm);
  const am = sm.get(a) ?? new Map(); sm.set(a, am);
  const segs = am.get(w) ?? []; am.set(w, segs);
  segs.push([form, pos, tags, lemma, root]);
  n++;
}
mkdirSync("public/data/qseg", { recursive: true });
for (const [s, am] of bySurah) {
  const out: Record<string, Seg[][]> = {};
  for (const [a, wm] of [...am].sort((x, y) => x[0] - y[0])) out[a] = [...wm].sort((x, y) => x[0] - y[0]).map(([, segs]) => segs);
  writeFileSync(`public/data/qseg/${s}.json`, JSON.stringify({ v: 1, a: out }));
}
console.log(`${n} segments in ${bySurah.size} sūrahs`);
