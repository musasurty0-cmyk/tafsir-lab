// A check of party/ink.ts against real SQLite (node:sqlite):
//   npx tsx party/ink.check.mts
// Saves, edits, erasures, imports and wipes give the right answers, before and
// after a room wakes; an unchanged poll reads no strokes; a wake reads one row
// per bucket, not per stroke; and a room still stored one row per stroke moves
// into buckets exactly, keeping the drawing order.
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import { TRASH_DAYS, ensureInk, importInk, inkSummary, loadInk, purgeTrash, readInk, restoreTrash, saveInk, strokesOf, trashSummary, wipeInk, type InkCache, type InkSql } from "./ink.ts";

function sqlOf(db: DatabaseSync): InkSql & { rows: number } {
  const o = {
    rows: 0,
    exec(q: string, ...b: unknown[]) {
      const r = db.prepare(q).all(...(b as never[])) as Record<string, unknown>[];
      o.rows += r.length;
      return Object.assign(r[Symbol.iterator](), { toArray: () => r }) as never;
    },
  };
  return o;
}

const A = { uid: "a", name: "Aisha", canWrite: true };
const B = { uid: "b", name: "Bilal", canWrite: true };
const st = (id: string, x = 1) => ({ id, color: "#000", width: 2, points: [{ x, y: 1 }, { x: x + 1, y: 2 }] });
const ids = (list: { id: string }[]) => list.map((s) => s.id);

const db = new DatabaseSync(":memory:");
const sql = sqlOf(db);
ensureInk(sql);
let c: InkCache = loadInk(sql);
const wake = () => { c = loadInk(sql); };                 // a room waking: memory gone, storage kept
const read = async (me: typeof A, mine: string | null, others: string | null) => JSON.parse(await readInk(sql, c, me, mine, others).text());
const save = async (me: typeof A, body: object) => { strokesOf(sql, c); return JSON.parse(await saveInk(sql, c, me, body).text()); };

// A draws; it is the page's first ink.
let r = await save(A, { strokes: [st("1"), st("2")], surface: "editor", base: "0" });
assert.equal(r.ok, true); assert.equal(r.first, true);
let rb = await read(B, null, null);
assert.deepEqual(ids(rb.otherLayers[0].strokes), ["1", "2"]);
assert.equal(rb.otherLayers[0].authorName, "Aisha");
let ra = await read(A, null, null);
assert.deepEqual(ids(ra.myStrokes), ["1", "2"]);

// Nothing new after a wake: heads only, no stroke read.
wake();
let before = sql.rows;
assert.equal((await read(B, rb.mine, rb.others)).unchanged, true);
assert.ok(sql.rows - before <= 2, `an unchanged poll read ${sql.rows - before} rows`);

// Edit 1 (keeps its place), erase 2, add 3; B draws on the canvas.
r = await save(A, { strokes: [st("1", 9), st("3")], deletedIds: ["2"], surface: "editor", base: ra.mine });
assert.equal(r.first, undefined);
await save(B, { strokes: [st("x")], surface: "canvas" });
rb = await read(B, rb.mine, rb.others);
assert.deepEqual(ids(rb.otherLayers[0].strokes), ["1", "3"]);
assert.notDeepEqual(rb.otherLayers[0].strokes[0], ra.myStrokes[0], "the edit to stroke 1 was kept");
assert.deepEqual(ids(rb.myStrokes), ["x"]);

// Same answers after a wake, read from the buckets.
wake();
const rb2 = await read(B, null, null);
assert.deepEqual(rb2.otherLayers, rb.otherLayers);
assert.deepEqual(rb2.myStrokes, rb.myStrokes);

// Many strokes: a wake reads one row per bucket, not one per stroke.
const many = Array.from({ length: 1200 }, (_, i) => st(`m${i}`, i));
for (let i = 0; i < many.length; i += 100) await save(A, { strokes: many.slice(i, i + 100), surface: "canvas" });
wake();
before = sql.rows;
const big = await read(B, null, null);
const woke = sql.rows - before;
assert.equal(big.otherLayers[0].strokes.length, 1202);
assert.deepEqual(ids(big.otherLayers[0].strokes).slice(0, 4), ["1", "3", "m0", "m1"]);
assert.ok(woke <= 12, `a wake read ${woke} rows for 1,203 strokes`);
console.log(`1,203 strokes: a wake reads ${woke} rows`);

// Erasing from an early bucket, after a wake, keeps everything else in order.
await save(A, { strokes: [], deletedIds: ["m5", "3"], surface: "canvas" });
wake();
const after = await read(B, null, null);
assert.equal(after.otherLayers[0].strokes.length, 1200);
assert.deepEqual(ids(after.otherLayers[0].strokes).slice(0, 4), ["1", "m0", "m1", "m2"]);

// Import replaces A's ink wholesale; wipe removes B's.
importInk(sql, c, "a", "Aisha", Date.now() + 1000, [st("i1"), st("i2"), st("i1", 5)]);
wipeInk(sql, c, "b");
ra = await read(A, null, null);
assert.deepEqual(ids(ra.myStrokes), ["i2", "i1"]);
assert.deepEqual(ra.otherLayers, []);
wake();
assert.deepEqual(ids((await read(A, null, null)).myStrokes), ["i2", "i1"]);
assert.deepEqual(inkSummary(sql, c).map((x) => [x.author, x.count, x.ids]), [["a", 2, "i2,i1"]]);

// Wipe all.
wipeInk(sql, c);
const empty = await read(B, null, null);
assert.deepEqual(empty.myStrokes, []); assert.deepEqual(empty.otherLayers, []);
console.log("buckets: ok");

// ── Scoped reads: one Mushaf page at a time, or the editor's ink alone ──
{
  const sdb = new DatabaseSync(":memory:");
  const ssql = sqlOf(sdb);
  ensureInk(ssql);
  c = loadInk(ssql);
  const onPage = (id: string, mushafPage?: number) => ({ ...st(id), ...(mushafPage === undefined ? {} : { mushafPage }) });
  const sv = async (me: typeof A, strokes: object[], surface: string) => { strokesOf(ssql, c); return JSON.parse(await saveInk(ssql, c, me, { strokes, surface }).text()); };
  // 600 strokes on page 551 first (whole buckets of them), then page 552, a page-less one, and editor ink.
  for (let i = 0; i < 600; i += 100) await sv(A, Array.from({ length: 100 }, (_, k) => onPage(`p551-${i + k}`, 551)), "canvas");
  await sv(A, [onPage("p552-a", 552), onPage("p552-b", 552), onPage("nopage")], "canvas");
  await sv(A, [st("ed-1")], "editor");
  await sv(B, [onPage("b552", 552), onPage("b551", 551)], "canvas");
  const rd = async (me: typeof A, scope?: object) => JSON.parse(await readInk(ssql, c, me, null, null, undefined, scope as never).text());

  const all = await rd(A);
  assert.equal(all.myStrokes.length, 604);
  let r552 = await rd(A, { surface: "canvas", mushafPage: 552 });
  assert.deepEqual(ids(r552.myStrokes), ["p552-a", "p552-b", "nopage"]);
  assert.deepEqual(ids(r552.otherLayers[0].strokes), ["b552"]);
  const ed = await rd(A, { surface: "editor" });
  assert.deepEqual(ids(ed.myStrokes), ["ed-1"]);
  assert.deepEqual(ed.otherLayers, [], "an author with nothing in scope sends no layer");
  // After a wake, a page-552 read touches only the buckets that hold page-552 ink.
  c = loadInk(ssql);
  strokesOf(ssql, c);
  const before = ssql.rows;
  r552 = await rd(A, { surface: "canvas", mushafPage: 552 });
  const touched = ssql.rows - before;
  assert.deepEqual(ids(r552.myStrokes), ["p552-a", "p552-b", "nopage"]);
  assert.ok(touched <= 2, `a page-552 read read ${touched} bucket rows`);
  // An edit that moves a stroke to another page moves it between scopes.
  await sv(A, [onPage("p552-a", 551)], "canvas");
  assert.deepEqual(ids((await rd(A, { surface: "canvas", mushafPage: 552 })).myStrokes), ["p552-b", "nopage"]);
  assert.ok(ids((await rd(A, { surface: "canvas", mushafPage: 551 })).myStrokes).includes("p552-a"));
  console.log(`scoped reads: one Mushaf page, or the editor alone; a page read touched ${touched} of ${3 + 1} bucket rows: ok`);
}

// ── A page far past the old 48 MB ceiling still takes new strokes, and its reply streams whole ──
{
  const big = new DatabaseSync(":memory:");
  const bsql = sqlOf(big);
  ensureInk(bsql);
  c = loadInk(bsql);
  const fat = (i: number) => ({ id: `f${i}`, color: "#000", width: 2, points: Array.from({ length: 9000 }, (_, k) => ({ x: k + i, y: k })) });
  for (let i = 0; i < 360; i += 20) {
    strokesOf(bsql, c);
    await saveInk(bsql, c, A, { strokes: Array.from({ length: 20 }, (_, k) => fat(i + k)), surface: "canvas" }).text();
  }
  const mb = (c.size / 1e6).toFixed(0);
  assert.ok(c.size > 48_000_000, `test page is only ${mb} MB`);
  strokesOf(bsql, c);
  const res = JSON.parse(await saveInk(bsql, c, A, { strokes: [st("after-the-ceiling")], surface: "canvas" }).text());
  assert.equal(res.ok, true, "a new stroke on a page past 48 MB is accepted");
  c = loadInk(bsql);                                   // a wake: only the index comes back into memory
  const reply = await readInk(bsql, c, B, null, null).text();
  const parsed = JSON.parse(reply);
  assert.equal(parsed.otherLayers[0].strokes.length, 361);
  assert.equal(parsed.otherLayers[0].strokes.at(-1).id, "after-the-ceiling");
  assert.deepEqual(ids(parsed.otherLayers[0].strokes).slice(0, 3), ["f0", "f1", "f2"]);
  console.log(`${mb} MB page: new strokes accepted, reply streamed whole (${(reply.length / 1e6).toFixed(0)} MB): ok`);
}

// ── An old room, one row per stroke, moves into buckets on first use ──
const old = new DatabaseSync(":memory:");
const osql = sqlOf(old);
ensureInk(osql);
const ins = old.prepare(`INSERT INTO ink_stroke (author, id, surface, data) VALUES (?, ?, ?, ?)`);
for (let i = 0; i < 600; i++) ins.run(i % 3 ? "a" : "b", `o${i}`, "canvas", JSON.stringify(st(`o${i}`, i)));
old.prepare(`INSERT INTO ink_head (author, updated, name) VALUES ('a', 5, 'Aisha'), ('b', 6, 'Bilal')`).run();
c = loadInk(osql);
const oa = JSON.parse(await readInk(osql, c, A, null, null).text());
assert.deepEqual(ids(oa.myStrokes), Array.from({ length: 600 }, (_, i) => i).filter((i) => i % 3).map((i) => `o${i}`));
assert.deepEqual(ids(oa.otherLayers[0].strokes), Array.from({ length: 600 }, (_, i) => i).filter((i) => !(i % 3)).map((i) => `o${i}`));
assert.equal((old.prepare(`SELECT COUNT(*) AS n FROM ink_stroke`).get() as { n: number }).n, 0);
const buckets = (old.prepare(`SELECT COUNT(*) AS n FROM ink_bucket`).get() as { n: number }).n;
c = loadInk(osql);
const ob = JSON.parse(await readInk(osql, c, B, null, null).text());
assert.deepEqual(ob.otherLayers[0].strokes, oa.myStrokes);
console.log(`old room: 600 strokes moved into ${buckets} buckets, order kept: ok`);

// ── The recycle bin: erased and wiped ink is kept, and can be put back ──
{
  const tdb = new DatabaseSync(":memory:");
  const tsql = sqlOf(tdb);
  ensureInk(tsql);
  let tc = loadInk(tsql);
  const tsave = async (me: typeof A, body: object) => { strokesOf(tsql, tc); return JSON.parse(await saveInk(tsql, tc, me, body).text()); };
  const tread = async (me: typeof A) => JSON.parse(await readInk(tsql, tc, me, null, null).text());
  await tsave(A, { strokes: [st("t1"), st("t2"), st("t3")], surface: "canvas" });
  await tsave(B, { strokes: [st("u1")], surface: "canvas" });

  // An erase empties the page but fills the bin.
  await tsave(A, { strokes: [], surface: "canvas", deletedIds: ["t2", "t3"] });
  assert.deepEqual(ids((await tread(A)).myStrokes), ["t1"]);
  assert.equal(tc.trashed, true, "the room is told to set its clear-out alarm");
  assert.deepEqual(trashSummary(tsql).map((t) => [t.author, t.why, t.strokes]), [["a", "erase", 2]]);
  // Re-sent tombstones (every save carries them) do not bin anything twice.
  await tsave(A, { strokes: [st("t4")], surface: "canvas", deletedIds: ["t2", "t3"] });
  assert.equal(trashSummary(tsql)[0].strokes, 2);

  // A wiped page keeps everyone's ink in the bin.
  wipeInk(tsql, tc);
  tc = loadInk(tsql);
  assert.equal((await tread(A)).myStrokes.length, 0);
  const bin = Object.fromEntries(trashSummary(tsql).map((t) => [t.author + ":" + t.why, t.strokes]));
  assert.deepEqual(bin, { "a:erase": 2, "a:wipe": 2, "b:wipe": 1 });

  // Restore everything: the wipe and the erase come back, nothing doubled.
  const before = (await tread(A)).mine;
  strokesOf(tsql, tc);
  const res = restoreTrash(tsql, tc);
  assert.deepEqual(res, { restored: 5, skipped: 0 });
  const back = await tread(A);
  assert.deepEqual(ids(back.myStrokes).sort(), ["t1", "t2", "t3", "t4"]);
  assert.notEqual(back.mine, before, "a restore moves the version, so open copies re-read");
  assert.deepEqual(ids(back.otherLayers[0].strokes), ["u1"]);
  assert.equal(back.otherLayers[0].authorName, "Bilal");
  assert.equal(trashSummary(tsql).length, 0, "restored ink leaves the bin");

  // Restore only what one author erased, and never doubles a stroke already there.
  await tsave(A, { strokes: [], surface: "canvas", deletedIds: ["t1"] });
  await tsave(B, { strokes: [], surface: "canvas", deletedIds: ["u1"] });
  strokesOf(tsql, tc);
  assert.deepEqual(restoreTrash(tsql, tc, { author: "b", why: "erase" }), { restored: 1, skipped: 0 });
  assert.deepEqual(ids((await tread(A)).myStrokes).sort(), ["t2", "t3", "t4"]);
  await tsave(A, { strokes: [st("t1")], surface: "canvas" });         // drawn again with the same id
  strokesOf(tsql, tc);
  assert.deepEqual(restoreTrash(tsql, tc), { restored: 0, skipped: 1 });

  // After TRASH_DAYS the bin empties; before, it keeps everything.
  await tsave(A, { strokes: [], surface: "canvas", deletedIds: ["t4"] });
  assert.ok(purgeTrash(tsql) !== null);
  assert.equal(trashSummary(tsql).length, 1);
  assert.equal(purgeTrash(tsql, Date.now() + (TRASH_DAYS + 1) * 86_400_000), null);
  assert.equal(trashSummary(tsql).length, 0);
  console.log("recycle bin: erase and wipe kept, restored exactly, emptied after 30 days: ok");
}
