/**
 * GET /api/library/<book>/<surah>?p=<part> — one sūrah of a Library book (or one part of a long one), grouped
 * (lib/library/text.ts). Public, unchanging text: cached on the CDN for a
 * month, so a sūrah is fetched from the source once per region, and the
 * database is never touched.
 */

import { NextResponse, type NextRequest } from "next/server";
import { bookById } from "@/lib/library/books";
import { librarySurah } from "@/lib/library/text";

export async function GET(req: NextRequest, { params }: { params: Promise<{ book: string; surah: string }> }) {
  const { book: bookId, surah: s } = await params;
  const book = bookById(bookId);
  const surah = /^\d{1,3}$/.test(s) ? Number(s) : 0;
  if (!book || surah < 1 || surah > 114) return NextResponse.json({ error: "Not found" }, { status: 404 });
  try {
    const part = Number(req.nextUrl.searchParams.get("p") ?? 0);
    const data = await librarySurah(book, surah, Number.isInteger(part) && part >= 0 && part < 200 ? part : 0);
    return NextResponse.json(data, {
      // The CDN keeps it a month and drops it on a deploy; a browser cannot be told to, so it checks again within minutes.
      headers: { "Cache-Control": `public, max-age=${book.stored ? 300 : 86400}, s-maxage=2592000${book.stored ? "" : ", stale-while-revalidate=604800"}` },
    });
  } catch (e) {
    console.error("[library]", bookId, surah, e);
    return NextResponse.json({ error: "This sūrah could not be loaded. Try again." }, { status: 502 });
  }
}
