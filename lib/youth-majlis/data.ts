/**
 * Youth Majlis — the server's view of the cohort.
 *
 * Sessions, membership, settings, and the one thing that makes the portal
 * honest: preparation measured from what a student has actually written in
 * TafsirLab, not from boxes they ticked. Each of the ten tabs is read and its
 * words counted; the question a tab opens with does not count as an answer.
 */

import { wordsBy } from "./written";
import { db } from "@/lib/db";
import { isDemoUser } from "@/lib/demo/identity";
import { MODULES, QUESTIONS, TAB_TITLES } from "@/lib/youth-majlis/content";

// ── Dates (UK) ─────────────────────────────────────────────────────────────

/** Today's date in London, "YYYY-MM-DD". */
export function londonToday(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(now);
}
/** A DATE column as "YYYY-MM-DD" (stored at UTC midnight). */
export const ymd = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : null);
/** Whole days from today (London) to a "YYYY-MM-DD". */
export const daysUntil = (date: string) => Math.round((Date.parse(date) - Date.parse(londonToday())) / 86_400_000);
export function longDate(date: string, withWeekday = true): string {
  return new Intl.DateTimeFormat("en-GB", {
    ...(withWeekday ? { weekday: "long" as const } : {}), day: "numeric", month: "long", year: "numeric",
    timeZone: "Europe/London",
  }).format(new Date(`${date}T12:00:00Z`));
}

// ── Sessions ───────────────────────────────────────────────────────────────

export type PrepItem = { text: string };
export type AgendaItem = { time: string; item: string };

export interface SessionView {
  id: string; moduleN: number; seq: number; surah: number; surahEn: string;
  date: string | null; startTime: string | null; endTime: string | null; venue: string | null;
  ayahFrom: number | null; ayahTo: number | null;
  /** 'ayat': āyah by āyah. 'points': through the notes, point by point. */
  studyBy: "ayat" | "points"; pointFrom: number | null; pointTo: number | null;
  prep: PrepItem[]; prepDue: string | null; takeaways: string[];
  recordingUrl: string | null; followUp: string | null; agenda: AgendaItem[];
  assignments: AssignmentView[];
  /** Prep pack PDFs, uploaded by organisers (lib/youth-majlis/packs). */
  packs: PackView[];
}
export interface PackView { id: string; title: string; fileName: string; bytes: number }
export interface AssignmentView {
  id: string; sessionId: string; point: number | null; ayahFrom: number | null; ayahTo: number | null;
  note: string | null; due: string | null; assignees: { userId: string; name: string }[];
  /** Set for a project (sql 029); research on a point has none. */
  title: string | null;
  /** A project for the whole cohort. */
  everyone: boolean;
  /** How far the project's shared page has got, read from its saved content.
   *  Null until someone has opened it (the page is made on first open). */
  progress: ProjectProgress | null;
}

export interface ProjectProgress { ayat: number; words: number }

/** Āyāt embedded in a page (a range block counts each āyah) and its words. */
export function projectProgress(doc: unknown): ProjectProgress {
  let ayat = 0;
  const walk = (node: unknown) => {
    if (!node || typeof node !== "object") return;
    const nd = node as { type?: string; attrs?: Record<string, unknown>; content?: unknown[] };
    if (nd.type === "ayahBlock") {
      // A selection block ("/a 2:1-5") is one block over several āyāt: endAyah.
      const from = Number(nd.attrs?.ayahNumber);
      const end = Number(nd.attrs?.endAyah);
      ayat += Number.isInteger(from) && Number.isInteger(end) && end > from ? end - from + 1 : 1;
    }
    (nd.content ?? []).forEach(walk);
  };
  walk(doc);
  return { ayat, words: wordsIn(doc) };
}

/** A project page's starting content: its title, the shaykh's brief quoted
 *  beneath it, then a line to start writing on. */
export function projectDoc(title: string, brief: string | null) {
  return {
    type: "doc",
    content: [
      { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: title }] },
      ...(brief ? [{ type: "blockquote", content: [{ type: "paragraph", content: [{ type: "text", text: brief }] }] }] : []),
      { type: "paragraph" },
    ],
  };
}

/** What the cohort has added: the page's starting title and brief are not theirs. */
function written(p: ProjectProgress, title: string | null, note: string | null): ProjectProgress {
  return title ? { ayat: p.ayat, words: Math.max(0, p.words - wordsIn(projectDoc(title, note))) } : p;
}

/** Is this assignment one of the shaykh's projects (rather than point research)? */
export const isProject = (a: Pick<AssignmentView, "title">) => !!a.title;

/** Is this assignment for this student? Projects for everyone are. */
export const isFor = (a: Pick<AssignmentView, "everyone" | "assignees">, userId: string) =>
  a.everyone || a.assignees.some((x) => x.userId === userId);

const arr = <T>(v: unknown, ok: (x: unknown) => x is T): T[] => (Array.isArray(v) ? v.filter(ok) : []);
const isPrep = (x: unknown): x is PrepItem => !!x && typeof (x as PrepItem).text === "string";
const isStr = (x: unknown): x is string => typeof x === "string";
const isAgenda = (x: unknown): x is AgendaItem =>
  !!x && typeof (x as AgendaItem).time === "string" && typeof (x as AgendaItem).item === "string";

export async function getSessions(): Promise<SessionView[]> {
  const rows = await db.youthMajlisSession.findMany({
    orderBy: [{ moduleN: "asc" }, { seq: "asc" }],
    include: {
      assignments: {
        orderBy: [{ point: "asc" }, { createdAt: "asc" }],
        include: { assignees: { include: { user: { select: { id: true, name: true } } } } },
      },
      packs: { where: { ready: true }, orderBy: { createdAt: "asc" }, select: { id: true, title: true, fileName: true, bytes: true } },
    },
  });
  /* Projects' pages, read in one query: a handful of rows, and only the ones
     someone has opened. The saved content trails the live (realtime) copy by
     the save interval, which is close enough for a count. */
  const pageIds = rows.flatMap((r) => r.assignments.map((a) => a.pageId).filter((x): x is string => !!x));
  const pages = pageIds.length
    ? await db.page.findMany({ where: { id: { in: pageIds } }, select: { id: true, tiptapContent: true } })
    : [];
  const progressByPage = new Map(pages.map((p) => [p.id, projectProgress(p.tiptapContent)]));
  return rows.map((r) => {
    const m = MODULES.find((x) => x.n === r.moduleN);
    return {
      id: r.id, moduleN: r.moduleN, seq: r.seq, surah: m?.surah ?? 0, surahEn: m?.surahEn ?? "",
      date: ymd(r.date), startTime: r.startTime, endTime: r.endTime, venue: r.venue,
      ayahFrom: r.ayahFrom, ayahTo: r.ayahTo,
      studyBy: r.studyBy === "points" ? "points" : "ayat", pointFrom: r.pointFrom, pointTo: r.pointTo,
      prep: arr(r.prep, isPrep), prepDue: ymd(r.prepDue), takeaways: arr(r.takeaways, isStr),
      recordingUrl: r.recordingUrl, followUp: r.followUp, agenda: arr(r.agenda, isAgenda),
      assignments: r.assignments.map((a) => ({
        id: a.id, sessionId: a.sessionId, point: a.point, ayahFrom: a.ayahFrom, ayahTo: a.ayahTo,
        note: a.note, due: ymd(a.due),
        assignees: a.assignees.map((x) => ({ userId: x.user.id, name: x.user.name })),
        title: a.title, everyone: a.everyone,
        progress: a.pageId && progressByPage.has(a.pageId) ? written(progressByPage.get(a.pageId)!, a.title, a.note) : null,
      })),
      packs: r.packs,
    };
  });
}

/** What a session goes through, in words: "Āyāt 1–4", "Points 1–5", or null. */
export function sessionScope(s: Pick<SessionView, "studyBy" | "ayahFrom" | "ayahTo" | "pointFrom" | "pointTo">): string | null {
  if (s.studyBy === "points") {
    if (!s.pointFrom) return "Through the ten points";
    const to = s.pointTo && s.pointTo !== s.pointFrom ? s.pointTo : null;
    return to ? `Points ${s.pointFrom}–${to}` : `Point ${s.pointFrom}`;
  }
  if (!s.ayahFrom) return null;
  const to = s.ayahTo && s.ayahTo !== s.ayahFrom ? s.ayahTo : null;
  return to ? `Āyāt ${s.ayahFrom}–${to}` : `Āyah ${s.ayahFrom}`;
}

/** The points a session covers, when it goes through the notes. */
export function sessionPoints(s: Pick<SessionView, "studyBy" | "pointFrom" | "pointTo">): Set<number> {
  if (s.studyBy !== "points") return new Set();
  const from = s.pointFrom ?? 1, to = s.pointTo ?? (s.pointFrom ? s.pointFrom : 10);
  return new Set(Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i));
}

/** The next gathering: the first dated session from today on. */
export function nextSession(sessions: SessionView[]): SessionView | null {
  const today = londonToday();
  return [...sessions].filter((s) => s.date && s.date >= today)
    .sort((a, b) => a.date!.localeCompare(b.date!))[0] ?? null;
}

/** The module being studied: the next session's; else a later module whose
 *  first session is set but not yet dated (a new year, "date to be
 *  confirmed"); else the most recent session's. */
export function currentModule(sessions: SessionView[]): number {
  const next = nextSession(sessions);
  if (next) return next.moduleN;
  const past = sessions.filter((s) => s.date).sort((a, b) => b.date!.localeCompare(a.date!));
  const last = past[0]?.moduleN ?? 0;
  const pending = sessions.filter((s) => !s.date && s.moduleN > last).sort((a, b) => a.moduleN - b.moduleN || a.seq - b.seq)[0];
  return pending?.moduleN ?? (last || 1);
}

/** The first session of a module still waiting for its date, if any. */
export function undatedSession(sessions: SessionView[], moduleN: number): SessionView | null {
  return sessions.filter((s) => s.moduleN === moduleN && !s.date).sort((a, b) => a.seq - b.seq)[0] ?? null;
}

/** Has every session of a module happened? (And it is not the current one.) */
export function moduleDone(sessions: SessionView[], moduleN: number, current: number): boolean {
  if (moduleN === current) return false;
  const own = sessions.filter((s) => s.moduleN === moduleN && s.date);
  return own.length > 0 && own.every((s) => s.date! < londonToday());
}

// ── Settings ───────────────────────────────────────────────────────────────

export interface Settings { announcement?: string; cohortWorkspaceId?: string }

export async function getSettings(): Promise<Settings> {
  const row = await db.youthMajlisSettings.findUnique({ where: { id: "main" } });
  const d = (row?.data ?? {}) as Settings;
  return {
    announcement: typeof d.announcement === "string" && d.announcement.trim() ? d.announcement : undefined,
    cohortWorkspaceId: typeof d.cohortWorkspaceId === "string" ? d.cohortWorkspaceId : undefined,
  };
}

export async function saveSettings(patch: Settings): Promise<void> {
  const cur = await getSettings();
  const data = { ...cur, ...patch };
  await db.youthMajlisSettings.upsert({ where: { id: "main" }, create: { id: "main", data }, update: { data } });
}

// ── Membership ─────────────────────────────────────────────────────────────

export type Role = "student" | "organiser" | "left";

/**
 * A signed-in visitor through the gate is in the cohort. Never demotes.
 * Null when the account behind the session no longer exists (a closed demo
 * whose cookie outlived it): such a visitor is treated as signed out. Null for
 * a demo guest too: the gate already turns one away, and nothing else may put
 * one on the cohort's list or in its shared workspace.
 */
export async function joinCohort(userId: string): Promise<{ role: Role; workspaceId: string | null } | null> {
  if (await isDemoUser(userId)) return null;
  const row = await db.youthMajlisProgress.upsert({
    where: { userId }, create: { userId }, update: {},
    select: { role: true, workspaceId: true },
  }).catch((e: { code?: string }) => {
    if (e?.code === "P2003") return null;   // no such user
    throw e;
  });
  if (!row) return null;
  // Belong to the shared cohort workspace too, once there is one.
  const { cohortWorkspaceId } = await getSettings();
  if (cohortWorkspaceId && row.role !== "left") {
    await db.workspaceMember.upsert({
      where: { workspaceId_userId: { workspaceId: cohortWorkspaceId, userId } },
      // Organisers run the shared workspace; everyone else is a member of it.
      create: { workspaceId: cohortWorkspaceId, userId, role: row.role === "organiser" ? "admin" : "member" },
      update: {},
    }).catch(() => { /* workspace gone: ignore */ });
  }
  return { role: row.role as Role, workspaceId: row.workspaceId };
}

/** A member of the cohort, for an organiser seeing the portal as them. Null if they aren't in it. */
export async function cohortMember(userId: string): Promise<{ userId: string; name: string; workspaceId: string | null } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(userId)) return null;
  const row = await db.youthMajlisProgress.findUnique({
    where: { userId }, select: { role: true, workspaceId: true, user: { select: { name: true } } },
  });
  return row && row.role !== "left" ? { userId, name: row.user.name, workspaceId: row.workspaceId } : null;
}

export async function isOrganiser(userId: string): Promise<boolean> {
  const row = await db.youthMajlisProgress.findUnique({ where: { userId }, select: { role: true } });
  return row?.role === "organiser";
}

// ── The ten tabs, and how much is in them ──────────────────────────────────

export type TabState = "empty" | "started" | "written";
export interface TabStat { n: number; title: string; pageId: string | null; words: number; notes: number; state: TabState }

/** The leading number of a tab title — "4. Reason for Revelation" → 4. */
export const tabNumber = (title: string) => {
  const m = /^\s*(\d{1,2})\s*[.)\-:]/.exec(title);
  return m ? Number(m[1]) : null;
};

/** Words a student wrote in a tab's document. A heading that asks a question
 *  is the prompt, not the answer, so it is not counted. */
export function wordsIn(doc: unknown): number {
  let n = 0;
  const walk = (node: unknown) => {
    if (!node || typeof node !== "object") return;
    const nd = node as { type?: string; text?: string; content?: unknown[] };
    if (nd.type === "heading") {
      const t = (nd.content ?? []).map((c) => (c as { text?: string }).text ?? "").join("").trim();
      if (t.endsWith("?")) return;
    }
    if (typeof nd.text === "string") n += nd.text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
    (nd.content ?? []).forEach(walk);
  };
  walk(doc);
  return n;
}

const stateOf = (words: number, notes: number): TabState =>
  words >= 40 || notes > 0 ? "written" : words > 0 ? "started" : "empty";

/** The ten points for a sūrah in a workspace. Missing tabs come back empty. */
export async function tabStats(workspaceId: string | null, surah: number): Promise<TabStat[]> {
  const blank = QUESTIONS.map((q) => ({ n: q.n, title: TAB_TITLES[q.n - 1], pageId: null, words: 0, notes: 0, state: "empty" as TabState }));
  if (!workspaceId) return blank;
  const pages = await db.page.findMany({
    where: { workspaceSurah: { workspaceId, surahNumber: surah } },
    select: { id: true, title: true, tiptapContent: true, _count: { select: { notes: true } } },
    orderBy: { orderIndex: "asc" },
  });
  return blank.map((b) => {
    const p = pages.find((x) => tabNumber(x.title) === b.n);
    if (!p) return b;
    const words = wordsIn(p.tiptapContent);
    return { ...b, title: p.title, pageId: p.id, words, notes: p._count.notes, state: stateOf(words, p._count.notes) };
  });
}

/** How many of the ten points have something real in them. */
export const writtenCount = (stats: TabStat[]) => stats.filter((s) => s.state === "written").length;

// ── The organiser's view of the cohort ─────────────────────────────────────

export interface MemberView {
  userId: string; name: string; email: string; role: Role; joinedAt: string;
  workspaceId: string | null; tabs: TabStat[];
}

/**
 * Everyone in the cohort, with how far each has prepared the given sūrah.
 * Counts only: the organiser never sees what anyone wrote.
 *
 * Read from the shared workspace, by whose name is on each line. It used to
 * count each student's own workspace, which nobody has written in since the
 * portal began opening sūrahs in the shared one, so everyone stood at nought.
 * Somebody's own workspace still counts where it holds more.
 */
export async function cohort(surah: number): Promise<MemberView[]> {
  const [rows, settings] = await Promise.all([
    db.youthMajlisProgress.findMany({
      include: { user: { select: { name: true, email: true } } },
      orderBy: { joinedAt: "asc" },
    }),
    getSettings(),
  ]);
  const shared = settings.cohortWorkspaceId ? await db.page.findMany({
    where: { workspaceSurah: { workspaceId: settings.cohortWorkspaceId, surahNumber: surah } },
    select: { title: true, tiptapContent: true, notes: { select: { authorId: true } } },
  }) : [];
  const points = shared.flatMap((p) => {
    const n = tabNumber(p.title);
    return n ? [{ n, words: wordsBy(p.tiptapContent), notes: p.notes }] : [];
  });
  const together = (own: TabStat[], userId: string): TabStat[] => own.map((t) => {
    const p = points.find((x) => x.n === t.n);
    const words = Math.max(t.words, p?.words.get(userId) ?? 0);
    const notes = Math.max(t.notes, p?.notes.filter((x) => x.authorId === userId).length ?? 0);
    return { ...t, words, notes, state: stateOf(words, notes) };
  });
  return Promise.all(rows.map(async (r) => ({
    userId: r.userId, name: r.user.name, email: r.user.email, role: r.role as Role,
    joinedAt: r.joinedAt.toISOString(), workspaceId: r.workspaceId,
    tabs: together(await tabStats(r.workspaceId, surah), r.userId),
  })));
}
