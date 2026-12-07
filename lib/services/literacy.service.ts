/**
 * Islamic literacy workspaces (kind 'literacy'): the reader's plan, the
 * books and lectures they are working through, what they capture, and the
 * minutes they actually study.
 *
 * Every read and write is scoped to a workspace the caller belongs to, and
 * every id that arrives from a request (a resource, a capture) is looked up
 * WITH that workspace in the where clause, so an id from another workspace is
 * simply not found. Counts come from LitEvent and LitActive, never from a
 * row's last-edited time.
 */

import { db } from "@/lib/db";
import { getWorkspaceWithRole, isAdmin } from "@/lib/services/workspaces.service";
import { parsePlan, blockFor, type Plan } from "@/lib/literacy/plan";
import { dayKey, planWeek, weekRange } from "@/lib/literacy/time";
import { CAPTURE_KINDS, captureStatus, type CaptureKind, type SourceStatus } from "@/lib/literacy/status";

export class LiteracyError extends Error {
  constructor(message: string, public readonly code: "NOT_FOUND" | "FORBIDDEN" | "INVALID") {
    super(message);
    this.name = "LiteracyError";
  }
}

export const SUBJECTS = {
  seerah:   "Seerah",
  hadith:   "Hadith",
  quran:    "Qurʾān",
  dua:      "Duʿāʾ and adhkār",
  history:  "Ṣaḥābah and history",
  tazkiyah: "Tazkiyah",
  other:    "Other",
} as const;
export type Subject = keyof typeof SUBJECTS;

export const RESOURCE_KINDS = {
  book:    { name: "Book",           unit: "Chapter" },
  series:  { name: "Lecture series", unit: "Lecture" },
  course:  { name: "Course",         unit: "Lesson" },
  tafsir:  { name: "Tafsīr series",  unit: "Episode" },
  lecture: { name: "Single lecture", unit: "Lecture" },
} as const;
export type ResourceKind = keyof typeof RESOURCE_KINDS;

export async function gate(workspaceId: string, userId: string) {
  const g = await getWorkspaceWithRole(workspaceId, userId);
  if (g.workspace.kind !== "literacy") throw new LiteracyError("This isn't an Islamic literacy workspace.", "NOT_FOUND");
  return g;
}

async function gateAdmin(workspaceId: string, userId: string) {
  const g = await gate(workspaceId, userId);
  if (!isAdmin(g.role)) throw new LiteracyError("Only the workspace's owner can change this.", "FORBIDDEN");
  return g;
}

function str(v: unknown, what: string, max: number, required = false): string {
  if (v == null || v === "") {
    if (required) throw new LiteracyError(`${what} is needed.`, "INVALID");
    return "";
  }
  if (typeof v !== "string") throw new LiteracyError(`${what} must be text.`, "INVALID");
  const s = v.trim();
  if (required && !s) throw new LiteracyError(`${what} is needed.`, "INVALID");
  if (s.length > max) throw new LiteracyError(`${what} is too long (${max} characters at most).`, "INVALID");
  return s;
}

export function idem(v: unknown): string {
  if (typeof v !== "string" || v.length < 8 || v.length > 100) throw new LiteracyError("A request key is needed.", "INVALID");
  return v;
}

const isUnique = (e: unknown) => (e as { code?: string })?.code === "P2002";

// ── Plan ─────────────────────────────────────────────────────────────────

export async function getPlan(workspaceId: string, userId: string): Promise<Plan> {
  await gate(workspaceId, userId);
  const row = await db.litPlan.findUnique({ where: { workspaceId }, select: { plan: true } });
  return parsePlan(row?.plan ?? null);
}

export async function savePlan(workspaceId: string, userId: string, input: unknown): Promise<Plan> {
  await gateAdmin(workspaceId, userId);
  let plan: Plan;
  try { plan = parsePlan(input); } catch (e) { throw new LiteracyError((e as Error).message, "INVALID"); }
  const json = JSON.parse(JSON.stringify(plan));
  await db.litPlan.upsert({ where: { workspaceId }, create: { workspaceId, plan: json }, update: { plan: json } });
  return plan;
}

// ── Resources ────────────────────────────────────────────────────────────

export type ResourceRow = {
  id: string; kind: string; title: string; url: string | null; subject: string;
  unitLabel: string; units: number | null; done: number; finishedAt: Date | null; lastAt: Date | null; createdAt: Date;
};

const RESOURCE_SELECT = {
  id: true, kind: true, title: true, url: true, subject: true, unitLabel: true,
  units: true, done: true, finishedAt: true, lastAt: true, createdAt: true,
} as const;

/** In progress first (the most recently worked on at the top), then not
 *  started, then finished. */
export async function listResources(workspaceId: string, userId: string): Promise<ResourceRow[]> {
  await gate(workspaceId, userId);
  const rows = await db.litResource.findMany({ where: { workspaceId }, select: RESOURCE_SELECT });
  const rank = (r: ResourceRow) => (r.finishedAt ? 2 : r.lastAt ? 0 : 1);
  return rows.sort((a, b) =>
    rank(a) - rank(b) ||
    (b.lastAt?.getTime() ?? 0) - (a.lastAt?.getTime() ?? 0) ||
    b.createdAt.getTime() - a.createdAt.getTime());
}

function readResource(input: Record<string, unknown>, partial: boolean) {
  const out: Partial<{ kind: ResourceKind; title: string; url: string | null; subject: Subject; unitLabel: string; units: number | null }> = {};
  if (!partial || input.kind !== undefined) {
    if (typeof input.kind !== "string" || !(input.kind in RESOURCE_KINDS)) throw new LiteracyError("Choose what kind of resource this is.", "INVALID");
    out.kind = input.kind as ResourceKind;
  }
  if (!partial || input.title !== undefined) out.title = str(input.title, "A title", 200, true);
  if (!partial || input.url !== undefined) {
    const url = str(input.url, "The link", 2000);
    if (url && !/^https?:\/\//i.test(url)) throw new LiteracyError("The link must start with http:// or https://.", "INVALID");
    out.url = url || null;
  }
  if (!partial || input.subject !== undefined) {
    const s = input.subject ?? "other";
    if (typeof s !== "string" || !(s in SUBJECTS)) throw new LiteracyError("Choose a subject.", "INVALID");
    out.subject = s as Subject;
  }
  if (!partial || input.unitLabel !== undefined) {
    out.unitLabel = str(input.unitLabel, "The unit", 30) || (out.kind ? RESOURCE_KINDS[out.kind].unit : "Chapter");
  }
  if (!partial || input.units !== undefined) {
    const u = input.units;
    if (u == null || u === "") out.units = null;
    else {
      const n = Number(u);
      if (!Number.isInteger(n) || n < 1 || n > 10000) throw new LiteracyError("The number of units must be a whole number from 1 to 10,000.", "INVALID");
      out.units = n;
    }
  }
  return out;
}

export async function createResource(workspaceId: string, userId: string, input: unknown): Promise<ResourceRow> {
  await gateAdmin(workspaceId, userId);
  const r = readResource((input ?? {}) as Record<string, unknown>, false);
  const units = r.kind === "lecture" ? 1 : r.units ?? null;
  return db.litResource.create({
    data: {
      workspaceId, kind: r.kind!, title: r.title!, url: r.url ?? null, subject: r.subject ?? "other",
      unitLabel: r.unitLabel!, units,
    },
    select: RESOURCE_SELECT,
  });
}

async function findResource(workspaceId: string, resourceId: string) {
  const r = await db.litResource.findFirst({ where: { id: resourceId, workspaceId }, select: RESOURCE_SELECT });
  if (!r) throw new LiteracyError("That resource isn't in this workspace.", "NOT_FOUND");
  return r;
}

export async function updateResource(workspaceId: string, userId: string, resourceId: string, input: unknown): Promise<ResourceRow> {
  await gateAdmin(workspaceId, userId);
  const cur = await findResource(workspaceId, resourceId);
  const r = readResource((input ?? {}) as Record<string, unknown>, true);
  const units = r.units === undefined ? cur.units : r.units;
  const done = units != null ? Math.min(cur.done, units) : cur.done;
  return db.litResource.update({
    where: { id: resourceId },
    data: {
      ...r, done,
      finishedAt: units != null && done >= units ? (cur.finishedAt ?? new Date()) : null,
    },
    select: RESOURCE_SELECT,
  });
}

export async function deleteResource(workspaceId: string, userId: string, resourceId: string) {
  await gateAdmin(workspaceId, userId);
  await findResource(workspaceId, resourceId);
  await db.litResource.delete({ where: { id: resourceId } });
}

/**
 * Mark the next unit done (delta 1) or take the last one back (delta -1).
 * One action from the page. The event's key makes a double tap or a retried
 * request count once: the second arrives, finds its key used, and changes
 * nothing.
 */
export async function markUnit(
  workspaceId: string, userId: string, resourceId: string, delta: unknown, key: unknown,
): Promise<ResourceRow> {
  await gateAdmin(workspaceId, userId);
  if (delta !== 1 && delta !== -1) throw new LiteracyError("A unit is marked one at a time.", "INVALID");
  const idemKey = `unit:${userId}:${idem(key)}`;
  return db.$transaction(async (tx) => {
    const cur = await tx.litResource.findFirst({ where: { id: resourceId, workspaceId }, select: RESOURCE_SELECT });
    if (!cur) throw new LiteracyError("That resource isn't in this workspace.", "NOT_FOUND");
    const seen = await tx.litEvent.findUnique({ where: { idemKey }, select: { id: true } });
    if (seen) return cur;
    const done = Math.max(0, cur.units != null ? Math.min(cur.units, cur.done + delta) : cur.done + delta);
    if (done === cur.done) return cur;
    await tx.litEvent.create({
      data: {
        userId, workspaceId, resourceId, idemKey,
        type: delta === 1 ? "UNIT_DONE" : "UNIT_UNDONE",
        data: { unit: delta === 1 ? done : cur.done },
      },
    });
    const finished = cur.units != null && done >= cur.units;
    return tx.litResource.update({
      where: { id: resourceId },
      data: { done, lastAt: new Date(), finishedAt: finished ? (cur.finishedAt ?? new Date()) : null },
      select: RESOURCE_SELECT,
    });
  });
}

// ── Captures ─────────────────────────────────────────────────────────────

export type CaptureRow = {
  id: string; ref: string; status: SourceStatus; createdAt: Date;
  text: string; kind: CaptureKind | null; processed: boolean;
  resource: { id: string; title: string; unitLabel: string; unit: number | null } | null;
};

type CaptureFields = { text?: string; kind?: CaptureKind | null; processed?: boolean; unit?: number | null };

export async function listCaptures(workspaceId: string, userId: string, opts: { all?: boolean } = {}): Promise<CaptureRow[]> {
  await gate(workspaceId, userId);
  const rows = await db.litItem.findMany({
    where: { workspaceId, type: "capture" },
    orderBy: { createdAt: "desc" },
    take: 500,
    select: { id: true, ref: true, status: true, fields: true, createdAt: true, resourceId: true },
  });
  const resIds = [...new Set(rows.map((r) => r.resourceId).filter((x): x is string => !!x))];
  const res = resIds.length
    ? await db.litResource.findMany({ where: { id: { in: resIds }, workspaceId }, select: { id: true, title: true, unitLabel: true } })
    : [];
  const byId = new Map(res.map((r) => [r.id, r]));
  return rows
    .map((r) => {
      const f = (r.fields ?? {}) as CaptureFields;
      const src = r.resourceId ? byId.get(r.resourceId) : undefined;
      return {
        id: r.id, ref: r.ref, status: r.status as SourceStatus, createdAt: r.createdAt,
        text: f.text ?? "", kind: f.kind ?? null, processed: !!f.processed,
        resource: src ? { ...src, unit: f.unit ?? null } : null,
      };
    })
    .filter((c) => opts.all || !c.processed);
}

/**
 * One line, kept. `ref` is made by the page before it sends, so the same
 * capture sent twice is the same row: the unique (workspace, type, ref) makes
 * the second a no-op that returns the first.
 */
export async function createCapture(workspaceId: string, userId: string, input: unknown): Promise<CaptureRow> {
  await gate(workspaceId, userId);
  const b = (input ?? {}) as Record<string, unknown>;
  const ref = idem(b.ref);
  const text = str(b.text, "Something to capture", 1000, true);
  const kind = b.kind == null || b.kind === "" ? null : b.kind;
  if (kind !== null && !(CAPTURE_KINDS as readonly unknown[]).includes(kind)) throw new LiteracyError("That isn't something that can be captured.", "INVALID");
  let resource: { id: string; title: string; unitLabel: string; done: number } | null = null;
  if (b.resourceId) {
    if (typeof b.resourceId !== "string") throw new LiteracyError("Unknown resource.", "INVALID");
    resource = await db.litResource.findFirst({
      where: { id: b.resourceId, workspaceId }, select: { id: true, title: true, unitLabel: true, done: true },
    });
    if (!resource) throw new LiteracyError("That resource isn't in this workspace.", "NOT_FOUND");
  }
  const unit = resource ? Math.max(1, resource.done) : null;
  const fields: CaptureFields = { text, kind: kind as CaptureKind | null, unit };
  const status = captureStatus(kind as CaptureKind | null, !!resource);

  let row: { id: string; ref: string; status: string; createdAt: Date; fields: unknown };
  try {
    row = await db.$transaction(async (tx) => {
      const item = await tx.litItem.create({
        data: { workspaceId, type: "capture", ref, status, fields, resourceId: resource?.id ?? null, createdById: userId },
        select: { id: true, ref: true, status: true, createdAt: true, fields: true },
      });
      await tx.litEvent.create({
        data: { userId, workspaceId, itemId: item.id, resourceId: resource?.id ?? null, type: "CAPTURED", idemKey: `cap:${workspaceId}:${ref}`, data: { kind } },
      });
      return item;
    });
  } catch (e) {
    if (!isUnique(e)) throw e;
    const existing = await db.litItem.findUnique({
      where: { workspaceId_type_ref: { workspaceId, type: "capture", ref } },
      select: { id: true, ref: true, status: true, createdAt: true, fields: true },
    });
    if (!existing) throw e;
    row = existing;
  }
  const f = row.fields as CaptureFields;
  return {
    id: row.id, ref: row.ref, status: row.status as SourceStatus, createdAt: row.createdAt,
    text: f.text ?? "", kind: f.kind ?? null, processed: !!f.processed,
    resource: resource ? { id: resource.id, title: resource.title, unitLabel: resource.unitLabel, unit: f.unit ?? null } : null,
  };
}

export async function updateCapture(workspaceId: string, userId: string, itemId: string, input: unknown) {
  await gate(workspaceId, userId);
  const cur = await db.litItem.findFirst({ where: { id: itemId, workspaceId, type: "capture" }, select: { fields: true, resourceId: true } });
  if (!cur) throw new LiteracyError("That capture isn't in this workspace.", "NOT_FOUND");
  const b = (input ?? {}) as Record<string, unknown>;
  const f = { ...(cur.fields as CaptureFields) };
  if (b.text !== undefined) f.text = str(b.text, "The capture", 1000, true);
  if (b.processed !== undefined) f.processed = b.processed === true;
  let status: SourceStatus | undefined;
  if (b.kind !== undefined) {
    const kind = b.kind === null || b.kind === "" ? null : b.kind;
    if (kind !== null && !(CAPTURE_KINDS as readonly unknown[]).includes(kind)) throw new LiteracyError("That isn't something that can be captured.", "INVALID");
    f.kind = kind as CaptureKind | null;
    status = captureStatus(f.kind ?? null, !!cur.resourceId);
  }
  await db.litItem.update({ where: { id: itemId }, data: { fields: f, ...(status ? { status } : {}) } });
}

export async function deleteCapture(workspaceId: string, userId: string, itemId: string) {
  await gate(workspaceId, userId);
  const cur = await db.litItem.findFirst({ where: { id: itemId, workspaceId, type: "capture" }, select: { id: true } });
  if (!cur) throw new LiteracyError("That capture isn't in this workspace.", "NOT_FOUND");
  await db.litItem.delete({ where: { id: itemId } });
}

// ── Active time ──────────────────────────────────────────────────────────

/**
 * One minute of study, sent by the page while it is visible and in use. Keyed
 * by the minute, so two open tabs (or two workspaces) count it once.
 */
export async function recordActive(workspaceId: string, userId: string, subject: unknown) {
  await gate(workspaceId, userId);
  const s = typeof subject === "string" && subject in SUBJECTS ? subject : "other";
  const minute = new Date(Math.floor(Date.now() / 60_000) * 60_000);
  await db.litActive.createMany({ data: [{ userId, minute, workspaceId, subject: s }], skipDuplicates: true });
}

/** Minutes studied in this workspace in the plan week holding `now`. */
async function minutesThisWeek(workspaceId: string, userId: string, plan: Plan, now: Date): Promise<number> {
  const today = dayKey(now, plan.timezone);
  const [first, last] = weekRange(plan.startDate, today);
  const since = new Date(now.getTime() - 8 * 86_400_000);
  const rows = await db.litActive.findMany({ where: { userId, workspaceId, minute: { gte: since } }, select: { minute: true } });
  return rows.filter((r) => { const k = dayKey(r.minute, plan.timezone); return k >= first && k <= last; }).length;
}

// ── Today ────────────────────────────────────────────────────────────────

export async function today(workspaceId: string, userId: string, now = new Date()) {
  const g = await gate(workspaceId, userId);
  /* Captures not yet dealt with = all minus processed. A NOT on a JSON path
     would drop the rows that have no `processed` key at all (NULL is never
     "not true" in SQL), which is every fresh capture. */
  const [planRow, resources, captures, processed] = await Promise.all([
    db.litPlan.findUnique({ where: { workspaceId }, select: { plan: true } }),
    listResources(workspaceId, userId),
    db.litItem.count({ where: { workspaceId, type: "capture" } }),
    db.litItem.count({ where: { workspaceId, type: "capture", fields: { path: ["processed"], equals: true } } }),
  ]);
  const inbox = captures - processed;
  const plan = parsePlan(planRow?.plan ?? null);
  const week = planWeek(plan.startDate, dayKey(now, plan.timezone));
  const block = blockFor(plan, week);
  const current = resources.find((r) => !r.finishedAt) ?? null;
  return {
    workspace: g.workspace, role: g.role,
    plan, week, block, current, resources, inbox,
    minutes: await minutesThisWeek(workspaceId, userId, plan, now),
  };
}
