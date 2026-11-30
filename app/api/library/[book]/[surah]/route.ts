/**
 * GET /api/library/<book>/<surah> — one sūrah of a Library book, grouped
 * (lib/library/text.ts). Public, unchanging text: cached on the CDN for a
 * month, so a sūrah is fetched from the source once per region, and the
 * database is never touched.
 */

import { NextResponse, type NextRequest } from "next/server";
import { bookById } from "@/lib/library/books";
import { librarySurah } from "@/lib/library/text";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ book: string; surah: string }> }) {
  const { book: bookId, surah: s } = await params;
  const book = bookById(bookId);
  const surah = /^\d{1,3}$/.test(s) ? Number(s) : 0;
  if (!book || surah < 1 || surah > 114) return NextResponse.json({ error: "Not found" }, { status: 404 });
  try {
    const data = await librarySurah(book.edition, surah);
    return NextResponse.json(data, {
      headers: { "Cache-Control": "public, max-age=86400, s-maxage=2592000, stale-while-revalidate=604800" },
    });
  } catch (e) {
    console.error("[library]", bookId, surah, e);
    return NextResponse.json({ error: "This sūrah could not be loaded. Try again." }, { status: 502 });
  }
}
