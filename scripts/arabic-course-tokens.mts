// Dev aid: print how each reading word of the lessons whose id starts with <prefix> resolved.
//   npx tsx scripts/arabic-course-tokens.mts <contentDir> <prefix>
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { buildCourse, type CourseSource } from "../lib/arabic-course/build";
const [dir, prefix] = process.argv.slice(2);
const src = (await import(pathToFileURL(join(resolve(dir), "index.ts")).href)).default as CourseSource;
const units = JSON.parse(readFileSync("lib/arabic-course/quran-units.json", "utf8")).units;
const out = buildCourse(src, units);
for (const l of out.lessons.filter((x) => x.id.startsWith(prefix)))
  for (const s of l.reading.sentences)
    console.log(l.id.slice(-2), s.tokens.filter((t) => !t.p).map((t) => `${t.t}=${t.lex ?? "?"}${t.seg ? "[" + t.seg.map((g) => g.lex ?? "?").join("+") + "]" : ""}(${(t.chips ?? []).filter((c) => !["noun","verb","particle","sing","masc","fem"].includes(c)).join(",")})`).join("  "));
