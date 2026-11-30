/** GET /api/library/chapters — the 114 sūrahs' names, for the Library's sūrah picker. Cached on the CDN. */

import { NextResponse } from "next/server";
import { fetchChapters } from "@/lib/quran-api";

export async function GET() {
  const chapters = await fetchChapters().catch(() => []);
  if (!chapters.length) return NextResponse.json({ error: "Unavailable" }, { status: 502 });
  return NextResponse.json(
    chapters.map((c) => ({ id: c.id, name: c.name_simple, arabic: c.name_arabic, meaning: c.translated_name?.name ?? "", ayat: c.verses_count })),
    { headers: { "Cache-Control": "public, max-age=86400, s-maxage=2592000" } },
  );
}
