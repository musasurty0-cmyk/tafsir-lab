/**
 * Course content reads (decision D2). Rows are immutable per version, so each
 * is cached in memory for the life of the server process, keyed by version.
 * The version itself is re-read at most once a minute, so a newly loaded course
 * reaches every server within a minute, and a request never pulls rows it does
 * not need (Supabase egress is limited; see memory "Supabase egress quota").
 */
import { db } from "@/lib/db";
import type { BuiltBookChapter, BuiltLesson, BuiltLexeme, BuiltRule, Catalog } from "@/lib/arabic-course/types";

export class ContentError extends Error {
  constructor(readonly code: "NOT_FOUND" | "UNAVAILABLE", message: string) { super(message); }
}

let meta: { version: number; at: number } | null = null;
const cache = new Map<string, unknown>(); // `${version}:${kind}:${id}`

export async function courseVersion(): Promise<number> {
  if (meta && Date.now() - meta.at < 60_000) return meta.version;
  const row = await db.arContent.findUnique({ where: { kind_id: { kind: "meta", id: "course" } }, select: { version: true } });
  if (!row) throw new ContentError("UNAVAILABLE", "The Arabic course has not been loaded yet");
  if (meta && meta.version !== row.version) cache.clear();
  meta = { version: row.version, at: Date.now() };
  return row.version;
}

async function read<T>(kind: string, id: string): Promise<T> {
  const v = await courseVersion();
  const key = `${v}:${kind}:${id}`;
  if (cache.has(key)) return cache.get(key) as T;
  const row = await db.arContent.findUnique({ where: { kind_id: { kind, id } }, select: { data: true } });
  if (!row) throw new ContentError("NOT_FOUND", `${kind} ${id} not found`);
  cache.set(key, row.data);
  return row.data as T;
}

export const catalog = () => read<Catalog>("catalog", "course");
export const lesson = (id: string) => read<BuiltLesson>("lesson", id);
export const rule = (id: string) => read<BuiltRule>("rule", id);
export const bookChapter = (bookId: string, chapterId: string) => read<BuiltBookChapter>("bookch", `${bookId}/${chapterId}`);

let lexIndex: { v: number; byId: Map<string, BuiltLexeme> } | null = null;
export async function lexicon(): Promise<Map<string, BuiltLexeme>> {
  const v = await courseVersion();
  if (lexIndex?.v === v) return lexIndex.byId;
  const all = await read<BuiltLexeme[]>("lexicon", "course");
  lexIndex = { v, byId: new Map(all.map((l) => [l.id, l])) };
  return lexIndex.byId;
}

/** Valid ids only: a client can name any string, so every id is checked here. */
export async function lessonExists(id: string) {
  const c = await catalog();
  return c.lessons.some((l) => l.id === id);
}
