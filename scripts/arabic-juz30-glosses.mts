/**
 * Meanings for the Qur'an words of Juz ʿAmma, so a sūrah lesson's words are reviewed with the meaning
 * they were learnt with. The corpus file's gloss for a dictionary form comes from one occurrence
 * anywhere in the Qur'an ("shall i bear a child" for وَلَدَ); this takes Quran.com's word-by-word
 * English most often given to the form across Juz ʿAmma instead (ties: the first seen). Reads through the app's own Qur'an API.
 * Usage: (dev server on :3000) npx tsx scripts/arabic-juz30-glosses.mts
 */
import { writeFileSync, readFileSync } from "node:fs";
const occ = JSON.parse(readFileSync("lib/arabic-course/quran-occ.json", "utf8")) as Record<string, string[]>;
const pos = new Map<string, string>();
for (const [unit, refs] of Object.entries(occ)) for (const r of refs) if (Number(r.split(":")[0]) >= 78) pos.set(r, unit);
const out: Record<string, string> = {};
const firstAt = new Map<string, string>();
const tally = new Map<string, Map<string, number>>();
for (let page = 582; page <= 604; page++) {
  const res = await fetch(`http://localhost:3000/api/quran/page/${page}?v=2`);
  if (!res.ok) throw new Error(`page ${page}: ${res.status}`);
  const { verses } = await res.json() as { verses: { verse_key: string; words: { position: number; char_type_name: string; translation?: { text?: string } }[] }[] };
  for (const v of verses) {
    if (Number(v.verse_key.split(":")[0]) < 78) continue;
    for (const w of v.words) {
      if (w.char_type_name !== "word") continue;
      const key = `${v.verse_key}:${w.position}`;
      const unit = pos.get(key);
      const g = w.translation?.text?.trim();
      if (!unit || !g) continue;
      const k = g.replace(/[()]/g, "").replace(/\s+/g, " ").trim().toLowerCase();
      const t = tally.get(unit) ?? new Map<string, number>(); t.set(k, (t.get(k) ?? 0) + 1); tally.set(unit, t);
      if (!firstAt.has(unit)) firstAt.set(unit, key);
    }
  }
}
for (const [unit, t] of tally) out[unit] = [...t].sort((a, b) => b[1] - a[1])[0][0];
writeFileSync("lib/arabic-course/quran-gloss-juz30.json", JSON.stringify(out));
console.log("units with a Juz ʿAmma meaning:", Object.keys(out).length);
for (const u of ["كون|كانَ", "ولد|وَلَدَ", "أحد|أَحَد", "|PRON:3MS"]) console.log(u, "→", out[u], firstAt.get(u));
