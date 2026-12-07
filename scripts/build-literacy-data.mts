/**
 * Builds data/hadith/{riyad,adab,bulugh}.json for the literacy workspace from
 * rows of the freococo/sunnah_dataset (Hugging Face; sunnah.com's digital
 * text; CC BY-NC-SA 4.0), fetched separately into a JSON array of rows.
 *
 * Keeps ONLY the Arabic (chain and words as the dataset separates them), the
 * Arabic book and chapter titles, the numbering, the gradings with who gave
 * them, and the sunnah.com link. No English is kept: translations belong to
 * their translators. The text is copied verbatim; the only change is
 * trimming a stray "- " the dataset puts before chapter titles.
 *
 *   npx tsx scripts/build-literacy-data.mts <rows.json> <retrieved YYYY-MM-DD>
 */

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";

type Row = Record<string, string | null>;
const [, , input, retrieved] = process.argv;
if (!input || !/^\d{4}-\d{2}-\d{2}$/.test(retrieved ?? "")) {
  console.error("usage: npx tsx scripts/build-literacy-data.mts <rows.json> <YYYY-MM-DD>");
  process.exit(1);
}
const rows = JSON.parse(readFileSync(input, "utf8")) as Row[];

const BOOKS = [
  { id: "riyad", collection: "Riyad as-Salihin", title: "Riyāḍ al-Ṣāliḥīn", titleAr: "رياض الصالحين", work: "Riyāḍ al-Ṣāliḥīn, by Yaḥyā ibn Sharaf al-Nawawī (d. 676 AH)" },
  { id: "adab", collection: "Al-Adab Al-Mufrad", title: "al-Adab al-Mufrad", titleAr: "الأدب المفرد", work: "al-Adab al-Mufrad, by Muḥammad ibn Ismāʿīl al-Bukhārī (d. 256 AH)" },
  { id: "bulugh", collection: "Bulugh al-Maram", title: "Bulūgh al-Marām", titleAr: "بلوغ المرام", work: "Bulūgh al-Marām min Adillat al-Aḥkām, by Ibn Ḥajar al-ʿAsqalānī (d. 852 AH)" },
] as const;

const clean = (s: string | null | undefined) => (s ?? "").replace(/^\s*-\s*/, "").replace(/\s+/g, " ").trim();
const num = (s: string | null | undefined) => { const n = Number(s); return Number.isFinite(n) ? n : NaN; };

function grades(raw: string | null | undefined): { grade: string; by: string }[] {
  if (!raw) return [];
  try {
    const g = JSON.parse(raw) as unknown;
    if (!Array.isArray(g)) return [];
    return g.map((x) => {
      const o = (x ?? {}) as Record<string, unknown>;
      const grade = String(o.status ?? o.grade ?? o.verdict ?? "").trim();
      const by = String(o.scholar ?? o.graded_by ?? o.grader ?? "").trim();
      return { grade, by };
    }).filter((x) => x.grade);
  } catch { return []; }
}

const outDir = path.join(process.cwd(), "data", "hadith");
mkdirSync(outDir, { recursive: true });

for (const b of BOOKS) {
  /* Riyāḍ and al-Adab number their hadith once through the book; Bulūgh's
     numbers restart, so sunnah.com's own id is its unique key. The dataset's
     row order is the book's order. */
  const keyOf = (r: Row) => num(b.id === "bulugh" ? r.sunnah_id : r.hadith_id);
  const mine = rows.filter((r) => r.collection === b.collection)
    .sort((x, y) => num(x.freococo_id) - num(y.freococo_id));
  const parts: { n: number; ar: string; chapters: { n: number; ar: string; hadith: unknown[] }[] }[] = [];
  const seen = new Set<string>();
  let skipped = 0;
  for (const r of mine) {
    const id = keyOf(r);
    const key = `${id}`;
    if (!Number.isFinite(id) || seen.has(key)) { skipped++; continue; }
    seen.add(key);
    const partAr = clean(r.book_ar) || clean(r.book_en);
    let part = parts[parts.length - 1];
    if (!part || part.ar !== partAr) { part = { n: parts.length + 1, ar: partAr, chapters: [] }; parts.push(part); }
    const chAr = clean(r.chapter_ar);
    const chNo = num(r.chapter_no);
    let ch = part.chapters[part.chapters.length - 1];
    if (!ch || ch.ar !== chAr) { ch = { n: Number.isFinite(chNo) ? chNo : part.chapters.length + 1, ar: chAr, hadith: [] }; part.chapters.push(ch); }
    const sanad = (r.arabic_sanad ?? "").trim();
    const matn = (r.arabic_matn ?? "").trim();
    ch.hadith.push({
      id, n: Number.isFinite(num(r.hadith_id)) ? num(r.hadith_id) : id,
      sanad, matn: matn || (r.arabic_full ?? "").trim(),
      grades: grades(r.gradings), url: r.url ?? "",
    });
  }
  // Chapter numbers must be unique within a part for the "part.chapter" key; renumber in order if not.
  for (const p of parts) {
    const ns = p.chapters.map((c) => c.n);
    if (new Set(ns).size !== ns.length) p.chapters.forEach((c, i) => { c.n = i + 1; });
  }
  const file = {
    id: b.id, title: b.title, titleAr: b.titleAr,
    provenance: {
      work: b.work,
      edition: "The digital Arabic text on sunnah.com",
      dataset: "freococo/sunnah_dataset on Hugging Face (https://huggingface.co/datasets/freococo/sunnah_dataset)",
      licence: "CC BY-NC-SA 4.0 (https://creativecommons.org/licenses/by-nc-sa/4.0/)",
      retrieved,
      kept: "Arabic text (chain and words as the dataset separates them), Arabic book and chapter titles, numbering, gradings with their graders, and the sunnah.com link. No translation.",
    },
    books: parts,
  };
  writeFileSync(path.join(outDir, `${b.id}.json`), JSON.stringify(file));
  const total = parts.reduce((n, p) => n + p.chapters.reduce((m, c) => m + c.hadith.length, 0), 0);
  const graded = parts.reduce((n, p) => n + p.chapters.reduce((m, c) => m + c.hadith.filter((h) => (h as { grades: unknown[] }).grades.length).length, 0), 0);
  console.log(`${b.id}: ${total} hadith, ${parts.length} books, ${parts.reduce((n, p) => n + p.chapters.length, 0)} chapters, ${graded} graded, ${skipped} duplicates skipped`);
}
