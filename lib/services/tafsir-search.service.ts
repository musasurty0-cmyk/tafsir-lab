/**
 * What Lab AI reads from our own database: the tafsīr of one verse, and the
 * reader's own notes.
 *
 * Searching by meaning and by words used to live here too, over a table of
 * vectors and a trigram index that took 153 MB of a 500 MB database. Qaf does
 * that job now, over far more books (lib/qaf). A named verse is different: its
 * commentary is filed under it, so nothing has to be searched for.
 */
import { db } from "@/lib/db";

export interface VerseTafsir {
  id: string; sourceSlug: string; sourceName: string; language: string;
  verseKey: string; content: string;
}

/** Longest first, a rough guide to which commentary says most about it. */
export async function verseTafsir(verseKey: string, limit = 6): Promise<VerseTafsir[]> {
  return db.$queryRaw<VerseTafsir[]>`
    SELECT e.id::text AS id, s.slug AS "sourceSlug", s.name AS "sourceName",
           s.language AS "language", e."verseKey",
           substr(e.content, 1, 1400) AS content
    FROM "TafsirSource" s
    JOIN "TafsirEntry" e ON e."sourceId" = s.id AND e."verseKey" = ${verseKey}
    WHERE length(e.content) >= 120
    ORDER BY length(e.content) DESC
    LIMIT ${limit}::int`;
}

// ── The reader's own notes ─────────────────────────────────────────────────

/**
 * Search the notes this user has written.
 *
 * Kept separate from tafsir retrieval rather than merged into it, because the
 * two are not the same kind of evidence. A passage from al-Qurtubi is a claim
 * about the text; a note is the reader's own thinking, which may be a question,
 * a half-formed idea, or simply wrong. Labelling a note as "Your note" and
 * never as a source means the assistant can quote it back without it acquiring
 * the authority of a commentary.
 *
 * Lexical only. Note bodies are TipTap JSON, so there is no embedding column
 * to search, and trigram over the extracted text is both adequate and cheap at
 * the scale one person writes.
 */
export interface NoteHit {
  noteId:   string;
  title:    string;      // where it was written, for the citation
  verseKey: string | null;
  content:  string;
  workspace: string;
}

/** TipTap JSON to plain text, for matching and for quoting back. */
function noteText(node: unknown): string {
  if (!node || typeof node !== "object") return "";
  const n = node as { type?: string; text?: string; content?: unknown[] };
  if (n.type === "text") return n.text ?? "";
  const inner = (n.content ?? []).map(noteText).join("");
  return n.type === "paragraph" || n.type === "heading" ? inner + "\n" : inner;
}

/**
 * The page the reader is looking at, as a note.
 *
 * `searchNotes` reads StructuredNote rows — annotations tied to a verse. It has
 * never read the page's own document, which is where most people actually
 * write. So "summarise my notes on this page", asked on a page full of the
 * reader's writing, retrieved nothing and the assistant answered that it had no
 * access to their notes. It had no access to the one thing they were looking at.
 *
 * Fetched whole rather than keyword-matched: the request is about this page,
 * and a page is small. Access is checked in the query — a page id is not a
 * capability, and the reader must be a member of the workspace holding it.
 */
export async function pageDocument(
  userId: string, pageId: string, maxChars = 4000,
): Promise<NoteHit | null> {
  const page = await db.page.findFirst({
    where: {
      id: pageId,
      workspaceSurah: { workspace: { members: { some: { userId } } } },
    },
    select: {
      id: true, title: true, tiptapContent: true,
      workspaceSurah: {
        select: { surahNumber: true, workspace: { select: { name: true } } },
      },
    },
  });
  if (!page) return null;

  const text = noteText(page.tiptapContent).replace(/\n{2,}/g, "\n").trim();
  /* A page with a heading and nothing under it is not notes yet, and offering
     it as a source invites the model to pad. */
  if (text.length < 40) return null;

  return {
    noteId:   page.id,
    title:    page.title,
    verseKey: null,
    content:  text.slice(0, maxChars),
    workspace: page.workspaceSurah?.workspace?.name ?? "",
  };
}

export async function searchNotes(
  userId: string, query: string,
  opts: { surah?: number; verseKey?: string; pageId?: string; limit?: number } = {},
): Promise<NoteHit[]> {
  const q = query.trim();
  if (q.length < 3) return [];

  /* Pulled and filtered in JS rather than in SQL. The searchable text lives
     inside a JSON column, so Postgres cannot trigram-match it without a
     generated column; one person's notes are in the hundreds, not millions, so
     reading them is cheaper than the migration would be. */
  const rows = await db.structuredNote.findMany({
    where: {
      authorId: userId,
      ...(opts.pageId  ? { pageId: opts.pageId } : {}),
      ...(opts.verseKey
        ? { surahNumber: Number(opts.verseKey.split(":")[0]),
            ayahNumber:  Number(opts.verseKey.split(":")[1]) }
        : opts.surah ? { surahNumber: opts.surah } : {}),
    },
    orderBy: { updatedAt: "desc" },
    take: 400,
    select: {
      id: true, content: true, surahNumber: true, ayahNumber: true,
      page: { select: { title: true, workspaceSurah: { select: { workspace: { select: { name: true } } } } } },
    },
  });

  const terms = q.toLowerCase().split(/\s+/).filter((t) => t.length > 2);
  const scored: (NoteHit & { score: number })[] = [];

  for (const r of rows) {
    const text = noteText(r.content).replace(/\n{2,}/g, "\n").trim();
    if (text.length < 10) continue;
    const hay = text.toLowerCase();
    const score = terms.reduce((a, t) => a + (hay.includes(t) ? 1 : 0), 0);
    if (score === 0) continue;
    scored.push({
      noteId: r.id,
      title: r.page?.title ?? "Note",
      verseKey: r.surahNumber != null && r.ayahNumber != null
        ? `${r.surahNumber}:${r.ayahNumber}` : null,
      content: text.slice(0, 1200),
      workspace: r.page?.workspaceSurah?.workspace?.name ?? "",
      score,
    });
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, opts.limit ?? 4)
    .map(({ score: _score, ...n }) => n);
}
