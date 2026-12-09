/**
 * Reading an Anki collection (.apkg / .colpkg) in the browser, once sql.js
 * has opened its SQLite file. Both layouts are read:
 *   - the older one (collection.anki2 / .anki21), where note types, decks and
 *     templates are JSON in the `col` table;
 *   - the newer one (collection.anki21b, Anki 2.1.50+), with tables for note
 *     types, fields, templates and decks, the templates as protobuf.
 * Cards are rendered from their own templates ({{Field}}, {{FrontSide}},
 * {{cloze:Field}}, {{#Field}}…{{/Field}}). Audio and typing boxes are left
 * out. Scheduling travels with each card (lib/alevel/cards.ts, fromAnki);
 * the per-review history does not.
 */

import { cloze, clozeCount } from "./cards";

export interface SqlDb { exec(sql: string): { columns: string[]; values: unknown[][] }[] }

export interface AnkiCard {
  origin: string; deck: string; front: string; back: string; tags: string[];
  anki: { type: number; queue: number; ivl: number; factor: number; reps: number; lapses: number; due: number; data?: string };
}
export interface AnkiCollection { created: number; cards: AnkiCard[]; media: Set<string>; skipped: number }

interface Notetype { fields: string[]; templates: { qfmt: string; afmt: string }[]; cloze: boolean }

const rows = (db: SqlDb, sql: string): Record<string, unknown>[] => {
  try {
    const r = db.exec(sql)[0];
    return r ? r.values.map((v) => Object.fromEntries(r.columns.map((c, i) => [c, v[i]]))) : [];
  } catch { return []; }
};

/* ── A minimal protobuf reader: only length-delimited strings by field number ── */
function protoStrings(buf: Uint8Array): Map<number, string> {
  const out = new Map<number, string>();
  const dec = new TextDecoder();
  let i = 0;
  const varint = () => { let r = 0, s = 0, b = 0; do { b = buf[i++]; r += (b & 0x7f) * 2 ** s; s += 7; } while (b & 0x80 && i < buf.length); return r; };
  while (i < buf.length) {
    const key = varint(), field = Math.floor(key / 8), wire = key & 7;
    if (wire === 0) varint();
    else if (wire === 1) i += 8;
    else if (wire === 5) i += 4;
    else if (wire === 2) { const len = varint(); if (!out.has(field)) out.set(field, dec.decode(buf.subarray(i, i + len))); i += len; }
    else break;
  }
  return out;
}
const asBytes = (v: unknown): Uint8Array => (v instanceof Uint8Array ? v : new Uint8Array(0));

function notetypes(db: SqlDb): { types: Map<string, Notetype>; decks: Map<string, string>; created: number } {
  const types = new Map<string, Notetype>(), decks = new Map<string, string>();
  const col = rows(db, "select crt, models, decks from col")[0] ?? {};
  const created = Number(col.crt) || Math.floor(Date.now() / 1000);
  /* Newer layout: tables. */
  const nts = rows(db, "select id, name from notetypes");
  if (nts.length) {
    for (const n of nts) {
      const id = String(n.id);
      const fields = rows(db, `select name from fields where ntid = ${id} order by ord`).map((f) => String(f.name));
      const templates = rows(db, `select config from templates where ntid = ${id} order by ord`).map((t) => {
        const p = protoStrings(asBytes(t.config));
        return { qfmt: p.get(1) ?? "", afmt: p.get(2) ?? "" };
      });
      types.set(id, { fields, templates, cloze: templates.some((t) => /\{\{cloze:/i.test(t.qfmt)) });
    }
    for (const d of rows(db, "select id, name from decks")) decks.set(String(d.id), String(d.name).split("\u001f").join("::"));
    return { types, decks, created };
  }
  /* Older layout: JSON in col. */
  try {
    const models = JSON.parse(String(col.models ?? "{}")) as Record<string, { flds: { name: string }[]; tmpls: { qfmt: string; afmt: string }[]; type: number }>;
    for (const [id, m] of Object.entries(models)) types.set(id, { fields: m.flds.map((f) => f.name), templates: m.tmpls.map((t) => ({ qfmt: t.qfmt, afmt: t.afmt })), cloze: m.type === 1 });
    const ds = JSON.parse(String(col.decks ?? "{}")) as Record<string, { name: string }>;
    for (const [id, d] of Object.entries(ds)) decks.set(id, d.name);
  } catch { /* leave empty */ }
  return { types, decks, created };
}

/** Render one side of a card from its template. */
export function render(fmt: string, fields: Record<string, string>, ord: number, side: "front" | "back", frontSide = ""): string {
  let t = fmt;
  /* Sections: {{#F}}…{{/F}} shows when F has content, {{^F}}…{{/F}} when it hasn't. */
  for (let k = 0; k < 5; k++) {
    t = t.replace(/\{\{([#^])\s*([^}]+?)\s*\}\}([\s\S]*?)\{\{\/\s*\2\s*\}\}/g, (_m, kind: string, name: string, inner: string) => {
      const has = !!(fields[name] ?? "").replace(/<[^>]+>/g, "").trim();
      return (kind === "#") === has ? inner : "";
    });
  }
  return t
    .replace(/\{\{\s*FrontSide\s*\}\}/g, frontSide)
    .replace(/\{\{\s*cloze:\s*([^}]+?)\s*\}\}/gi, (_m, name: string) => cloze(fields[name] ?? "", ord, side))
    .replace(/\{\{\s*type:[^}]*\}\}/gi, "")
    .replace(/\{\{\s*(?:text:|hint:|furigana:|kana:|kanji:)?\s*([^}#^/]+?)\s*\}\}/g, (_m, name: string) => fields[name] ?? "")
    .replace(/\[sound:[^\]]+\]/g, "")
    .replace(/<hr id=answer>/gi, "<hr>");
}

export function readCollection(db: SqlDb): AnkiCollection {
  const { types, decks, created } = notetypes(db);
  const notes = new Map<string, { mid: string; flds: string[]; tags: string[] }>();
  for (const n of rows(db, "select id, mid, flds, tags from notes")) {
    notes.set(String(n.id), { mid: String(n.mid), flds: String(n.flds).split("\u001f"), tags: String(n.tags ?? "").trim().split(/\s+/).filter(Boolean) });
  }
  const media = new Set<string>();
  const cards: AnkiCard[] = [];
  let skipped = 0;
  for (const c of rows(db, "select id, nid, did, ord, type, queue, due, ivl, factor, reps, lapses, data from cards order by nid, ord")) {
    const note = notes.get(String(c.nid));
    const nt = note ? types.get(note.mid) : undefined;
    if (!note || !nt) { skipped++; continue; }
    const ord = Number(c.ord);
    const fields: Record<string, string> = {};
    nt.fields.forEach((name, i) => { fields[name] = note.flds[i] ?? ""; });
    const tpl = nt.cloze ? nt.templates[0] : nt.templates[ord];
    let front: string, back: string;
    if (tpl && (tpl.qfmt || tpl.afmt)) {
      front = render(tpl.qfmt, fields, ord, "front");
      back = render(tpl.afmt, fields, ord, "back", render(tpl.qfmt, fields, ord, "back"));
    } else if (nt.cloze || clozeCount(note.flds[0] ?? "")) {
      front = cloze(note.flds[0] ?? "", ord, "front"); back = cloze(note.flds[0] ?? "", ord, "back");
    } else {
      const n = note.flds.length;
      front = note.flds[ord % n] ?? ""; back = note.flds.filter((_, i) => i !== ord % n).join("<br>");
    }
    /* The back usually repeats the front above a rule: keep only the answer below it. */
    const rule = back.search(/<hr\b[^>]*>/i);
    if (rule >= 0) back = back.slice(rule).replace(/^<hr\b[^>]*>/i, "");
    for (const m of `${front}${back}`.matchAll(/<img[^>]+src=["']?([^"'>]+)["']?/gi)) media.add(m[1]);
    cards.push({
      origin: `anki:${c.nid}:${ord}`, deck: decks.get(String(c.did)) ?? "Imported", front, back, tags: note.tags,
      anki: { type: Number(c.type), queue: Number(c.queue), ivl: Number(c.ivl), factor: Number(c.factor), reps: Number(c.reps), lapses: Number(c.lapses), due: Number(c.due), data: c.data ? String(c.data) : undefined },
    });
  }
  return { created, cards, media, skipped };
}

/** The newer media list: zstd-unpacked protobuf of { name = 1, size = 2, sha1 = 3 } entries, numbered by position. */
export function mediaListFromProto(buf: Uint8Array): Map<string, string> {
  const out = new Map<string, string>();
  let i = 0, n = 0;
  const varint = () => { let r = 0, s = 0, b = 0; do { b = buf[i++]; r += (b & 0x7f) * 2 ** s; s += 7; } while (b & 0x80 && i < buf.length); return r; };
  while (i < buf.length) {
    const key = varint();
    if ((key & 7) !== 2) break;
    const len = varint();
    const entry = protoStrings(buf.subarray(i, i + len));
    i += len;
    const name = entry.get(1);
    if (name) out.set(name, String(n));
    n++;
  }
  return out;
}

/** The older media list: JSON { "0": "image.png" }, turned into name → entry. */
export function mediaListFromJson(text: string): Map<string, string> {
  const out = new Map<string, string>();
  try { for (const [k, v] of Object.entries(JSON.parse(text) as Record<string, string>)) out.set(v, k); } catch { /* none */ }
  return out;
}

export const isZstd = (b: Uint8Array) => b.length > 4 && b[0] === 0x28 && b[1] === 0xb5 && b[2] === 0x2f && b[3] === 0xfd;
