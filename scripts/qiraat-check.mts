// Prints the qirāʾāt cards for a few āyāt from the live sources, to check lib/qiraat.ts.
// npx tsx scripts/qiraat-check.mts 2:9 1:4 2:185
import { buildCards, type BaseWord, type UpWord } from "../lib/qiraat";

const hafs = async (key: string): Promise<BaseWord[]> => {
  const d = await (await fetch(`https://api.quran.com/api/v4/verses/by_key/${key}?words=true&word_fields=text_qpc_hafs`)).json();
  return d.verse.words.filter((w: { char_type_name: string }) => w.char_type_name === "word").map((w: { text_qpc_hafs: string }) => ({ text: w.text_qpc_hafs }));
};
const rd = async (s: number, a: number): Promise<UpWord[]> => a < 1 ? [] : (await fetch(`https://api.quranpedia.net/v1/ayah/${s}/${a}/qiraat`)).json();

for (const key of process.argv.slice(2)) {
  const [s, a] = key.split(":").map(Number);
  const out = buildCards(key, await hafs(key), await rd(s, a), await rd(s, a - 1));
  console.log(`== ${key}  recorded: ${out.recorded}  cards: ${out.cards.length}`);
  for (const c of out.cards) {
    const text = c.segs.map((g) => (g.diff ? `[${g.text}]` : g.text) + (g.note ? `{${g.note}}` : "")).join(" ");
    console.log(`  ${c.reader.en.padEnd(16)} ${c.narrators.map((n) => n.en).join("+").padEnd(26)} ${c.differs ? "≠" : "="} ${text}`);
  }
}
