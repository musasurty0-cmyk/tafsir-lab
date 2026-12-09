/**
 * Uploads the practice papers' question and worked-answer images to the
 * private R2 bucket (the /dunya bucket), under alevel/q/<paper>/q<n>.webp
 * and a<n>.webp.
 *
 *   npx tsx scripts/alevel-crops.mts <crops dir>
 *
 * The images are made outside this repository (~/alevel-data/build/
 * crop_questions.py) because the papers are private. Keys already uploaded
 * (crops/.stored.json) are skipped, so an interrupted run resumes. Refuses a
 * run that would take the bucket past 2 GB, the guard /dunya keeps too.
 */

import { readdirSync, readFileSync, statSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { exec } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(exec);
const BUCKET = "tafsir-lab-dunya";
const LIMIT = 2 * 1024 ** 3;
const dir = process.argv[2];
if (!dir) { console.error("Usage: alevel-crops.mts <crops dir>"); process.exit(1); }

const storedPath = join(dir, ".stored.json");
const stored: Record<string, number> = existsSync(storedPath) ? JSON.parse(readFileSync(storedPath, "utf8")) : {};
const files: { key: string; path: string; size: number }[] = [];
for (const paper of readdirSync(dir)) {
  const p = join(dir, paper);
  if (!statSync(p).isDirectory()) continue;
  for (const f of readdirSync(p)) if (f.endsWith(".webp")) {
    const path = join(p, f), size = statSync(path).size, key = `alevel/q/${paper}/${f}`;
    if (stored[key] !== size) files.push({ key, path, size });
  }
}
const adding = files.reduce((n, f) => n + f.size, 0);
const { stdout } = await run(`npx wrangler r2 bucket info ${BUCKET} --config party/wrangler.jsonc`).catch(() => ({ stdout: "" }));
const m = /([\d.]+)\s*(B|KB|MB|GB)/i.exec(stdout);
const now = m ? Number(m[1]) * { B: 1, KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3 }[m[2].toUpperCase() as "B"] : 0;
if (now + adding > LIMIT) { console.error(`Refusing: bucket ${Math.round(now / 1e6)} MB + ${Math.round(adding / 1e6)} MB would pass 2 GB.`); process.exit(1); }
console.log(`${files.length} images to upload (${Math.round(adding / 1e6)} MB); bucket now about ${Math.round(now / 1e6)} MB.`);

let done = 0, failed = 0;
const queue = [...files];
async function worker() {
  for (let f = queue.shift(); f; f = queue.shift()) {
    try {
      await run(`npx wrangler r2 object put "${BUCKET}/${f.key}" --file "${f.path}" --content-type image/webp --remote --config party/wrangler.jsonc`);
      stored[f.key] = f.size;
      if (++done % 25 === 0) { writeFileSync(storedPath, JSON.stringify(stored)); console.log(`${done} of ${files.length}`); }
    } catch (e) { failed++; console.error("failed", f.key, (e as Error).message.slice(0, 120)); }
  }
}
await Promise.all(Array.from({ length: 6 }, worker));
writeFileSync(storedPath, JSON.stringify(stored));
console.log(`Uploaded ${done}, failed ${failed}.`);
