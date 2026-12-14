// How much of each available book a learner can read at the end of its level: the share of word tokens
// whose lexeme is taught by a lesson at or before that level, and the commonest words that are not.
//   npx tsx scripts/arabic-book-coverage.mts <contentDir> [--curve] [--at=L4]
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { buildCourse, type CourseSource } from "../lib/arabic-course/build";
import type { BuiltBookChapter } from "../lib/arabic-course/types";
const src = (await import(pathToFileURL(join(resolve(process.argv[2]), "index.ts")).href)).default as CourseSource;
const out = buildCourse(src, JSON.parse(readFileSync("lib/arabic-course/quran-units.json", "utf8")).units);
const order = ["L1", "L2", "L3", "L4", "L5", "L6"];
const taughtBy = new Map<string, number>(); // lexeme → level index where first taught
for (const l of out.lessons) for (const w of l.words) if (!taughtBy.has(w)) taughtBy.set(w, order.indexOf(l.levelId));
const chapters = out.rows.filter((r) => r.kind === "bookch").map((r) => r.data as BuiltBookChapter);
for (const b of src.books.filter((x) => x.availability !== "unavailable")) {
  // --at=L4 measures every book at the end of a later level instead of its own
  const at = process.argv.find((x) => x.startsWith("--at="))?.slice(5);
  const lv = at ? Math.max(order.indexOf(at), order.indexOf(b.levelId)) : order.indexOf(b.levelId);
  let total = 0, known = 0; const miss = new Map<string, number>();
  for (const c of chapters.filter((c) => c.bookId === b.id)) for (const s of c.sentences) for (const t of s.tokens) {
    if (t.p) continue; total++;
    const ids = t.seg ? t.seg.map((g) => g.lex).filter(Boolean) as string[] : t.lex ? [t.lex] : [];
    const stem = t.lex;
    const ok = !!stem && (taughtBy.get(stem) ?? 99) <= lv && ids.every((i) => i.startsWith("suf_") || (taughtBy.get(i) ?? (["wa", "fa", "bi", "li", "ka", "al"].includes(i) ? 0 : 99)) <= lv);
    if (ok) known++; else { const k = stem ? `${t.t}(${stem})` : t.t; miss.set(k, (miss.get(k) ?? 0) + 1); }
  }
  console.log(`${b.levelId} ${b.titleEn}: ${known}/${total} words known (${Math.round((100 * known) / total)}%)`);
  console.log("   commonest unknown:", [...miss].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([w, n]) => `${w}×${n}`).join("  "));
}
if (process.argv.includes("--curve")) for (const b of src.books.filter((x) => x.availability !== "unavailable")) {
  const lv = order.indexOf(b.levelId); const miss = new Map<string, number>(); let total = 0, known = 0;
  for (const c of chapters.filter((c) => c.bookId === b.id)) for (const s of c.sentences) for (const t of s.tokens) {
    if (t.p) continue; total++;
    const key = t.lex ?? t.t.replace(/[ً-ْٰ]/g, "").replace(/^(و|ف)/, "");
    if (t.lex && (taughtBy.get(t.lex) ?? 99) <= lv) known++; else miss.set(key, (miss.get(key) ?? 0) + 1);
  }
  const sorted = [...miss.values()].sort((a, b) => b - a); let acc = known;
  const at = (n: number) => { let a = known; for (const v of sorted.slice(0, n)) a += v; return Math.round((100 * a) / total); };
  console.log(`${b.titleEn}: ${miss.size} distinct unknown items; teach 25 → ${at(25)}%, 50 → ${at(50)}%, 100 → ${at(100)}%, 200 → ${at(200)}%`);
}
