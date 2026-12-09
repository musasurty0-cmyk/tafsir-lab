/**
 * Loads the A-level curriculum into AlCurriculum (sql 036).
 *
 *   npx tsx --env-file=.env scripts/alevel-curriculum.mts <path to alevel.json>
 *
 * The file is built outside this repository, because it holds the boards'
 * own specification text and the repository is public. Each load bumps the
 * version, which the app's cache keys on. Ids of objectives must never
 * change between loads: evidence is stored against them.
 */

import { readFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { asCurriculum } from "../lib/alevel/curriculum.ts";

const path = process.argv[2];
if (!path) { console.error("Usage: alevel-curriculum.mts <alevel.json>"); process.exit(1); }
const data = JSON.parse(readFileSync(path, "utf8"));
const c = asCurriculum(data);
if (!c) { console.error("That file isn't a curriculum (v1)."); process.exit(1); }

const db = new PrismaClient();
const prev = await db.alCurriculum.findUnique({ where: { id: "alevel" } });
if (prev) {
  /* Refuse to drop an objective someone may have evidence for. */
  const before = asCurriculum(prev.data);
  const now = new Set(c.subjects.flatMap((s) => s.objectives.map((o) => o.id)));
  const gone = (before?.subjects ?? []).flatMap((s) => s.objectives.map((o) => o.id)).filter((id) => !now.has(id));
  if (gone.length && !process.env.ALLOW_REMOVED) {
    const used = await db.alEvidence.count({ where: { objectiveId: { in: gone } } });
    if (used) { console.error(`${gone.length} objectives would disappear and ${used} pieces of evidence point at them, e.g. ${gone.slice(0, 5).join(", ")}. Set ALLOW_REMOVED=1 to load anyway.`); process.exit(1); }
  }
}
const version = (prev?.version ?? 0) + 1;
await db.alCurriculum.upsert({
  where: { id: "alevel" },
  create: { id: "alevel", version, data },
  update: { version, data, builtAt: new Date() },
});
for (const s of c.subjects) console.log(`${s.name}: ${s.units.length} units, ${s.objectives.length} objectives`);
console.log(`Loaded as version ${version}.`);
await db.$disconnect();
