/**
 * GET /api/qiraat/[surah]/[ayah]
 *
 * The āyah as each of the ten readers reads it (lib/qiraat.ts): Ḥafṣ's words
 * from api.quran.com, the differences from Quranpedia's qirāʾāt service, for
 * this āyah and the one before (a difference across the break is filed under
 * the earlier āyah). Both are cached for a day; the Qur'an and its readings do
 * not change, and corrections upstream arrive within that.
 */

import { NextRequest, NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { ayahCount } from "@/lib/quran-meta";
import { buildCards, type BaseWord, type UpWord } from "@/lib/qiraat";

const QF = "https://api.quran.com/api/v4";
const QP = "https://api.quranpedia.net/v1";

async function _hafs(key: string): Promise<BaseWord[]> {
  const r = await fetch(`${QF}/verses/by_key/${key}?words=true&word_fields=text_qpc_hafs`, { headers: { Accept: "application/json" } });
  if (!r.ok) throw new Error(`quran.com ${r.status}`);
  const d = await r.json() as { verse?: { words?: { char_type_name?: string; text_qpc_hafs?: string }[] } };
  return (d.verse?.words ?? []).filter((w) => w.char_type_name === "word" && w.text_qpc_hafs).map((w) => ({ text: w.text_qpc_hafs! }));
}
async function _readings(surah: number, ayah: number): Promise<UpWord[]> {
  const r = await fetch(`${QP}/ayah/${surah}/${ayah}/qiraat`, { headers: { Accept: "application/json", "User-Agent": "TafsirLab" } });
  if (!r.ok) throw new Error(`quranpedia ${r.status}`);
  const d = await r.json();
  return Array.isArray(d) ? d as UpWord[] : [];
}
const hafs = unstable_cache(_hafs, ["qiraat-hafs"], { revalidate: 86400 });
const readings = unstable_cache(_readings, ["qiraat-readings"], { revalidate: 86400 });

export async function GET(_req: NextRequest, { params }: { params: Promise<{ surah: string; ayah: string }> }) {
  const p = await params;
  const surah = Number(p.surah), ayah = Number(p.ayah);
  if (!Number.isInteger(surah) || surah < 1 || surah > 114 || !Number.isInteger(ayah) || ayah < 1 || ayah > ayahCount(surah)) {
    return NextResponse.json({ error: "No such āyah" }, { status: 400 });
  }
  try {
    const [base, here, before] = await Promise.all([
      hafs(`${surah}:${ayah}`),
      readings(surah, ayah),
      ayah > 1 ? readings(surah, ayah - 1) : Promise.resolve([] as UpWord[]),
    ]);
    if (!base.length) throw new Error("no text");
    return NextResponse.json(buildCards(`${surah}:${ayah}`, base, here, before), {
      headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" },
    });
  } catch {
    return NextResponse.json({ error: "The readings could not be fetched. Try again." }, { status: 502 });
  }
}
