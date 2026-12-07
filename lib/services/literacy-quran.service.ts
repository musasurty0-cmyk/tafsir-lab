/**
 * Qurʾān overviews in a literacy workspace: each sūrah's overview in the
 * reader's words, the themes (topics) that run across sūrahs with the āyāt
 * that speak of them, and the stories the Qurʾān tells in more than one
 * place.
 *
 * Everything here is the reader's own study notes and is labelled so; the
 * Qurʾān text itself is always fetched in the QPC encoding the King Fahd face
 * is drawn for (lib/quran-api fetchQpcSurah), never stored.
 */

import { randomUUID } from "crypto";
import { db } from "@/lib/db";
import { gate, LiteracyError } from "@/lib/services/literacy.service";
import { fetchChapters, fetchQpcSurah } from "@/lib/quran-api";
import { ayahCount } from "@/lib/quran-meta";
import {
  readStructure, readKeyAyat, readConnections, readPassages, overviewDone, parseVerseRef, ofTheDay, rangeLabel,
  QuranInputError, type SurahFields, type Passage,
} from "@/lib/literacy/quran";
import { demonstratedLevel, DEPENDS_ON, type CardKind, type CardState } from "@/lib/literacy/levels";
import type { SourceStatus } from "@/lib/literacy/status";

type ReviewRow = { cardId: string; box: number; reps: number; lapses: number; consecutiveLapses: number; successes: number; firstSuccessAt: Date | null; lastSuccessAt: Date | null };
const toState = (r?: ReviewRow): CardState => r
  ? { box: r.box, reps: r.reps, lapses: r.lapses, consecutiveLapses: r.consecutiveLapses, successes: r.successes, firstSuccessAt: r.firstSuccessAt?.getTime() ?? null, lastSuccessAt: r.lastSuccessAt?.getTime() ?? null }
  : { box: 0, reps: 0, lapses: 0, consecutiveLapses: 0, successes: 0, firstSuccessAt: null, lastSuccessAt: null };

function wrap<T>(f: () => T): T {
  try { return f(); } catch (e) { if (e instanceof QuranInputError) throw new LiteracyError(e.message, "INVALID"); throw e; }
}
function text(v: unknown, what: string, max = 3000): string {
  if (v == null) return "";
  if (typeof v !== "string") throw new LiteracyError(`${what} must be text.`, "INVALID");
  if (v.length > max) throw new LiteracyError(`${what} is too long (${max} characters at most).`, "INVALID");
  return v.trim();
}

export interface SurahName { n: number; name: string; arabic: string; meaning: string; ayat: number }

let names: SurahName[] | null = null;
export async function surahNames(): Promise<SurahName[]> {
  if (names) return names;
  const ch = await fetchChapters().catch(() => []);
  const list = ch.map((c) => ({ n: c.id, name: c.name_simple, arabic: c.name_arabic, meaning: c.translated_name?.name ?? "", ayat: c.verses_count }));
  if (list.length === 114) names = list;
  return list.length ? list : Array.from({ length: 114 }, (_, i) => ({ n: i + 1, name: `Sūrah ${i + 1}`, arabic: "", meaning: "", ayat: ayahCount(i + 1) }));
}

async function ensureCards(workspaceId: string, userId: string, itemId: string, kinds: CardKind[], intent: string) {
  await db.litUserItem.upsert({ where: { userId_itemId: { userId, itemId } }, create: { userId, itemId, intent }, update: { intent } });
  for (const kind of kinds) {
    const key = `${itemId}:${kind}`;
    const card = await db.litCard.upsert({ where: { key }, create: { workspaceId, itemId, kind, key, dependsOn: DEPENDS_ON[kind] }, update: {}, select: { id: true } });
    await db.litReview.upsert({ where: { userId_cardId: { userId, cardId: card.id } }, create: { userId, cardId: card.id, workspaceId, box: 0 }, update: {} });
  }
}

async function resetFor(userId: string, itemId: string, fields: string[]) {
  if (!fields.length) return;
  const cards = await db.litCard.findMany({ where: { itemId, dependsOn: { hasSome: fields } }, select: { id: true } });
  for (const c of cards) {
    await db.litReview.updateMany({ where: { userId, cardId: c.id }, data: { box: 2, successes: 0, firstSuccessAt: null, lastSuccessAt: null, consecutiveLapses: 0, due: new Date() } });
  }
}

async function levelsOf(userId: string, subject: "surah" | "topic" | "narrative", itemIds: string[]) {
  const cards = await db.litCard.findMany({ where: { itemId: { in: itemIds } }, select: { id: true, itemId: true, kind: true, dependsOn: true } });
  const reviews = await db.litReview.findMany({ where: { userId, cardId: { in: cards.map((c) => c.id) } } });
  const rev = new Map(reviews.map((r) => [r.cardId, r]));
  return (itemId: string, started: boolean) => {
    const mine = cards.filter((c) => c.itemId === itemId);
    const tested = new Set<string>();
    for (const c of mine) if ((rev.get(c.id)?.successes ?? 0) > 0) c.dependsOn.forEach((d) => tested.add(d));
    return {
      level: demonstratedLevel(subject, mine.map((c) => ({ kind: c.kind as CardKind, state: toState(rev.get(c.id)) })), { encountered: started }),
      testedFields: [...tested],
      cardIds: Object.fromEntries(mine.map((c) => [c.kind, c.id])) as Record<string, string>,
    };
  };
}

// ── Sūrahs ───────────────────────────────────────────────────────────────

export async function surahList(workspaceId: string, userId: string) {
  await gate(workspaceId, userId);
  const [all, items] = await Promise.all([
    surahNames(),
    db.litItem.findMany({ where: { workspaceId, type: "surah" }, select: { id: true, ref: true, fields: true } }),
  ]);
  const themeLinks = await db.litLink.groupBy({ by: ["fromId"], where: { fromId: { in: items.map((i) => i.id) }, kind: "about" }, _count: true });
  const themes = new Map(themeLinks.map((t) => [t.fromId, t._count]));
  const lv = await levelsOf(userId, "surah", items.map((i) => i.id));
  const byN = new Map(items.map((i) => [Number(i.ref.split(":")[1]), i]));
  const rows = all.map((s) => {
    const item = byN.get(s.n);
    const done = item ? overviewDone(item.fields as SurahFields, themes.get(item.id) ?? 0) : false;
    return { ...s, started: !!item, done, level: done && item ? lv(item.id, true).level : null };
  });
  return { rows, next: rows.find((r) => !r.done) ?? null, done: rows.filter((r) => r.done).length };
}

export async function overview(workspaceId: string, userId: string, n: number) {
  await gate(workspaceId, userId);
  if (!Number.isInteger(n) || n < 1 || n > 114) throw new LiteracyError("There are 114 sūrahs.", "NOT_FOUND");
  const [all, item, topics, narratives] = await Promise.all([
    surahNames(),
    db.litItem.findUnique({ where: { workspaceId_type_ref: { workspaceId, type: "surah", ref: `surah:${n}` } }, select: { id: true, fields: true, status: true } }),
    db.litItem.findMany({ where: { workspaceId, type: "topic" }, select: { id: true, fields: true }, orderBy: { createdAt: "asc" } }),
    db.litItem.findMany({ where: { workspaceId, type: "narrative" }, select: { id: true, fields: true } }),
  ]);
  const links = item ? await db.litLink.findMany({ where: { fromId: item.id, kind: "about" }, select: { target: true } }) : [];
  const themeIds = links.map((l) => l.target.replace(/^item:/, ""));
  const lv = item ? (await levelsOf(userId, "surah", [item.id]))(item.id, true) : { level: null, testedFields: [], cardIds: {} };
  const f = (item?.fields ?? {}) as SurahFields;
  return {
    surah: all.find((s) => s.n === n)!,
    fields: f,
    status: (item?.status as SourceStatus) ?? null,
    themes: themeIds,
    topics: topics.map((t) => ({ id: t.id, name: topicName(t.fields) })),
    narratives: narratives
      .filter((x) => ((x.fields ?? {}) as { passages?: Passage[] }).passages?.some((p) => p.surah === n))
      .map((x) => ({ id: x.id, title: ((x.fields ?? {}) as { title?: string }).title ?? "" })),
    done: overviewDone(f, themeIds.length),
    ...lv,
  };
}

function topicName(f: unknown) {
  const o = (f ?? {}) as { nameEn?: string; nameAr?: string };
  return [o.nameEn, o.nameAr].filter(Boolean).join(" · ") || "Untitled";
}

export async function saveSurah(workspaceId: string, userId: string, n: number, input: unknown) {
  await gate(workspaceId, userId);
  if (!Number.isInteger(n) || n < 1 || n > 114) throw new LiteracyError("There are 114 sūrahs.", "NOT_FOUND");
  const b = (input ?? {}) as Record<string, unknown>;
  const ref = `surah:${n}`;
  const cur = await db.litItem.findUnique({ where: { workspaceId_type_ref: { workspaceId, type: "surah", ref } }, select: { id: true, fields: true } });
  const f: SurahFields = { ...((cur?.fields ?? {}) as SurahFields) };
  if (b.objective !== undefined) f.objective = text(b.objective, "The objective");
  if (b.context !== undefined) f.context = text(b.context, "The context");
  if (b.reflections !== undefined) f.reflections = text(b.reflections, "Reflections", 6000);
  if (b.sources !== undefined) f.sources = text(b.sources, "Sources", 1000);
  if (b.structure !== undefined) f.structure = wrap(() => readStructure(n, b.structure));
  if (b.keyAyat !== undefined) f.keyAyat = wrap(() => readKeyAyat(n, b.keyAyat));
  if (b.connections !== undefined) f.connections = wrap(() => readConnections(b.connections));

  const status: SourceStatus = f.sources ? "notes" : "personal";
  const json = JSON.parse(JSON.stringify(f));
  const item = await db.litItem.upsert({
    where: { workspaceId_type_ref: { workspaceId, type: "surah", ref } },
    create: { workspaceId, type: "surah", ref, status, fields: json, createdById: userId },
    update: { status, fields: json }, select: { id: true },
  });

  const topicIds = new Set<string>();
  if (Array.isArray(b.themes)) b.themes.forEach((t) => typeof t === "string" && topicIds.add(t));
  (f.keyAyat ?? []).forEach((k) => k.topicId && topicIds.add(k.topicId));
  const valid = new Set((await db.litItem.findMany({ where: { workspaceId, type: "topic", id: { in: [...topicIds] } }, select: { id: true } })).map((t) => t.id));
  if (Array.isArray(b.themes)) {
    const want = b.themes.filter((t): t is string => typeof t === "string" && valid.has(t)).map((t) => `item:${t}`);
    await db.litLink.deleteMany({ where: { fromId: item.id, kind: "about", target: { notIn: want } } });
    for (const target of want) {
      await db.litLink.upsert({ where: { fromId_target_kind: { fromId: item.id, target, kind: "about" } }, create: { workspaceId, fromId: item.id, target, kind: "about" }, update: {} });
    }
  }
  // A key āyah tagged with a theme becomes one of that theme's āyāt.
  for (const k of f.keyAyat ?? []) {
    if (!k.topicId || !valid.has(k.topicId)) continue;
    const target = `ayah:${n}:${k.ayah}`;
    await db.litLink.upsert({ where: { fromId_target_kind: { fromId: k.topicId, target, kind: "about" } }, create: { workspaceId, fromId: k.topicId, target, kind: "about" }, update: {} });
    await topicCards(workspaceId, userId, k.topicId);
  }

  if (Array.isArray(b.resetFields)) await resetFor(userId, item.id, b.resetFields.filter((x): x is string => typeof x === "string"));
  const kinds: CardKind[] = [];
  if (f.objective) kinds.push("surah_purpose", "surah_explain");
  if (f.structure?.length) kinds.push("surah_passage");
  await ensureCards(workspaceId, userId, item.id, kinds, "explains");
  await db.litEvent.create({
    data: { userId, workspaceId, itemId: item.id, type: cur ? "NOTE_UPDATED" : "OVERVIEW_STARTED", idemKey: `sur:${userId}:${item.id}:${Date.now()}`, data: { surah: n } },
  }).catch(() => {});
  return overview(workspaceId, userId, n);
}

// ── Themes ───────────────────────────────────────────────────────────────

interface TopicFields { nameEn?: string; nameAr?: string; aliases?: string[]; summary?: string }

async function topicCards(workspaceId: string, userId: string, topicId: string) {
  const t = await db.litItem.findUnique({ where: { id: topicId }, select: { fields: true } });
  const f = (t?.fields ?? {}) as TopicFields;
  const ayat = await db.litLink.count({ where: { fromId: topicId, kind: "about", target: { startsWith: "ayah:" } } });
  const kinds: CardKind[] = [];
  if (f.summary?.trim()) kinds.push("topic_what");
  if (ayat > 0) kinds.push("topic_ayat");
  await ensureCards(workspaceId, userId, topicId, kinds, "retrieves");
}

export async function themes(workspaceId: string, userId: string) {
  await gate(workspaceId, userId);
  const [rows, all] = await Promise.all([
    db.litItem.findMany({ where: { workspaceId, type: "topic" }, select: { id: true, fields: true }, orderBy: { createdAt: "asc" } }),
    surahNames(),
  ]);
  const ids = rows.map((r) => r.id);
  const [ayatLinks, surahLinks] = await Promise.all([
    db.litLink.findMany({ where: { fromId: { in: ids }, kind: "about", target: { startsWith: "ayah:" } }, select: { fromId: true, target: true } }),
    db.litLink.findMany({ where: { workspaceId, kind: "about", target: { in: ids.map((i) => `item:${i}`) } }, select: { fromId: true, target: true } }),
  ]);
  const surahItems = await db.litItem.findMany({ where: { id: { in: surahLinks.map((l) => l.fromId) } }, select: { id: true, ref: true } });
  const surahOf = new Map(surahItems.map((s) => [s.id, Number(s.ref.split(":")[1])]));
  const lv = await levelsOf(userId, "topic", ids);
  return rows.map((r) => {
    const f = (r.fields ?? {}) as TopicFields;
    const l = lv(r.id, true);
    return {
      id: r.id, nameEn: f.nameEn ?? "", nameAr: f.nameAr ?? "", aliases: f.aliases ?? [], summary: f.summary ?? "",
      ayat: ayatLinks.filter((a) => a.fromId === r.id).map((a) => a.target.replace(/^ayah:/, "")),
      surahs: surahLinks.filter((s) => s.target === `item:${r.id}`).map((s) => surahOf.get(s.fromId)!).filter(Boolean).sort((a, b) => a - b)
        .map((n) => ({ n, name: all.find((x) => x.n === n)?.name ?? `Sūrah ${n}` })),
      level: l.level, testedFields: l.testedFields,
    };
  });
}

export async function saveTopic(workspaceId: string, userId: string, input: unknown) {
  await gate(workspaceId, userId);
  const b = (input ?? {}) as Record<string, unknown>;
  const fields: TopicFields = {
    nameEn: text(b.nameEn, "The name", 120), nameAr: text(b.nameAr, "The Arabic name", 120),
    aliases: Array.isArray(b.aliases) ? b.aliases.filter((x): x is string => typeof x === "string").map((x) => x.trim()).filter(Boolean).slice(0, 12) : [],
    summary: text(b.summary, "The summary"),
  };
  if (!fields.nameEn && !fields.nameAr) throw new LiteracyError("Give the theme a name.", "INVALID");
  let id: string;
  if (typeof b.id === "string") {
    const cur = await db.litItem.findFirst({ where: { id: b.id, workspaceId, type: "topic" }, select: { id: true } });
    if (!cur) throw new LiteracyError("That theme isn't in this workspace.", "NOT_FOUND");
    id = cur.id;
    await db.litItem.update({ where: { id }, data: { fields: JSON.parse(JSON.stringify(fields)) } });
  } else {
    id = (await db.litItem.create({
      data: { workspaceId, type: "topic", ref: `own:${randomUUID()}`, status: "personal", fields: JSON.parse(JSON.stringify(fields)), createdById: userId },
      select: { id: true },
    })).id;
  }
  if (Array.isArray(b.ayat)) {
    const keys = [...new Set(b.ayat.filter((x): x is string => typeof x === "string").map((s) => {
      const v = parseVerseRef(s);
      if (!v) throw new LiteracyError(`“${s}” isn't an āyah reference like 2:153.`, "INVALID");
      return `ayah:${v.surah}:${v.ayah}`;
    }))].slice(0, 60);
    await db.litLink.deleteMany({ where: { fromId: id, kind: "about", target: { startsWith: "ayah:", notIn: keys } } });
    for (const target of keys) {
      await db.litLink.upsert({ where: { fromId_target_kind: { fromId: id, target, kind: "about" } }, create: { workspaceId, fromId: id, target, kind: "about" }, update: {} });
    }
  }
  if (Array.isArray(b.resetFields)) await resetFor(userId, id, b.resetFields.filter((x): x is string => typeof x === "string"));
  await topicCards(workspaceId, userId, id);
  return { id };
}

export async function deleteTopic(workspaceId: string, userId: string, id: string) {
  await gate(workspaceId, userId);
  const cur = await db.litItem.findFirst({ where: { id, workspaceId, type: "topic" }, select: { id: true } });
  if (!cur) throw new LiteracyError("That theme isn't in this workspace.", "NOT_FOUND");
  await db.litLink.deleteMany({ where: { workspaceId, target: `item:${id}` } });
  await db.litItem.delete({ where: { id } });
}

// ── Stories told in more than one place ──────────────────────────────────

export async function narratives(workspaceId: string, userId: string) {
  await gate(workspaceId, userId);
  const [rows, all] = await Promise.all([
    db.litItem.findMany({ where: { workspaceId, type: "narrative" }, select: { id: true, fields: true }, orderBy: { createdAt: "asc" } }),
    surahNames(),
  ]);
  const lv = await levelsOf(userId, "narrative", rows.map((r) => r.id));
  return rows.map((r) => {
    const f = (r.fields ?? {}) as { title?: string; passages?: Passage[] };
    const l = lv(r.id, true);
    return {
      id: r.id, title: f.title ?? "",
      passages: (f.passages ?? []).map((p) => ({ ...p, surahName: all.find((s) => s.n === p.surah)?.name ?? `Sūrah ${p.surah}` })),
      level: l.level, testedFields: l.testedFields,
    };
  });
}

export async function saveNarrative(workspaceId: string, userId: string, input: unknown) {
  await gate(workspaceId, userId);
  const b = (input ?? {}) as Record<string, unknown>;
  const title = text(b.title, "The title", 200);
  if (!title) throw new LiteracyError("Name the story: “Mūsā and Firʿawn”.", "INVALID");
  const passages = wrap(() => readPassages(b.passages));
  const fields = JSON.parse(JSON.stringify({ title, passages }));
  let id: string;
  if (typeof b.id === "string") {
    const cur = await db.litItem.findFirst({ where: { id: b.id, workspaceId, type: "narrative" }, select: { id: true } });
    if (!cur) throw new LiteracyError("That story isn't in this workspace.", "NOT_FOUND");
    id = cur.id;
    await db.litItem.update({ where: { id }, data: { fields } });
  } else {
    id = (await db.litItem.create({ data: { workspaceId, type: "narrative", ref: `own:${randomUUID()}`, status: "personal", fields, createdById: userId }, select: { id: true } })).id;
  }
  if (Array.isArray(b.resetFields)) await resetFor(userId, id, b.resetFields.filter((x): x is string => typeof x === "string"));
  const kinds: CardKind[] = [];
  if (passages.length) kinds.push("narrative_where");
  if (passages.some((p) => p.emphasis)) kinds.push("narrative_telling");
  await ensureCards(workspaceId, userId, id, kinds, "understood");
  return { id };
}

export async function deleteNarrative(workspaceId: string, userId: string, id: string) {
  await gate(workspaceId, userId);
  const cur = await db.litItem.findFirst({ where: { id, workspaceId, type: "narrative" }, select: { id: true } });
  if (!cur) throw new LiteracyError("That story isn't in this workspace.", "NOT_FOUND");
  await db.litItem.delete({ where: { id } });
}

// ── What a review card shows ─────────────────────────────────────────────

/** Title and answer for a sūrah, theme or story card, from the reader's notes. */
export async function cardEntry(
  workspaceId: string, item: { id: string; type: string; ref: string; fields: unknown }, kind: CardKind,
): Promise<{ title: string; entry: Record<string, string> }> {
  const all = await surahNames();
  const nameOf = (n: number) => all.find((s) => s.n === n)?.name ?? `Sūrah ${n}`;
  if (item.type === "surah") {
    const n = Number(item.ref.split(":")[1]);
    const f = (item.fields ?? {}) as SurahFields;
    const links = await db.litLink.findMany({ where: { fromId: item.id, kind: "about" }, select: { target: true } });
    const topics = await db.litItem.findMany({ where: { id: { in: links.map((l) => l.target.replace(/^item:/, "")) } }, select: { fields: true } });
    const div = kind === "surah_passage" ? ofTheDay(f.structure ?? [], item.id) : null;
    return {
      title: `Sūrat ${nameOf(n)}`,
      entry: {
        objective: f.objective ?? "", themes: topics.map((t) => topicName(t.fields)).join(", "),
        structure: (f.structure ?? []).map((d) => `${d.from}–${d.to}: ${d.label}`).join("\n"),
        keyAyat: (f.keyAyat ?? []).map((k) => `${n}:${k.ayah}${k.note ? `: ${k.note}` : ""}`).join("\n"),
        passage: div ? `āyāt ${div.from}–${div.to}` : "", passageLabel: div?.label ?? "", sources: f.sources ?? "",
      },
    };
  }
  if (item.type === "topic") {
    const f = (item.fields ?? {}) as TopicFields;
    const links = await db.litLink.findMany({ where: { fromId: item.id, kind: "about", target: { startsWith: "ayah:" } }, select: { target: true } });
    const keys = links.map((l) => l.target.replace(/^ayah:/, "")).slice(0, 8);
    const bySurah = new Map<number, Record<string, string>>();
    for (const k of keys) {
      const s = Number(k.split(":")[0]);
      if (!bySurah.has(s)) bySurah.set(s, await fetchQpcSurah(s).catch(() => ({} as Record<string, string>)));
    }
    return {
      title: topicName(item.fields),
      entry: {
        summary: f.summary ?? "",
        ayat: JSON.stringify(keys.map((k) => ({ key: k, text: bySurah.get(Number(k.split(":")[0]))?.[k] ?? "" }))),
      },
    };
  }
  const f = (item.fields ?? {}) as { title?: string; passages?: Passage[] };
  const ps = f.passages ?? [];
  const told = kind === "narrative_telling" ? ofTheDay(ps.filter((p) => p.emphasis), item.id) : null;
  return {
    title: f.title ?? "",
    entry: {
      passages: ps.map((p) => `Sūrat ${nameOf(p.surah)}, ${rangeLabel(p.surah, p.from, p.to)}${p.emphasis ? `: ${p.emphasis}` : ""}`).join("\n"),
      tellingSurah: told ? `Sūrat ${nameOf(told.surah)}` : "", tellingRange: told ? rangeLabel(told.surah, told.from, told.to) : "",
      emphasis: told?.emphasis ?? "",
    },
  };
}
