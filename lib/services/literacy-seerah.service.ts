/**
 * The Seerah and its people in a literacy workspace.
 *
 * The milestones come from data/seerah-milestones.json (titles and order
 * only); the reader fills them, adds their own events between them, and
 * records the people involved. Everything written here is the reader's study
 * notes, attributed to a source when they give one, and is shown that way.
 *
 * Cards appear as the notes do: an event gets "what happened" once it has a
 * note of what happened, "what came after" once it has anything, and "why,
 * and what followed" once it has either. Nothing asks the reader to recite
 * their own wording: their note is what they check their answer against.
 */

import { randomUUID } from "crypto";
import { db } from "@/lib/db";
import { gate, idem, LiteracyError } from "@/lib/services/literacy.service";
import { credit, timelineOrder, ownEvent } from "@/lib/services/literacy-review.service";
import { MILESTONES, PERIODS, milestoneRef, yearLabel } from "@/lib/literacy/seerah";
import { demonstratedLevel, DEPENDS_ON, type CardKind, type CardState } from "@/lib/literacy/levels";
import type { SourceStatus } from "@/lib/literacy/status";

const TEXT = 2000;

export interface EventFields {
  title?: string; period?: string; after?: string | null; ce?: number | null; ah?: number | null; approx?: boolean;
  what?: string; why?: string; followed?: string; significance?: string; sources?: string;
  accounts?: { text: string; source: string }[];
}

function text(v: unknown, what: string, max = TEXT): string {
  if (v == null) return "";
  if (typeof v !== "string") throw new LiteracyError(`${what} must be text.`, "INVALID");
  if (v.length > max) throw new LiteracyError(`${what} is too long (${max} characters at most).`, "INVALID");
  return v.trim();
}
function year(v: unknown, what: string, min: number, max: number): number | null {
  if (v == null || v === "") return null;
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new LiteracyError(`${what} must be a year from ${min} to ${max}.`, "INVALID");
  return n;
}

type ReviewRow = { cardId: string; box: number; reps: number; lapses: number; consecutiveLapses: number; successes: number; firstSuccessAt: Date | null; lastSuccessAt: Date | null };
const toState = (r?: ReviewRow): CardState => r
  ? { box: r.box, reps: r.reps, lapses: r.lapses, consecutiveLapses: r.consecutiveLapses, successes: r.successes, firstSuccessAt: r.firstSuccessAt?.getTime() ?? null, lastSuccessAt: r.lastSuccessAt?.getTime() ?? null }
  : { box: 0, reps: 0, lapses: 0, consecutiveLapses: 0, successes: 0, firstSuccessAt: null, lastSuccessAt: null };

// ── Cards follow the notes ───────────────────────────────────────────────

function eventKinds(f: EventFields): CardKind[] {
  const has = (s?: string) => !!s && s.trim().length > 0;
  const k: CardKind[] = [];
  if (has(f.what)) k.push("event_what");
  if (has(f.what) || has(f.why) || has(f.followed) || has(f.significance)) k.push("event_next");
  if (has(f.why) || has(f.followed)) k.push("event_context");
  return k;
}
function personKinds(f: { role?: string; why?: string }): CardKind[] {
  const k: CardKind[] = [];
  if (f.role?.trim() || f.why?.trim()) k.push("person_who");
  if (f.role?.trim()) k.push("person_name");
  return k;
}

async function ensureCards(workspaceId: string, userId: string, itemId: string, kinds: CardKind[], intent: string) {
  await db.litUserItem.upsert({
    where: { userId_itemId: { userId, itemId } }, create: { userId, itemId, intent }, update: { intent },
  });
  for (const kind of kinds) {
    const key = `${itemId}:${kind}`;
    const card = await db.litCard.upsert({ where: { key }, create: { workspaceId, itemId, kind, key, dependsOn: DEPENDS_ON[kind] }, update: {}, select: { id: true } });
    await db.litReview.upsert({
      where: { userId_cardId: { userId, cardId: card.id } }, create: { userId, cardId: card.id, workspaceId, box: 0 }, update: {},
    });
  }
}

/** Cards whose answer depends on these fields, reset to box 2 with no evidence (the reader said the answer changed). */
async function resetFor(userId: string, itemId: string, fields: string[]) {
  if (!fields.length) return;
  const cards = await db.litCard.findMany({ where: { itemId, dependsOn: { hasSome: fields } }, select: { id: true } });
  for (const c of cards) {
    await db.litReview.updateMany({
      where: { userId, cardId: c.id },
      data: { box: 2, successes: 0, firstSuccessAt: null, lastSuccessAt: null, consecutiveLapses: 0, due: new Date() },
    });
  }
}

// ── The timeline ─────────────────────────────────────────────────────────

export interface EventView {
  ref: string; period: string; title: string; own: boolean; year: string;
  ce: number | null; ah: number | null; approx: boolean;
  fields: EventFields; status: SourceStatus | null; written: boolean;
  people: { id: string; name: string }[];
  level: string | null; testedFields: string[];
}

export async function timeline(workspaceId: string, userId: string) {
  await gate(workspaceId, userId);
  const [order, items, people] = await Promise.all([
    timelineOrder(workspaceId),
    db.litItem.findMany({ where: { workspaceId, type: "event" }, select: { id: true, ref: true, fields: true, status: true } }),
    db.litItem.findMany({ where: { workspaceId, type: "person" }, select: { id: true, fields: true }, orderBy: { createdAt: "asc" } }),
  ]);
  const byRef = new Map(items.map((i) => [i.ref, i]));
  const ids = items.map((i) => i.id);
  const [links, cards] = await Promise.all([
    db.litLink.findMany({ where: { workspaceId, fromId: { in: ids }, kind: "involves" }, select: { fromId: true, target: true } }),
    db.litCard.findMany({ where: { itemId: { in: ids } }, select: { id: true, itemId: true, kind: true, dependsOn: true } }),
  ]);
  const reviews = await db.litReview.findMany({ where: { userId, cardId: { in: cards.map((c) => c.id) } } });
  const rev = new Map(reviews.map((r) => [r.cardId, r]));
  const personName = new Map(people.map((p) => [p.id, ((p.fields ?? {}) as { name?: string }).name ?? "Unnamed"]));

  const events: EventView[] = order.map((e) => {
    const item = byRef.get(e.ref);
    const f = ((item?.fields ?? {}) as EventFields);
    const mine = item ? cards.filter((c) => c.itemId === item.id) : [];
    const states = mine.map((c) => ({ kind: c.kind as CardKind, state: toState(rev.get(c.id)) }));
    const tested = new Set<string>();
    for (const c of mine) if ((rev.get(c.id)?.successes ?? 0) > 0) c.dependsOn.forEach((d) => tested.add(d));
    const ce = (f.ce ?? e.ce) ?? null, ah = (f.ah ?? e.ah) ?? null, approx = f.approx ?? e.approx ?? false;
    return {
      ref: e.ref, period: e.period, title: e.title, own: e.own,
      ce, ah, approx, year: yearLabel({ ce, ah, approx }),
      fields: f, status: (item?.status as SourceStatus) ?? null, written: eventKinds(f).length > 0,
      people: item ? links.filter((l) => l.fromId === item.id).map((l) => {
        const id = l.target.replace(/^item:/, "");
        return { id, name: personName.get(id) ?? "Removed" };
      }) : [],
      level: demonstratedLevel("seerah", states, { encountered: !!item }),
      testedFields: [...tested],
    };
  });
  return {
    periods: PERIODS,
    events,
    people: people.map((p) => ({ id: p.id, name: ((p.fields ?? {}) as { name?: string }).name ?? "Unnamed" })),
  };
}

/**
 * Save an event: a milestone's notes, or a new event of the reader's own
 * (ref "new", with a title, its period, and the event it goes after). Fields
 * left out are kept. `resetFields` names fields whose change the reader said
 * alters the answer, so the cards that test them start again.
 */
export async function saveEvent(workspaceId: string, userId: string, input: unknown) {
  await gate(workspaceId, userId);
  const b = (input ?? {}) as Record<string, unknown>;
  let ref = typeof b.ref === "string" ? b.ref : "";
  const isNew = ref === "new";
  if (isNew) ref = `own:${randomUUID()}`;
  else if (ref.startsWith("seerah:")) {
    if (!MILESTONES.some((m) => milestoneRef(m.id) === ref)) throw new LiteracyError("That milestone isn't on the timeline.", "NOT_FOUND");
  } else if (!ref.startsWith("own:")) throw new LiteracyError("Which event?", "INVALID");

  const existing = isNew ? null : await db.litItem.findUnique({
    where: { workspaceId_type_ref: { workspaceId, type: "event", ref } }, select: { id: true, fields: true, resourceId: true },
  });
  if (!isNew && ref.startsWith("own:") && !existing) throw new LiteracyError("That event isn't in this workspace.", "NOT_FOUND");
  const f: EventFields = { ...((existing?.fields ?? {}) as EventFields) };

  if (isNew || ref.startsWith("own:")) {
    if (isNew || b.title !== undefined) { f.title = text(b.title, "A title", 200); if (!f.title) throw new LiteracyError("Give the event a title.", "INVALID"); }
    if (isNew) {
      if (typeof b.period !== "string" || !PERIODS.some((p) => p.id === b.period)) throw new LiteracyError("Which period is it in?", "INVALID");
      f.period = b.period;
      f.after = typeof b.after === "string" ? b.after : null;
    }
  }
  for (const k of ["what", "why", "followed", "significance", "sources"] as const) {
    if (b[k] !== undefined) f[k] = text(b[k], k === "sources" ? "Sources" : "A note");
  }
  if (b.ce !== undefined) f.ce = year(b.ce, "The year", 400, 2100);
  if (b.ah !== undefined) f.ah = year(b.ah, "The Hijri year", -60, 1500);
  if (b.approx !== undefined) f.approx = b.approx === true;
  if (b.accounts !== undefined) {
    if (!Array.isArray(b.accounts) || b.accounts.length > 10) throw new LiteracyError("Accounts must be a short list.", "INVALID");
    f.accounts = b.accounts.map((a, i) => {
      const r = (a ?? {}) as Record<string, unknown>;
      return { text: text(r.text, `Account ${i + 1}`), source: text(r.source, `Account ${i + 1}’s source`, 300) };
    }).filter((a) => a.text);
  }
  let resourceId: string | null = existing?.resourceId ?? null;
  if (typeof b.resourceId === "string") {
    const r = await db.litResource.findFirst({ where: { id: b.resourceId, workspaceId }, select: { id: true } });
    if (!r) throw new LiteracyError("That resource isn't in this workspace.", "NOT_FOUND");
    resourceId = r.id;
  }
  const status: SourceStatus = f.sources || resourceId ? "notes" : "personal";
  const json = JSON.parse(JSON.stringify(f));
  const item = await db.litItem.upsert({
    where: { workspaceId_type_ref: { workspaceId, type: "event", ref } },
    create: { workspaceId, type: "event", ref, status, fields: json, resourceId, createdById: userId },
    update: { status, fields: json, resourceId },
    select: { id: true },
  });

  if (Array.isArray(b.people)) {
    const ids = b.people.filter((x): x is string => typeof x === "string").slice(0, 40);
    const valid = await db.litItem.findMany({ where: { workspaceId, type: "person", id: { in: ids } }, select: { id: true } });
    const want = new Set(valid.map((v) => `item:${v.id}`));
    await db.litLink.deleteMany({ where: { fromId: item.id, kind: "involves", target: { notIn: [...want] } } });
    for (const t of want) {
      await db.litLink.upsert({
        where: { fromId_target_kind: { fromId: item.id, target: t, kind: "involves" } },
        create: { workspaceId, fromId: item.id, target: t, kind: "involves" }, update: {},
      });
    }
  }
  if (Array.isArray(b.resetFields)) await resetFor(userId, item.id, b.resetFields.filter((x): x is string => typeof x === "string"));
  await ensureCards(workspaceId, userId, item.id, eventKinds(f), "contextualised");
  await db.litEvent.create({
    data: { userId, workspaceId, itemId: item.id, resourceId, type: isNew ? "EVENT_ADDED" : "NOTE_UPDATED", idemKey: `ev:${userId}:${item.id}:${Date.now()}`, data: {} },
  }).catch(() => {});
  return { ref };
}

export async function deleteOwnEvent(workspaceId: string, userId: string, ref: string) {
  await gate(workspaceId, userId);
  if (!ref.startsWith("own:")) throw new LiteracyError("Only events you added can be removed.", "INVALID");
  const item = await db.litItem.findUnique({ where: { workspaceId_type_ref: { workspaceId, type: "event", ref } }, select: { id: true } });
  if (!item) throw new LiteracyError("That event isn't in this workspace.", "NOT_FOUND");
  await db.litItem.delete({ where: { id: item.id } });
}

// ── People ───────────────────────────────────────────────────────────────

export async function people(workspaceId: string, userId: string) {
  await gate(workspaceId, userId);
  const rows = await db.litItem.findMany({ where: { workspaceId, type: "person" }, select: { id: true, ref: true, fields: true, status: true }, orderBy: { createdAt: "asc" } });
  const ids = rows.map((r) => r.id);
  const [links, cards, order, events] = await Promise.all([
    db.litLink.findMany({ where: { workspaceId, target: { in: ids.map((i) => `item:${i}`) }, kind: "involves" }, select: { fromId: true, target: true } }),
    db.litCard.findMany({ where: { itemId: { in: ids } }, select: { id: true, itemId: true, kind: true } }),
    timelineOrder(workspaceId),
    db.litItem.findMany({ where: { workspaceId, type: "event" }, select: { id: true, ref: true } }),
  ]);
  const reviews = await db.litReview.findMany({ where: { userId, cardId: { in: cards.map((c) => c.id) } } });
  const rev = new Map(reviews.map((r) => [r.cardId, r]));
  const refOf = new Map(events.map((e) => [e.id, e.ref]));
  const titleOf = new Map(order.map((e) => [e.ref, e.title]));
  return rows.map((r) => {
    const f = (r.fields ?? {}) as { name?: string; role?: string; why?: string };
    const states = cards.filter((c) => c.itemId === r.id).map((c) => ({ kind: c.kind as CardKind, state: toState(rev.get(c.id)) }));
    return {
      id: r.id, ref: r.ref, name: f.name ?? "", role: f.role ?? "", why: f.why ?? "", status: r.status as SourceStatus,
      events: links.filter((l) => l.target === `item:${r.id}`).map((l) => refOf.get(l.fromId)).filter((x): x is string => !!x)
        .map((ref) => ({ ref, title: titleOf.get(ref) ?? "" })),
      level: demonstratedLevel("person", states, { encountered: true }),
    };
  });
}

export async function savePerson(workspaceId: string, userId: string, input: unknown) {
  await gate(workspaceId, userId);
  const b = (input ?? {}) as Record<string, unknown>;
  const name = text(b.name, "A name", 120);
  if (!name) throw new LiteracyError("Give the person a name.", "INVALID");
  const fields = { name, role: text(b.role, "Who they were", 300), why: text(b.why, "Why they matter") };
  if (typeof b.id === "string") {
    const cur = await db.litItem.findFirst({ where: { id: b.id, workspaceId, type: "person" }, select: { id: true } });
    if (!cur) throw new LiteracyError("That person isn't in this workspace.", "NOT_FOUND");
    await db.litItem.update({ where: { id: cur.id }, data: { fields } });
    if (Array.isArray(b.resetFields)) await resetFor(userId, cur.id, b.resetFields.filter((x): x is string => typeof x === "string"));
    await ensureCards(workspaceId, userId, cur.id, personKinds(fields), "recalled");
    return { id: cur.id };
  }
  const item = await db.litItem.create({
    data: { workspaceId, type: "person", ref: `own:${randomUUID()}`, status: "personal", fields, createdById: userId }, select: { id: true, ref: true },
  });
  await ensureCards(workspaceId, userId, item.id, personKinds(fields), "recalled");
  return { id: item.id, ref: item.ref };
}

export async function deletePerson(workspaceId: string, userId: string, id: string) {
  await gate(workspaceId, userId);
  const cur = await db.litItem.findFirst({ where: { id, workspaceId, type: "person" }, select: { id: true } });
  if (!cur) throw new LiteracyError("That person isn't in this workspace.", "NOT_FOUND");
  await db.litLink.deleteMany({ where: { workspaceId, target: `item:${id}` } });
  await db.litItem.delete({ where: { id } });
}

// ── Drills ───────────────────────────────────────────────────────────────

/**
 * The result of a drill: each event asked about, recalled or not. Every
 * event with a "what came after" card is credited, so the timeline drills
 * feed the same evidence as review. The drill itself is recorded with its
 * score, once, by its key.
 */
export async function recordDrill(workspaceId: string, userId: string, input: unknown) {
  await gate(workspaceId, userId);
  const b = (input ?? {}) as { kind?: unknown; results?: unknown; key?: unknown; label?: unknown };
  const key = idem(b.key);
  if (b.kind !== "order" && b.kind !== "blank" && b.kind !== "narrate") throw new LiteracyError("Which drill?", "INVALID");
  if (!Array.isArray(b.results) || b.results.length > 120) throw new LiteracyError("The results must be a list.", "INVALID");
  const results = b.results
    .map((r) => (r ?? {}) as { ref?: unknown; ok?: unknown })
    .filter((r): r is { ref: string; ok: boolean } => typeof r.ref === "string")
    .map((r) => ({ ref: r.ref, ok: r.ok === true }));
  const items = await db.litItem.findMany({ where: { workspaceId, type: "event", ref: { in: results.map((r) => r.ref) } }, select: { id: true, ref: true } });
  const cards = await db.litCard.findMany({ where: { itemId: { in: items.map((i) => i.id) }, kind: "event_next" }, select: { id: true, itemId: true, kind: true } });
  const itemOf = new Map(items.map((i) => [i.ref, i.id]));
  let credited = 0;
  for (const r of results) {
    const card = cards.find((c) => c.itemId === itemOf.get(r.ref));
    if (!card) continue;
    await credit(workspaceId, userId, card, r.ok ? "good" : "again", false, `drill:${userId}:${key}:${r.ref}`, "DRILLED");
    credited++;
  }
  const right = results.filter((r) => r.ok).length;
  await db.litEvent.create({
    data: {
      userId, workspaceId, type: "DRILL", idemKey: `drill:${userId}:${key}`,
      data: { kind: b.kind, right, total: results.length, label: typeof b.label === "string" ? b.label.slice(0, 200) : null },
    },
  }).catch(() => {});
  return { right, total: results.length, credited };
}

export { ownEvent };
