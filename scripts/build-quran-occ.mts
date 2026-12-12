/**
 * Build lib/arabic-course/quran-occ.json: for every Qur'an vocabulary unit
 * (decision D4, same keys as quran-units.json) the places it occurs, as
 * "s:a:w" word references, in Mushaf order. Read from public/data/qseg.
 *
 *   npx tsx scripts/build-quran-occ.mts
 */
import { readFileSync, writeFileSync } from "node:fs";
import { unitOf, type CorpusSeg } from "../lib/arabic-course/corpus";

const occ: Record<string, string[]> = {};
let n = 0;
for (let s = 1; s <= 114; s++) {
  const a = (JSON.parse(readFileSync(`public/data/qseg/${s}.json`, "utf8")) as { a: Record<string, CorpusSeg[][]> }).a;
  for (const [ayah, words] of Object.entries(a).sort((x, y) => Number(x[0]) - Number(y[0]))) {
    words.forEach((segs, i) => {
      const u = unitOf(segs);
      if (!u) return;
      (occ[u] ??= []).push(`${s}:${ayah}:${i + 1}`);
      n++;
    });
  }
}
writeFileSync("lib/arabic-course/quran-occ.json", JSON.stringify(occ));
console.log(`${Object.keys(occ).length} units, ${n} occurrences`);
