/**
 * Qaf (qaf.ai): passages from over 8,000 classical books, for Lab AI.
 *
 * Server only. The key is QAF_API_KEY and never reaches a browser. Qaf finds
 * passages, it does not write answers: those still come from lib/tafsir/llm.
 *
 * The account has 60 requests a minute and 2,500 searches a WEEK, shared by
 * everybody who uses Lab AI. So results are kept for a month (passages rarely
 * change), and once the week is used up nothing is sent until Qaf says so.
 * Every failure here is ordinary: a verse still has our own tafsīr, and any
 * other question is answered as teaching, and says so.
 */
import { unstable_cache } from "next/cache";

const BASE = "https://api.qaf.ai/v1";
const TIMEOUT_MS = 9_000;
const KEEP_S = 30 * 86_400;
/** Closest passages asked for. More costs nothing, the model sees a few. */
const LIMIT = 12;
/** Below this, a looked-up name is somebody else with a similar name. */
const SAME_NAME = 0.8;
/**
 * Authors who died before this, unless the reader names someone. The library
 * also holds modern lecture transcripts and fatwa sites, and they rank first:
 * ten of twelve on travelling prayers. At 1400 it is al-Nawawi, Ibn Hajar and
 * Lisan al-Arab instead, and still as late as al-Saʿdi and Ibn ʿAshur.
 */
const CLASSICAL_BEFORE_AH = 1400;

/** The kinds of book a reader can choose. Slugs are Qaf's genres. */
export const SCOPES = {
  tafsir: ["quran-commentary", "quranic-sciences-and-principles-of-exegesis", "quran-recitation-and-readings"],
  hadith: ["hadith-collections", "hadith-commentary", "hadith-sciences"],
  fiqh:   ["hanafi-fiqh", "maliki-fiqh", "shafii-fiqh", "hanbali-fiqh", "general-fiqh", "fiqh-issues", "fatwas", "principles-of-jurisprudence"],
  arabic: ["arabic-language", "rare-words-and-dictionaries", "grammar-and-morphology", "rhetoric"],
} as const;
export type Scope = keyof typeof SCOPES;
export const asScope = (v: unknown): Scope | undefined =>
  typeof v === "string" && Object.hasOwn(SCOPES, v) ? v as Scope : undefined;

export interface QafPassage {
  id:          string;
  /** Book, author, volume and page, ready to show. */
  sourceName:  string;
  book:        string;
  author:      string;
  /** "vol. 4, p. 233" */
  at:          string;
  /** Opens the passage on Qaf. */
  url:         string;
  /** Opens the printed page. */
  printedUrl:  string;
  text:        string;
  bookId:      string;
}

export type QafProblem = "week" | "busy" | "key" | "down";

export class QafError extends Error {
  constructor(public problem: QafProblem, detail: string) {
    super(`qaf ${problem}: ${detail}`);
    this.name = "QafError";
  }
}

export function qafConfigured(): boolean {
  return !!process.env.QAF_API_KEY?.trim();
}

interface RawPassage {
  id: string; url: string; turathUrl: string; text: string;
  pages?: { vol: string | null; page: number | null }[];
  book:   { id: string; title: string };
  author: { name: string };
}

function pageOf(p: Pick<RawPassage, "pages">): string {
  const at = p.pages?.[0];
  return [at?.vol ? `vol. ${at.vol}` : "", at?.page != null ? `p. ${at.page}` : ""]
    .filter(Boolean).join(", ");
}

/** Only a link to the site it should be on is ever made clickable. */
function safeUrl(raw: unknown): string {
  try {
    const u = new URL(String(raw));
    return u.protocol === "https:" ? u.toString() : "";
  } catch { return ""; }
}

export function toPassage(p: RawPassage): QafPassage {
  const book = p.book.title, author = p.author.name, at = pageOf(p);
  return {
    id: p.id, bookId: p.book.id, book, author, at,
    sourceName: [book, author, at].filter(Boolean).join(", "),
    /* "# " marks a heading in the edition's transcription. */
    text: p.text.replace(/^#+[ \t]*/gm, "").trim(),
    url: safeUrl(p.url), printedUrl: safeUrl(p.turathUrl),
  };
}

/** When the weekly allowance is spent: not before this. Per instance. */
let resumeAt = 0;
function pauseFor(seconds: number) { resumeAt = Date.now() + Math.max(seconds, 60) * 1000; }

async function call(path: string, init: RequestInit = {}): Promise<unknown> {
  if (Date.now() < resumeAt) throw new QafError("week", "waiting for the week to reset");

  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`${BASE}${path}`, {
      ...init,
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        Authorization: `Bearer ${process.env.QAF_API_KEY!.trim()}`,
        ...(init.body ? { "Content-Type": "application/json" } : {}),
      },
    }).catch((err: unknown) => {
      throw new QafError("down", err instanceof Error ? err.name : "no answer");
    });
    if (res.ok) return res.json();

    const body = await res.json().catch(() => null) as
      { message?: string; data?: { reason?: string; retryAfter?: number } } | null;
    const reason = body?.data?.reason;
    const after  = Number(body?.data?.retryAfter ?? res.headers.get("retry-after")) || 0;
    /* The request ID is what Qaf needs to look into it. Never the question. */
    const detail = `${res.status} ${reason ?? ""} ${res.headers.get("x-request-id") ?? ""}`.trim();

    if (res.status === 429 && reason === "week") {
      pauseFor(after);
      throw new QafError("week", detail);
    }
    if (attempt === 0 && res.status === 429 && after > 0 && after <= 5) {
      await new Promise((r) => setTimeout(r, after * 1000));
      continue;
    }
    if (attempt === 0 && res.status >= 500) {
      await new Promise((r) => setTimeout(r, 800));
      continue;
    }
    if (res.status === 429) throw new QafError(reason === "invalid_keys" ? "key" : "busy", detail);
    if (res.status === 401 || res.status === 403) throw new QafError("key", detail);
    throw new QafError("down", detail);
  }
}

/* Errors are thrown, so a failure is never what gets kept. */
const searchKept = unstable_cache(
  async (query: string, authorId: number | null, bookId: string | null, scope: Scope | "reports" | null, limit = LIMIT, modern = false): Promise<QafPassage[]> => {
    const filters = {
      ...(scope ? { genres: scope === "reports" ? ["hadith-collections"] : SCOPES[scope] } : {}),
      ...(authorId ? { authorIds: [authorId] } : {}),
      ...(bookId ? { bookIds: [bookId] } : {}),
      ...(authorId || bookId || modern ? {} : { deathYearAH: { lt: CLASSICAL_BEFORE_AH } }),
    };
    const data = await call("/search", {
      method: "POST",
      body: JSON.stringify({ query, limit, filters }),
    }) as { results?: RawPassage[] };
    return (data.results ?? []).map(toPassage);
  },
  ["qaf-search-2"], { revalidate: KEEP_S },
);

const lookupKept = unstable_cache(
  async (type: "author" | "book", name: string): Promise<{ id: string | number; label: string; authorId?: number } | null> => {
    const data = await call(`/catalog/lookup?${new URLSearchParams({ type, query: name })}`) as
      { candidates?: { type: string; id: string | number; label: string; matchScore: number; authorId?: number }[] };
    const best = data.candidates?.find((c) => c.type === type);
    return best && best.matchScore >= SAME_NAME ? { id: best.id, label: best.label, authorId: best.authorId } : null;
  },
  ["qaf-lookup-2"], { revalidate: KEEP_S },
);

export interface QafQuery {
  query: string; author?: string; book?: string; scope?: Scope;
  /** A subject the classical books cannot have: later scholars are read too. */
  modern?: boolean;
}

export interface QafResult {
  passages: QafPassage[];
  /** The scholar or book the search was limited to, when one was named and found. */
  within?: string;
}

/**
 * Find passages. A named book or scholar narrows the search to their own words;
 * if that finds nothing the whole library is searched and `within` is left out,
 * so nobody is told a scholar was searched when they were not.
 */
export async function searchQaf({ query, author, book, scope, modern }: QafQuery): Promise<QafResult> {
  const text = query.replace(/\s+/g, " ").trim().slice(0, 600);
  if (!text) return { passages: [] };

  const [found, a] = await Promise.all([
    book   ? lookupKept("book", book.slice(0, 200)).catch(() => null)     : null,
    author ? lookupKept("author", author.slice(0, 200)).catch(() => null) : null,
  ]);
  /* A book by somebody other than the scholar named is a wrong match. The book
     alone is then enough: adding its author could only empty it. */
  const b = found && a && found.authorId !== a.id ? null : found;
  if (b || a) {
    const passages = await searchKept(text, b ? null : Number(a!.id), b ? String(b.id) : null, null)
      .catch((err: unknown) => {
        if (err instanceof QafError && err.problem === "down") return [];
        throw err;
      });
    if (passages.length) return { passages, within: (b ?? a)!.label };
  }
  if (modern) return { passages: await searchKept(text, null, null, scope ?? null, LIMIT, true) };
  return { passages: await searchKept(text, null, null, scope ?? null) };
}

/** Several searches at once, for words that must be found as they are. One
 *  failing costs its results, not the others'. "reports" is the hadith
 *  collections without their commentaries. */
export async function searchWords(queries: { query: string; scope?: Scope | "reports" }[]): Promise<QafPassage[]> {
  const done = await Promise.allSettled(queries.map((q) =>
    searchKept(q.query.slice(0, 600), null, null, q.scope ?? null, 20)));
  const found = done.flatMap((d) => d.status === "fulfilled" ? d.value : []);
  const failed = done.find((d) => d.status === "rejected");
  if (!found.length && failed) throw failed.reason;
  return found;
}

/** What to tell the reader when Qaf could not be used. */
export function qafNotice(err: unknown): string {
  const problem = err instanceof QafError ? err.problem : "down";
  switch (problem) {
    case "week": return "This week's book searches are used up, so this answer is not quoted from Qaf's library.";
    case "busy": return "The book search is busy for a moment, so this answer is not quoted from Qaf's library.";
    default:     return "The book search could not be reached, so this answer is not quoted from Qaf's library.";
  }
}

/* ── Choosing what the model reads ─────────────────────────────────────── */

/** No one book may crowd out the rest, unless that book was asked for. */
const PER_BOOK = 2;

/**
 * Split `room` places between Qaf and our own tafsīr of the verse in question.
 *
 * Ours is filed by āyah, so it is exact, and gets half. A scholar or book that
 * was named keeps nearly everything: places are left empty rather than given
 * to somebody else, apart from two for the verse itself.
 */
export function chooseMix<T>(
  qaf: QafPassage[], own: T[], { room, within }: { room: number; within: boolean },
): { qaf: QafPassage[]; own: T[] } {
  const count = new Map<string, number>();
  const spread = within ? qaf : qaf.filter((p) => {
    const n = (count.get(p.bookId) ?? 0) + 1;
    count.set(p.bookId, n);
    return n <= PER_BOOK;
  });
  const wantOwn = within ? Math.min(2, room) : Math.max(Math.floor(room / 2), room - spread.length);
  const ownN = Math.min(own.length, wantOwn);
  return { qaf: spread.slice(0, room - ownN), own: own.slice(0, ownN) };
}
