/**
 * The study plan of an Islamic literacy workspace, as stored in LitPlan.
 *
 * The plan is the reader's own (their weeks, projects and targets), so it is
 * entered in the app and never committed: this file only knows its SHAPE.
 * Stored as JSON with a version, and every read goes through `parsePlan`,
 * which migrates an older version forward and refuses anything malformed
 * rather than letting a bad field reach the page.
 *
 * No zod in this project, so the checks are written out. They are small.
 */

export const PLAN_VERSION = 1;

/** A run of weeks with one primary project: "Weeks 1–4, the Seerah". */
export interface PlanBlock {
  from: number;
  to: number;
  project: string;
  /** The small daily habits that run alongside, as the reader words them. */
  habits: string;
}

/** A six-month aim, as the reader words it: "Hadith memorised", "80–100". */
export interface PlanGoal {
  label: string;
  target: string;
}

export interface Plan {
  version: typeof PLAN_VERSION;
  /** The Monday (or any day) week 1 starts, YYYY-MM-DD, or null before it is set. */
  startDate: string | null;
  /** IANA zone the days and weeks are counted in. */
  timezone: string;
  /** The weekly study budget, in minutes (5½ hours = 330). */
  weeklyMinutes: number;
  /** The daily review budget, in minutes. */
  reviewMinutes: number;
  blocks: PlanBlock[];
  goals: PlanGoal[];
}

export const DEFAULT_PLAN: Plan = {
  version: PLAN_VERSION,
  startDate: null,
  timezone: "Europe/London",
  weeklyMinutes: 330,
  reviewMinutes: 10,
  blocks: [],
  goals: [],
};

export class PlanError extends Error {
  readonly code = "INVALID";
  constructor(message: string) { super(message); this.name = "PlanError"; }
}

const MAX_TEXT = 200;
const MAX_ROWS = 60;

function text(v: unknown, what: string, max = MAX_TEXT): string {
  if (v == null) return "";
  if (typeof v !== "string") throw new PlanError(`${what} must be text.`);
  const s = v.trim();
  if (s.length > max) throw new PlanError(`${what} is too long (${max} characters at most).`);
  return s;
}

function int(v: unknown, what: string, min: number, max: number): number {
  const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v;
  if (typeof n !== "number" || !Number.isInteger(n) || n < min || n > max) {
    throw new PlanError(`${what} must be a whole number from ${min} to ${max}.`);
  }
  return n;
}

export function isTimezone(tz: string): boolean {
  try { new Intl.DateTimeFormat("en-GB", { timeZone: tz }); return true; } catch { return false; }
}

function date(v: unknown): string | null {
  if (v == null || v === "") return null;
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(`${v}T00:00:00Z`))) {
    throw new PlanError("The start date must be a date.");
  }
  return v;
}

/** Bring any stored version up to the current one. Version 0 is a plan saved
 *  before versions existed: the same fields, no `version` key. */
function migrate(raw: Record<string, unknown>): Record<string, unknown> {
  const v = raw.version ?? 0;
  if (v === 0) return { ...raw, version: 1 };
  if (v === PLAN_VERSION) return raw;
  throw new PlanError(`This plan was saved by a newer version of the app (version ${String(v)}).`);
}

/** Read a stored or submitted plan: migrated, checked and tidied. Throws PlanError. */
export function parsePlan(input: unknown): Plan {
  if (input == null) return { ...DEFAULT_PLAN };
  if (typeof input !== "object" || Array.isArray(input)) throw new PlanError("A plan must be an object.");
  const raw = migrate(input as Record<string, unknown>);

  const timezone = text(raw.timezone ?? DEFAULT_PLAN.timezone, "The time zone", 64) || DEFAULT_PLAN.timezone;
  if (!isTimezone(timezone)) throw new PlanError(`“${timezone}” is not a time zone.`);

  const blocksIn = raw.blocks ?? [];
  if (!Array.isArray(blocksIn) || blocksIn.length > MAX_ROWS) throw new PlanError("The weeks must be a list.");
  const blocks: PlanBlock[] = blocksIn.map((b, i) => {
    if (typeof b !== "object" || b == null) throw new PlanError(`Row ${i + 1} is not a row.`);
    const r = b as Record<string, unknown>;
    const from = int(r.from, `Row ${i + 1}’s first week`, 1, 520);
    const to = int(r.to ?? r.from, `Row ${i + 1}’s last week`, 1, 520);
    if (to < from) throw new PlanError(`Row ${i + 1} ends before it starts.`);
    return { from, to, project: text(r.project, `Row ${i + 1}’s project`), habits: text(r.habits, `Row ${i + 1}’s habits`) };
  }).sort((a, b) => a.from - b.from);
  for (let i = 1; i < blocks.length; i++) {
    if (blocks[i].from <= blocks[i - 1].to) {
      throw new PlanError(`Weeks ${blocks[i].from} and ${blocks[i - 1].to} overlap: give each week one project.`);
    }
  }

  const goalsIn = raw.goals ?? [];
  if (!Array.isArray(goalsIn) || goalsIn.length > MAX_ROWS) throw new PlanError("The goals must be a list.");
  const goals: PlanGoal[] = goalsIn
    .map((g, i) => {
      const r = (g ?? {}) as Record<string, unknown>;
      return { label: text(r.label, `Goal ${i + 1}`), target: text(r.target, `Goal ${i + 1}’s target`) };
    })
    .filter((g) => g.label || g.target);

  return {
    version: PLAN_VERSION,
    startDate: date(raw.startDate),
    timezone,
    weeklyMinutes: int(raw.weeklyMinutes ?? DEFAULT_PLAN.weeklyMinutes, "The weekly time", 0, 7 * 24 * 60),
    reviewMinutes: int(raw.reviewMinutes ?? DEFAULT_PLAN.reviewMinutes, "The daily review time", 1, 240),
    blocks,
    goals,
  };
}

/** The block a week falls in, or null between blocks or past the end. */
export function blockFor(plan: Plan, week: number | null): PlanBlock | null {
  if (week == null) return null;
  return plan.blocks.find((b) => week >= b.from && week <= b.to) ?? null;
}
