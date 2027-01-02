/**
 * /library/<book>?s=<sūrah> — reading one book, with its recording when it has one.
 */

export const dynamic = "force-dynamic";

import { notFound } from "next/navigation";
import { getSession } from "@/lib/session";
import { fetchChapters } from "@/lib/quran-api";
import { bookById } from "@/lib/library/books";
import BookPage from "./BookPage";

export default async function BookRoute({
  params, searchParams,
}: {
  params: Promise<{ book: string }>;
  searchParams: Promise<{ s?: string; a?: string }>;
}) {
  await getSession();
  const [{ book: id }, { s, a }] = await Promise.all([params, searchParams]);
  const book = bookById(id);
  if (!book) notFound();
  const chapters = await fetchChapters().catch(() => []);
  const surah = s && /^\d{1,3}$/.test(s) && +s >= 1 && +s <= 114 ? +s : null;
  return (
    <BookPage
      bookId={book.id}
      chapters={chapters.map((c) => ({ id: c.id, name: c.name_simple, arabic: c.name_arabic, meaning: c.translated_name?.name ?? "", ayat: c.verses_count }))}
      initialSurah={surah}
      initialAyah={a && /^\d{1,3}$/.test(a) ? +a : null}
    />
  );
}
