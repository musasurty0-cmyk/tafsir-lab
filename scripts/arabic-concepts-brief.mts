/** Lessons with their concept titles, one line each, for writing per-lesson content. Usage: <contentDir> [chapterPrefix] */
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
const [dir, prefix = ""] = process.argv.slice(2);
const mod = await import(pathToFileURL(resolve(dir, "index.ts")).href);
for (const ch of (mod.default ?? mod.content).chapters) {
  if (!ch.id.startsWith(prefix)) continue;
  for (const l of ch.lessons) if (l.concepts?.length) console.log(`${l.id} ${l.titleEn} :: ${l.concepts.map((c: { title: string }) => c.title).join(" | ")}`);
}
