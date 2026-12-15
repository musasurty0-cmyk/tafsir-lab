/**
 * Print a chapter compactly for writing its recap: lesson titles, new words and the
 * reading lines (annotations stripped). Usage: npx tsx scripts/arabic-chapter-brief.mts <contentDir> <chapterId>
 */
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
const [dir, id] = process.argv.slice(2);
const mod = await import(pathToFileURL(resolve(dir, "index.ts")).href);
const content = mod.default ?? mod.content;
const ch = content.chapters.find((c: { id: string }) => c.id === id);
if (!ch) { console.error("no chapter", id, content.chapters.map((c: { id: string }) => c.id).join(" ")); process.exit(1); }
console.log(`# ${ch.id} ${ch.titleEn} | ${ch.titleAr}`);
for (const l of ch.lessons) {
  console.log(`## ${l.id} ${l.titleEn} | words: ${(l.words ?? []).join(",")}`);
  for (const ln of (l.reading?.lines ?? []).slice(0, Number(process.env.N ?? 99))) console.log(`  ${ln.ar.replace(/\{[^}]*\}/g, "")} | ${ln.en}`);
}
