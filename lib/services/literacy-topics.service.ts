/**
 * Topics and situations, and everything linked to them: the knowledge index.
 *
 * A topic ("patience", الصبر) or a situation ("when someone insults you") is
 * a LitItem of type "topic" (a situation has fields.kind = "situation"). What
 * it holds is everything linked to it:
 *
 *   item → item:<topic>   (kind "about")  a hadith, duʿāʾ, Seerah event, sūrah or person
 *   topic → ayah:S:A      (kind "about")  an āyah
 *
 * Recall from a topic is graded by what the reader ticks (lib/literacy/prompts),
 * and every ticked item gets credit on its own recall card too.
 */

import { randomUUID } from "crypto";
import { db } from "@/lib/db";
import { gate, LiteracyError } from "@/lib/services/literacy.service";
import { fetchQpcSurah } from "@/lib/quran-api";
import { textFor, textForAsync, primeRefs } from "@/lib/literacy/content";
import { DEPENDS_ON, type CardKind } from "@/lib/literacy/levels";
import { askable, foldSearch, topicMatches, type Held, type HeldKind } from "@/lib/literacy/prompts";
import { timelineOrder } from "@/lib/services/literacy-review.service";
import { surahNames } from "@/lib/services/literacy-quran.service";
import { opening } from "@/lib/literacy/words";

interface TopicFields { nameEn?: string; nameAr?: string; aliases?: string[]; summary?: string; kind?: "situation" }
const KIND_OF: Record<string, HeldKind> = { hadith: "hadith", dua: "dua", event: "event", surah: "surah", person: "person" };

export interface HeldView extends Held { label: string; arabic: string; note: string }

export function topicName(f: unknown): string {
  const o = (f ?? {}) as TopicFields;
  return [o.nameEn, o.nameAr].filter(Boolean).join(" · ") || "Untitled";
}

async function topicOf(workspaceId: string, id: string) {
  const t = await db.litItem.findFirst({ where: { id, workspaceId, type: "topic" }, select: { id: true, fields: true } });
  if (!t) throw new LiteracyError("That topic isn't in this workspace.", "NOT_FOUND");
  return t;
}

/** Everything linked to a topic, in a fixed order: Qurʾān, hadith, duʿāʾ, Seerah, people, sūrahs. */
export async function heldFor(workspaceId: string, topicId: string, withText = true): Promise<HeldView[]> {
  const [into, out] = await Promise.all([
    db.litLink.findMany({ where: { workspaceId, target: `item:${topicId}`, kind: "about" }, select: { fromId: true } }),
    db.litLink.findMany({ where: { fromId: topicId, kind: "about", target: { startsWith: "ayah:" } }, select: { target: true } }),
  ]);
  const items = await db.litItem.findMany({ where: { id: { in: into.map((l) => l.fromId) } }, select: { id: true, type: true, ref: true, fields: true } });
  if (withText) await primeRefs(items.map((i) => i.ref));
  const names = withText && items.some((i) => i.type === "surah") ? await surahNames() : [];
  const timeline = withText && items.some((i) => i.type === "event") ? await timelineOrder(workspaceId) : [];
  const held: HeldView[] = [];

  const keys = out.map((l) => l.target.replace(/^ayah:/, ""));
  const qpc = new Map<number, Record<string, string>>();
  if (withText) for (const k of keys) {
    const s = Number(k.split(":")[0]);
    if (!qpc.has(s)) qpc.set(s, await fetchQpcSurah(s).catch(() => ({} as Record<string, string>)));
  }
  for (const k of keys) held.push({ ref: `ayah:${k}`, kind: "ayah", label: k, arabic: qpc.get(Number(k.split(":")[0]))?.[k] ?? "", note: "" });

  for (const it of items) {
    const kind = KIND_OF[it.type];
    if (!kind) continue;
    const f = (it.fields ?? {}) as Record<string, string>;
    if (it.type === "hadith" || it.type === "dua") {
      const t = withText ? textFor(it.ref) : null;
      held.push({ ref: it.ref, kind, label: f.topic || t?.title || it.ref, arabic: t ? opening(t.arabic, 14) : "", note: t?.source ?? "" });
    } else if (it.type === "event") {
      held.push({ ref: it.ref, kind, label: timeline.find((e) => e.ref === it.ref)?.title ?? f.title ?? "Event", arabic: "", note: f.what ? opening(f.what, 18) : "" });
    } else if (it.type === "surah") {
      const n = Number(it.ref.split(":")[1]);
      held.push({ ref: it.ref, kind, label: `Sūrat ${names.find((s) => s.n === n)?.name ?? n}`, arabic: "", note: f.objective ? opening(f.objective, 18) : "" });
    } else if (it.type === "person") {
      held.push({ ref: it.ref, kind, label: f.name ?? "Person", arabic: "", note: f.role ?? "" });
    }
  }
  const order: HeldKind[] = ["ayah", "hadith", "dua", "event", "person", "surah"];
  return held.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
}

/** Make or retire a topic's prompt cards to match what it holds. */
export async function promptCards(workspaceId: string, userId: string, topicId: string) {
  const t = await db.litItem.findUnique({ where: { id: topicId }, select: { fields: true } });
  const f = (t?.fields ?? {}) as TopicFields;
  const held = await heldFor(workspaceId, topicId, false);
  const kinds: CardKind[] = [];
  if (f.kind === "situation") { if (held.length) kinds.push("situation_recall"); }
  else {
    if (held.length) kinds.push("topic_open");
    if (askable({ type: "cross" }, held)) kinds.push("topic_cross");
  }
  if (held.length >= 3) kinds.push("topic_multi", "topic_all");
  await db.litUserItem.upsert({ where: { userId_itemId: { userId, itemId: topicId } }, create: { userId, itemId: topicId, intent: "retrieves" }, update: { intent: "retrieves" } });
  for (const kind of kinds) {
    const key = `${topicId}:${kind}`;
    const card = await db.litCard.upsert({ where: { key }, create: { workspaceId, itemId: topicId, kind, key, dependsOn: DEPENDS_ON[kind] }, update: {}, select: { id: true } });
    await db.litReview.upsert({ where: { userId_cardId: { userId, cardId: card.id } }, create: { userId, cardId: card.id, workspaceId, box: 0 }, update: {} });
  }
}

// ── The index ────────────────────────────────────────────────────────────

export async function searchTopics(workspaceId: string, userId: string, q: string) {
  await gate(workspaceId, userId);
  const topics = await db.litItem.findMany({ where: { workspaceId, type: "topic" }, select: { id: true, fields: true }, orderBy: { createdAt: "asc" } });
  const counts = await db.litLink.groupBy({ by: ["target"], where: { workspaceId, kind: "about", target: { in: topics.map((t) => `item:${t.id}`) } }, _count: true });
  const ayat = await db.litLink.groupBy({ by: ["fromId"], where: { fromId: { in: topics.map((t) => t.id) }, kind: "about", target: { startsWith: "ayah:" } }, _count: true });
  const n = new Map(counts.map((c) => [c.target.replace(/^item:/, ""), c._count]));
  const a = new Map(ayat.map((c) => [c.fromId, c._count]));
  return topics
    .filter((t) => { const f = (t.fields ?? {}) as TopicFields; return topicMatches([f.nameEn ?? "", f.nameAr ?? "", ...(f.aliases ?? [])], q); })
    .map((t) => {
      const f = (t.fields ?? {}) as TopicFields;
      return { id: t.id, name: topicName(f), situation: f.kind === "situation", held: (n.get(t.id) ?? 0) + (a.get(t.id) ?? 0) };
    });
}

export async function topicView(workspaceId: string, userId: string, id: string) {
  await gate(workspaceId, userId);
  const t = await topicOf(workspaceId, id);
  const f = (t.fields ?? {}) as TopicFields;
  return { id: t.id, name: topicName(f), nameEn: f.nameEn ?? "", nameAr: f.nameAr ?? "", aliases: f.aliases ?? [], summary: f.summary ?? "", situation: f.kind === "situation", held: await heldFor(workspaceId, id) };
}

export async function createTopic(workspaceId: string, userId: string, input: unknown) {
  await gate(workspaceId, userId);
  const b = (input ?? {}) as { name?: unknown; situation?: unknown };
  const name = typeof b.name === "string" ? b.name.trim().slice(0, 120) : "";
  if (!name) throw new LiteracyError("Give it a name.", "INVALID");
  const fields: TopicFields = /[؀-ۿ]/.test(name) ? { nameAr: name } : { nameEn: name };
  if (b.situation === true) fields.kind = "situation";
  const existing = (await searchTopics(workspaceId, userId, name)).find((x) => foldSearch(x.name).split(" · ").some((p) => p === foldSearch(name)));
  if (existing) return { id: existing.id, existed: true };
  const item = await db.litItem.create({
    data: { workspaceId, type: "topic", ref: `own:${randomUUID()}`, status: "personal", fields: JSON.parse(JSON.stringify(fields)), createdById: userId }, select: { id: true },
  });
  return { id: item.id, existed: false };
}

// ── Linking anything to topics ───────────────────────────────────────────

/** The item for a reference, made if it is a collection text or a Seerah milestone the reader has not touched yet. */
async function itemForRef(workspaceId: string, userId: string, ref: string) {
  const t = await textForAsync(ref);
  if (t) {
    const itemType = t.subject === "dua" ? "dua" : "hadith";
    return db.litItem.upsert({
      where: { workspaceId_type_ref: { workspaceId, type: itemType, ref } },
      create: { workspaceId, type: itemType, ref, status: "primary", createdById: userId }, update: {}, select: { id: true },
    });
  }
  if (ref.startsWith("seerah:")) {
    return db.litItem.upsert({
      where: { workspaceId_type_ref: { workspaceId, type: "event", ref } },
      create: { workspaceId, type: "event", ref, status: "personal", createdById: userId }, update: {}, select: { id: true },
    });
  }
  const found = await db.litItem.findFirst({ where: { workspaceId, ref, type: { in: ["event", "surah", "person"] } }, select: { id: true } });
  if (found) return found;
  if (/^surah:\d{1,3}$/.test(ref)) {
    return db.litItem.upsert({
      where: { workspaceId_type_ref: { workspaceId, type: "surah", ref } },
      create: { workspaceId, type: "surah", ref, status: "personal", createdById: userId }, update: {}, select: { id: true },
    });
  }
  throw new LiteracyError("That isn't something that can be linked.", "NOT_FOUND");
}

export async function topicsOf(workspaceId: string, userId: string, ref: string) {
  await gate(workspaceId, userId);
  const all = await searchTopics(workspaceId, userId, "");
  const item = await db.litItem.findFirst({ where: { workspaceId, ref }, select: { id: true } });
  const linked = item ? await db.litLink.findMany({ where: { fromId: item.id, kind: "about", target: { startsWith: "item:" } }, select: { target: true } }) : [];
  const ids = new Set(linked.map((l) => l.target.replace(/^item:/, "")));
  return { topics: all.filter((t) => ids.has(t.id)).map((t) => t.id), all };
}

/** Set exactly which topics an item is linked to. Topics from another workspace are ignored. */
export async function setTopics(workspaceId: string, userId: string, input: unknown) {
  await gate(workspaceId, userId);
  const b = (input ?? {}) as { ref?: unknown; topics?: unknown };
  if (typeof b.ref !== "string") throw new LiteracyError("Link what?", "INVALID");
  if (!Array.isArray(b.topics) || b.topics.length > 30) throw new LiteracyError("The topics must be a short list.", "INVALID");
  const item = await itemForRef(workspaceId, userId, b.ref);
  const valid = await db.litItem.findMany({
    where: { workspaceId, type: "topic", id: { in: b.topics.filter((x): x is string => typeof x === "string") } }, select: { id: true },
  });
  const want = valid.map((v) => `item:${v.id}`);
  const before = await db.litLink.findMany({ where: { fromId: item.id, kind: "about", target: { startsWith: "item:" } }, select: { target: true } });
  const beforeTopics = await db.litItem.findMany({ where: { id: { in: before.map((l) => l.target.replace(/^item:/, "")) }, type: "topic" }, select: { id: true } });
  const topicTargets = new Set(beforeTopics.map((t) => `item:${t.id}`));
  await db.litLink.deleteMany({ where: { fromId: item.id, kind: "about", target: { in: [...topicTargets].filter((t) => !want.includes(t)) } } });
  for (const target of want) {
    await db.litLink.upsert({ where: { fromId_target_kind: { fromId: item.id, target, kind: "about" } }, create: { workspaceId, fromId: item.id, target, kind: "about" }, update: {} });
  }
  const touched = new Set([...want, ...topicTargets].map((t) => t.replace(/^item:/, "")));
  for (const id of touched) await promptCards(workspaceId, userId, id);
  return { topics: valid.map((v) => v.id) };
}

/** The prompt cards of one topic, for "Practise this topic" (whatever is due). */
export async function practiseCardIds(workspaceId: string, userId: string, topicId: string): Promise<string[]> {
  await gate(workspaceId, userId);
  await topicOf(workspaceId, topicId);
  await promptCards(workspaceId, userId, topicId);
  const cards = await db.litCard.findMany({ where: { itemId: topicId, kind: { in: ["topic_open", "topic_cross", "topic_multi", "topic_all", "situation_recall"] } }, select: { id: true } });
  return cards.map((c) => c.id);
}

/** The recall card of a held item that a tick should also credit. */
export const CREDIT_KIND: Partial<Record<HeldKind, CardKind>> = { hadith: "topic", dua: "recall", event: "event_what", person: "person_who" };
