/**
 * Qaf (qaf.ai): passages from over 8,000 classical books, for Lab AI.
 *
 * Server only. The key is QAF_API_KEY and never reaches a browser. Qaf finds
 * passages, it does not write answers: those still come from lib/tafsir/llm.
 *
 * The account has 60 requests a minute and 2,500 searches a WEEK, shared by
 * everybody who uses Lab AI. So results are kept for a month (passages rarely
 * change), and once the week is used up nothing is sent until Qaf says so.
 * Every failure here is ordinary: the caller falls back to our own library.
 */
import { unstable_cache } from "next/cache";

const BASE = "https://api.qaf.ai/v1";
const TIMEOUT_MS = 9_000;
const KEEP_S = 30 * 86_400;
/** Closest passages asked for. More costs nothing, the model sees a few. */
const LIMIT = 12;
/** Below this, a looked-up name is somebody else with a similar name. */
const SAME_NAME = 0.6;

export interface QafPassage {
  id:          string;
  /** Book, author, volume and page, ready to show. */
  sourceName:  string;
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

/** "Fayd al-Qadir, Abd al-Rauf al-Munawi, vol. 4, p. 233" */
export function citationLine(p: Pick<RawPassage, "book" | "author" | "pages">): string {
  const at = p.pages?.[0];
  return [
    p.book.title,
    p.author.name,
    at?.vol ? `vol. ${at.vol}` : "",
    at?.page != null ? `p. ${at.page}` : "",
  ].filter(Boolean).join(", ");
}

/** Only a link to the site it should be on is ever made clickable. */
function safeUrl(raw: unknown): string {
  try {
    const u = new URL(String(raw));
    return u.protocol === "https:" ? u.toString() : "";
  } catch { return ""; }
}

export function toPassage(p: RawPassage): QafPassage {
  return {
    id: p.id, bookId: p.book.id, sourceName: citationLine(p), text: p.text,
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
  async (query: string, authorId: number | null, bookId: string | null): Promise<QafPassage[]> => {
    const filters = {
      ...(authorId ? { authorIds: [authorId] } : {}),
      ...(bookId ? { bookIds: [bookId] } : {}),
    };
    const data = await call("/search", {
      method: "POST",
      body: JSON.stringify({
        query, limit: LIMIT,
        ...(Object.keys(filters).length ? { filters } : {}),
      }),
    }) as { results?: RawPassage[] };
    return (data.results ?? []).map(toPassage);
  },
  ["qaf-search-1"], { revalidate: KEEP_S },
);

const lookupKept = unstable_cache(
  async (type: "author" | "book", name: string): Promise<{ id: string | number; label: string } | null> => {
    const data = await call(`/catalog/lookup?${new URLSearchParams({ type, query: name })}`) as
      { candidates?: { type: string; id: string | number; label: string; matchScore: number }[] };
    const best = data.candidates?.find((c) => c.type === type);
    return best && best.matchScore >= SAME_NAME ? { id: best.id, label: best.label } : null;
  },
  ["qaf-lookup-1"], { revalidate: KEEP_S },
);

export interface QafQuery { query: string; author?: string; book?: string }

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
export async function searchQaf({ query, author, book }: QafQuery): Promise<QafResult> {
  const text = query.replace(/\s+/g, " ").trim().slice(0, 600);
  if (!text) return { passages: [] };

  const [b, a] = await Promise.all([
    book   ? lookupKept("book", book.slice(0, 200)).catch(() => null)     : null,
    author ? lookupKept("author", author.slice(0, 200)).catch(() => null) : null,
  ]);
  /* The book alone is enough: a wrong guess at its author would empty it. */
  if (b || a) {
    const passages = await searchKept(text, b ? null : Number(a!.id), b ? String(b.id) : null)
      .catch((err: unknown) => {
        if (err instanceof QafError && err.problem === "down") return [];
        throw err;
      });
    if (passages.length) return { passages, within: (b ?? a)!.label };
  }
  return { passages: await searchKept(text, null, null) };
}

/** What to tell the reader when Qaf could not be used. */
export function qafNotice(err: unknown): string {
  const problem = err instanceof QafError ? err.problem : "down";
  switch (problem) {
    case "week": return "This week's searches of Qaf's library are used up, so this used Tafsir Lab's own library.";
    case "busy": return "Qaf's library is busy for a moment, so this used Tafsir Lab's own library.";
    default:     return "Qaf's library could not be reached, so this used Tafsir Lab's own library.";
  }
}

/* ── Choosing what the model reads ─────────────────────────────────────── */

/** No one book may crowd out the rest, unless that book was asked for. */
const PER_BOOK = 2;

/**
 * Split `room` places between Qaf and our own library.
 *
 * Our library is filed by āyah, so when a verse or sūrah is in question its
 * commentary is exact and gets half. Otherwise Qaf leads and ours gets one.
 * Whatever either side cannot fill goes to the other, except when a scholar or
 * book was named: places are then left empty rather than given to somebody
 * else, apart from a verse's own commentary.
 */
export function chooseMix<T>(
  qaf: QafPassage[], own: T[],
  { room, scoped, within }: { room: number; scoped: boolean; within: boolean },
): { qaf: QafPassage[]; own: T[] } {
  const count = new Map<string, number>();
  const spread = within ? qaf : qaf.filter((p) => {
    const n = (count.get(p.bookId) ?? 0) + 1;
    count.set(p.bookId, n);
    return n <= PER_BOOK;
  });
  const wantOwn = within ? (scoped ? Math.min(2, room) : 0)
    : Math.max(scoped ? Math.floor(room / 2) : Math.min(1, room), room - spread.length);
  const ownN = Math.min(own.length, wantOwn);
  return { qaf: spread.slice(0, room - ownN), own: own.slice(0, ownN) };
}
