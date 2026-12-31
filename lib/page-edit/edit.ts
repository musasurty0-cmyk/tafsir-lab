/**
 * Lab AI changing the page somebody is on: "make every āyah a card, keep the
 * headings, delete everything else".
 *
 * The model never writes the page. It is shown a numbered outline and answers
 * with a PagePlan, a choice from the few things below. The verses are found by
 * comparing letters with the Qurʾān (find-verses), and this file, which is
 * plain code, works out the new page. So nothing the reader wrote can come
 * back reworded, and no āyah can come from a model's memory.
 *
 * Pure, because the panel shows what an edit would do before it is made, and
 * must be showing exactly what will happen.
 */

export interface Json { type: string; attrs?: Record<string, unknown>; content?: Json[]; text?: string; marks?: unknown[] }

export const KINDS = ["heading", "divider", "text", "list", "quote", "table", "card", "tafsir", "empty", "other"] as const;
export type Kind = typeof KINDS[number];
export interface Block { kind: Kind; text: string }

/** A stretch of one sūrah, inclusive. */
export interface Run { surah: number; from: number; to: number }

/** Blocks are numbered from 1 as they stand before the edit. */
export interface PagePlan {
  /** Verses written or cited in these blocks become āyah cards. */
  cards:    { blocks: "all" | number[]; each: boolean; replace: boolean } | null;
  /** Everything else is removed. */
  keep:     { kinds: Kind[]; blocks: number[] } | null;
  remove:   { kinds: Kind[]; blocks: number[] } | null;
  insert:   { run: Run; after: number }[];
  move:     { blocks: number[]; after: number }[];
  headings: { blocks: number[]; level: number }[];
}

export interface PageEdit {
  plan:   PagePlan;
  /** The verses in each block that has any. */
  verses: Record<number, Run[]>;
  /** Blocks that are a verse and its translation and nothing more. */
  quotes: number[];
  /** Blocks whose words stand in more than one place in the Qurʾān. */
  unsure: number[];
  /** "22:1" → what its card says. */
  rows:   Record<string, { ar: string; en: string }>;
}

export function textOf(n: Json): string {
  if (n.type === "text") return n.text ?? "";
  if (n.type === "hardBreak") return "\n";
  const inner = (n.content ?? []).map(textOf);
  return inner.join(n.content?.some((c) => c.type !== "text" && c.type !== "hardBreak") ? "\n" : "");
}

const NAMED: Record<string, Kind> = {
  heading: "heading", horizontalRule: "divider", bulletList: "list", orderedList: "list", taskList: "list",
  blockquote: "quote", table: "table", ayahBlock: "card", tafsirBlock: "tafsir",
};

export function describe(content: Json[]): Block[] {
  return content.map((n) => {
    if (n.type === "ayahBlock") return { kind: "card", text: cardLabel(n) };
    const text = textOf(n).trim();
    if (n.type === "paragraph") return { kind: text ? "text" : "empty", text };
    return { kind: NAMED[n.type] ?? "other", text };
  });
}

export const runLabel = (r: Run) => `${r.surah}:${r.from}${r.to > r.from ? `-${r.to}` : ""}`;

export function runOfCard(n: Json): Run {
  const from = Number(n.attrs?.ayahNumber);
  return { surah: Number(n.attrs?.surahNumber), from, to: Math.max(from, Number(n.attrs?.endAyah) || from) };
}
const cardLabel = (n: Json) => runLabel(runOfCard(n));

/** One card. Its text is stored in it, so a page of a hundred opens at once. */
function card(r: Run, rows: PageEdit["rows"]): Json {
  const all = Array.from({ length: r.to - r.from + 1 }, (_, i) => ({ n: r.from + i, ...rows[`${r.surah}:${r.from + i}`] }));
  const have = all.every((v) => v.ar);
  const one = all.length === 1;
  return {
    type: "ayahBlock",
    attrs: {
      verseKey: `${r.surah}:${r.from}`, surahNumber: r.surah, ayahNumber: r.from, endAyah: one ? null : r.to,
      // Left empty where the text could not be had: the card looks it up.
      arabicText: have ? all.map((v) => v.ar).join(" ") : "",
      translationText: have ? one ? all[0].en : all.map((v) => `(${v.n}) ${v.en}`).join(" ") : "",
      showTranslation: true, width: null, height: null,
    },
  };
}

const eachOf = (r: Run): Run[] =>
  Array.from({ length: r.to - r.from + 1 }, (_, i) => ({ surah: r.surah, from: r.from + i, to: r.from + i }));

/** A block of the new page: one that was there (`from`), or a new one. */
export interface Item { from?: number; level?: number; node?: Json; at: number }

export interface Outcome {
  items: Item[];
  /** Cards that were not there before. */
  cards: number;
  /** Quoted passages whose place a card has taken. */
  replaced: number;
  removed: Block[];
  /** What is left of what was there, counted by kind. */
  left: Partial<Record<Kind, number>>;
  moved: number;
  headed: number;
  changed: boolean;
}

export function buildEdit(content: Json[], edit: PageEdit): Outcome {
  const { plan, verses, rows } = edit;
  const blocks = describe(content);
  const total = blocks.length;
  const quotes = new Set(edit.quotes);
  const picks = (p: { kinds: Kind[]; blocks: number[] }, n: number) => p.kinds.includes(blocks[n - 1].kind) || p.blocks.includes(n);
  const removed: Block[] = [];
  let items: Item[] = [], cards = 0, replaced = 0;
  const add = (r: Run, at: number) => { items.push({ node: card(r, rows), at }); cards++; };
  const insertAfter = (n: number) => {
    for (const i of plan.insert) {
      if (Math.min(i.after, total) === n) for (const r of plan.cards?.each === false ? [i.run] : eachOf(i.run)) add(r, n);
    }
  };

  insertAfter(0);
  blocks.forEach((b, i) => {
    const n = i + 1;
    const mine = b.kind === "card" ? [runOfCard(content[i])] : verses[n] ?? [];
    const target = !!plan.cards && mine.length > 0 && b.kind !== "heading"
      && (plan.cards.blocks === "all" || plan.cards.blocks.includes(n));
    const drop = (!!plan.remove && picks(plan.remove, n))
      || (!!plan.keep && !picks(plan.keep, n) && !(b.kind === "card" && plan.cards));

    if (b.kind === "card") {
      if (drop) removed.push(b);
      else if (target && plan.cards!.each && mine[0].to > mine[0].from) for (const r of eachOf(mine[0])) add(r, n);
      else items.push({ from: n, at: n });
    } else {
      const swap = target && (drop || (plan.cards!.replace && quotes.has(n)));
      if (swap && quotes.has(n)) replaced++;
      else if (drop) { if (b.kind !== "empty" && b.kind !== "divider") removed.push(b); }
      if (!drop && !swap) items.push({ from: n, at: n });
      if (target) for (const r of mine) for (const one of plan.cards!.each ? eachOf(r) : [r]) add(one, n);
    }
    insertAfter(n);
  });

  /* "One card for each passage": cards standing together that go on from one
     another become one. Only these, since a quotation is already a passage. */
  if (plan.cards && !plan.cards.each) {
    const joined: Item[] = [];
    let run: Run | null = null;
    for (const it of items) {
      const node = it.node ?? content[it.from! - 1];
      const r = node.type === "ayahBlock" ? runOfCard(node) : null;
      const wanted = r && (plan.cards.blocks === "all" || plan.cards.blocks.includes(it.at));
      if (wanted && run && run.surah === r.surah && r.from === run.to + 1) {
        const was = joined[joined.length - 1];
        run = { surah: run.surah, from: run.from, to: r.to };
        if (!was.node) cards++;
        if (it.node) cards--;
        joined[joined.length - 1] = { node: card(run, rows), at: was.at };
      } else {
        joined.push(it);
        run = wanted ? r : null;
      }
    }
    items = joined;
  }

  let headed = 0;
  for (const h of plan.headings) for (const it of items) {
    const was = it.from ? content[it.from - 1] : null;
    if (!was || !h.blocks.includes(it.from!) || !["paragraph", "heading"].includes(was.type)) continue;
    if (was.type === "heading" && was.attrs?.level === h.level) continue;
    it.level = h.level;
    headed++;
  }

  let moved = 0;
  for (const m of plan.move) {
    const going = items.filter((it) => m.blocks.includes(it.at));
    if (!going.length || m.blocks.includes(m.after)) continue;
    const rest = items.filter((it) => !going.includes(it));
    let to = 0;
    rest.forEach((it, i) => { if (it.at <= m.after) to = i + 1; });
    items = [...rest.slice(0, to), ...going, ...rest.slice(to)];
    moved += going.length;
  }

  /* A line that parted two things parts nothing once one of them has gone. */
  const isLine = (it?: Item) => !!it?.from && blocks[it.from - 1].kind === "divider";
  if (plan.keep || plan.remove) {
    items = items.filter((it, i) => !isLine(it) || (i === 0 ? it.from === 1 : !(isLine(items[i - 1]) && items[i - 1].from !== it.from! - 1)));
    while (isLine(items[items.length - 1]) && items[items.length - 1].from !== total) items.pop();
  }

  const left: Outcome["left"] = {};
  for (const it of items) if (it.from) { const k = blocks[it.from - 1].kind; left[k] = (left[k] ?? 0) + 1; }
  const changed = items.length !== total || items.some((it, i) => it.from !== i + 1 || it.level != null);
  // Somewhere to put the caret after the last card.
  const end = items[items.length - 1];
  if (changed && (!end || !end.from || !["text", "empty"].includes(blocks[end.from - 1].kind))) {
    items.push({ node: { type: "paragraph" }, at: total });
  }
  return { items, cards, replaced, removed, left, moved, headed, changed };
}

/* ── What the model may ask for ────────────────────────────────────────── */

const obj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : null);

/** [3, "7-9"] → 3, 7, 8, 9. Numbers that are not on the page are dropped. */
function numbers(v: unknown, total: number): number[] {
  const out = new Set<number>();
  for (const x of Array.isArray(v) ? v : v == null ? [] : [v]) {
    const m = /^\s*(\d+)(?:\s*[-–]\s*(\d+))?\s*$/.exec(String(x));
    if (!m) continue;
    for (let n = Number(m[1]); n <= Math.min(Number(m[2] ?? m[1]), total); n++) if (n >= 1) out.add(n);
  }
  return [...out];
}
const kinds = (v: unknown): Kind[] =>
  (Array.isArray(v) ? v : [v]).filter((k): k is Kind => (KINDS as readonly unknown[]).includes(k));
const picked = (v: unknown, total: number) => {
  const o = obj(v);
  if (!o) return null;
  const p = { kinds: kinds(o.kinds), blocks: numbers(o.blocks, total) };
  return p.kinds.length || p.blocks.length ? p : null;
};

/** The model's reply as a plan, or null when it asks for nothing we can do. */
export function readPlan(reply: string, total: number, parseRun: (ref: string) => Run | null): PagePlan | null {
  let raw: Record<string, unknown> | null = null;
  try { raw = obj(JSON.parse(reply.slice(reply.indexOf("{"), reply.lastIndexOf("}") + 1))); } catch { return null; }
  if (!raw) return null;
  const list = (v: unknown) => (Array.isArray(v) ? v : []).map(obj).filter((x) => x !== null);
  const spot = (v: unknown) => { const n = v === "end" ? total : Number(v); return Number.isInteger(n) && n >= 0 ? Math.min(n, total) : total; };
  const c = obj(raw.cards);
  const on = c ? c.blocks === "all" || c.blocks == null ? "all" as const : numbers(c.blocks, total) : [];
  const plan: PagePlan = {
    cards: c && (on === "all" || on.length) ? { blocks: on, each: c.each !== false, replace: c.replace !== false } : null,
    keep: picked(raw.keep, total),
    remove: picked(raw.remove, total),
    insert: list(raw.insert).flatMap((x) => { const run = parseRun(String(x.ref)); return run ? [{ run, after: spot(x.after) }] : []; }),
    move: list(raw.move).map((x) => ({ blocks: numbers(x.blocks, total), after: spot(x.after) })).filter((x) => x.blocks.length),
    headings: list(raw.headings).map((x) => ({ blocks: numbers(x.blocks, total), level: Math.min(3, Math.max(1, Number(x.level) || 2)) })).filter((x) => x.blocks.length),
  };
  return plan.cards || plan.keep || plan.remove || plan.insert.length || plan.move.length || plan.headings.length ? plan : null;
}
