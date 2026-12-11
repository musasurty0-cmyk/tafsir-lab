/**
 * Build the Arabic course from its private content repo and load it into
 * ArContent (docs/arabic/implementation-status.md, D2).
 *
 *   npx tsx --env-file=.env scripts/arabic-course.mts <contentDir>            validate + load
 *   npx tsx scripts/arabic-course.mts <contentDir> --dry                      validate only
 *   npx tsx scripts/arabic-course.mts <contentDir> --report                   also write docs/arabic/content-coverage.md
 *
 * <contentDir>/index.ts must default-export a CourseSource. Loading is
 * idempotent: rows are upserted, and the course version only moves when the
 * built content actually changed. User tables are never touched. Rows for
 * content that no longer exists are kept (progress may point at them) unless
 * --prune is given.
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { buildCourse, type CourseSource } from "../lib/arabic-course/build";
import type { UnitTable } from "../lib/arabic-course/stats";

const [dirArg, ...flags] = process.argv.slice(2);
if (!dirArg) { console.error("usage: arabic-course.mts <contentDir> [--dry] [--report] [--prune]"); process.exit(2); }
const dir = resolve(dirArg);
const dry = flags.includes("--dry");

const src = (await import(pathToFileURL(join(dir, "index.ts")).href)).default as CourseSource;
const units = (JSON.parse(readFileSync("lib/arabic-course/quran-units.json", "utf8")) as { units: Record<string, [number, "N" | "V" | "P", string]> }).units;
void (null as unknown as UnitTable);
const out = buildCourse(src, units);
const { errors, warnings, counts, quranMap } = out.report;
for (const w of warnings) console.warn("warn:", w);
for (const e of errors) console.error("ERROR:", e);
console.log("counts:", JSON.stringify(counts));
console.log("quran mapping:", JSON.stringify(quranMap));
if (flags.includes("--auto")) for (const m of out.report.autoMapped) console.log("auto:", m);
if (errors.length) { console.error(`${errors.length} errors; nothing loaded`); process.exit(1); }

const hashOf = (x: unknown) => createHash("sha256").update(JSON.stringify(x)).digest("hex");
// each lesson and rule carries its own content hash, so a draft started on an
// older text can be told apart (and the learner asked to restart it)
for (const r of out.rows) if (r.kind === "lesson" || r.kind === "rule") (r.data as { version: number }).version = parseInt(hashOf(r.data).slice(0, 7), 16); // 28 bits: fits INT4
const courseHash = hashOf(out.rows);

if (flags.includes("--report")) writeReport();

if (dry) { console.log("dry run: valid"); process.exit(0); }

const { PrismaClient } = await import("@prisma/client");
const db = new PrismaClient();
const meta = await db.arContent.findUnique({ where: { kind_id: { kind: "meta", id: "course" } } });
const prev = meta?.data as { version: number; hash: string } | undefined;
if (prev?.hash === courseHash) { console.log(`unchanged (v${prev.version})`); await db.$disconnect(); process.exit(0); }
const version = (prev?.version ?? 0) + 1;
const builtAt = new Date().toISOString();
(out.rows.find((r) => r.kind === "catalog")!.data as { version: number; builtAt: string }).version = version;
(out.rows.find((r) => r.kind === "catalog")!.data as { builtAt: string }).builtAt = builtAt;

for (const r of out.rows) {
  await db.arContent.upsert({
    where: { kind_id: { kind: r.kind, id: r.id } },
    create: { kind: r.kind, id: r.id, version, data: r.data as object },
    update: { version, data: r.data as object, builtAt: new Date() },
  });
}
if (flags.includes("--prune")) {
  const keep = new Set(out.rows.map((r) => `${r.kind}\u0000${r.id}`));
  const all = await db.arContent.findMany({ select: { kind: true, id: true } });
  for (const r of all) if (r.kind !== "meta" && !keep.has(`${r.kind}\u0000${r.id}`)) await db.arContent.delete({ where: { kind_id: r } });
}
await db.arContent.upsert({
  where: { kind_id: { kind: "meta", id: "course" } },
  create: { kind: "meta", id: "course", version, data: { version, hash: courseHash, builtAt, counts } },
  update: { version, data: { version, hash: courseHash, builtAt, counts }, builtAt: new Date() },
});
console.log(`loaded v${version}: ${out.rows.length} rows`);
await db.$disconnect();

function writeReport() {
  const c = counts;
  const topicNames = ["", "Identifying Things and People", "Identifying with Plurals and Duals", "Introducing Yourself", "Daily Life", "Food and Drink", "The Prayer", "Studies", "Professions", "Shopping", "The Weather", "Stories of the Prophets: Ibrahim", "Stories of the Prophets: Yusuf, Part 1", "Stories of the Prophets: Yusuf, Part 2"];
  const target = [0, 107, 19, 55, 93, 83, 65, 150, 109, 57, 59, 186, 141, 86];
  const byTopic = topicNames.slice(1).map((name, i) => {
    const t = i + 1;
    const ls = out.lexicon.filter((l) => l.topic === t);
    const forms = ls.reduce((s, l) => s + 1 + l.forms.length, 0);
    const taught = ls.filter((l) => l.lessons.length).length;
    return `| ${t} | ${name} | ${target[t]} | ${ls.length} | ${forms} | ${taught} |`;
  });
  const byLevel = src.levels.map((lv) => {
    const ch = out.catalog.chapters.filter((x) => x.levelId === lv.id);
    const ls = out.catalog.lessons.filter((x) => x.levelId === lv.id);
    const rs = out.catalog.rules.filter((x) => x.levelId === lv.id);
    return `| ${lv.id} ${lv.titleEn} | ${ch.length} | ${ls.length} | ${rs.length} | ${out.catalog.books.filter((b) => b.levelId === lv.id).length} |`;
  });
  const have = new Set(out.rules.map((r) => r.n));
  const missing = Array.from({ length: 110 }, (_, i) => i + 1).filter((n) => !have.has(n));
  const untaught = out.rules.flatMap((r) => r.stages.filter((s) => !s.lessonId).map((s) => `r${r.n}@${s.k}`));
  const books = out.catalog.books.map((b) => `| ${b.titleEn} | ${b.levelId} | ${b.availability} | ${b.chapters.length} | ${b.note ?? ""} |`);
  const md = `# Content coverage

Generated by \`npx tsx scripts/arabic-course.mts <contentDir> --report\` from the private content repo. Counts only; no course text is reproduced here.

## Totals
| | count |
|---|---|
${Object.entries(c).map(([k, v]) => `| ${k} | ${v} |`).join("\n")}

Every published lesson, rule and passage is **unreviewed by an expert Arabic teacher** unless its review field says otherwise. The content was written and self-checked during development; it has not had independent expert review.

## By level
| Level | chapters | lessons | rules (first taught here) | books |
|---|---|---|---|---|
${byLevel.join("\n")}

## Vocabulary by roadmap topic
"Target forms" is the roadmap appendix's count. "Entries" and "forms" are what the course lexicon actually holds for the topic; "taught" is entries introduced by a lesson so far.

| # | Topic | target forms | entries | forms | taught |
|---|---|---|---|---|---|
${byTopic.join("\n")}

## Grammar
- Rules authored: ${out.rules.length} of 110${missing.length ? ` (missing: ${missing.join(", ")})` : ""}
- Rule stages: ${c.ruleStages}; taught by a lesson: ${c.stagesTaught}${untaught.length ? `; not yet taught by any lesson: ${untaught.length}` : ""}
- Rule exercises: ${c.exercises}; lesson quiz questions: ${c.quizQuestions}

## Qur'an mapping
- Course lexemes mapped to a corpus unit: ${quranMap.manual} by hand, ${quranMap.auto} automatically (unique lemma + root match); ${quranMap.checkedAbsent} checked and not in the Qur'an; ${quranMap.none} unmapped.
- Corpus: lib/arabic-course/quran-units.json (77,399 of 77,429 words counted; the 30 not counted are the disconnected opening letters, which are not vocabulary).

## Library
| Book | level | availability | chapters | note |
|---|---|---|---|---|
${books.join("\n")}

## Warnings at build
${warnings.length ? warnings.map((w) => `- ${w}`).join("\n") : "- none"}
`;
  writeFileSync("docs/arabic/content-coverage.md", md);
  console.log("wrote docs/arabic/content-coverage.md");
}
