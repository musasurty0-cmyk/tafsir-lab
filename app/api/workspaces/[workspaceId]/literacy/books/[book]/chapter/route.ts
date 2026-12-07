/** GET /api/workspaces/[workspaceId]/literacy/books/[book]/chapter?key=<part.chapter> → { rows }  one chapter as a collection. */

import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as Review from "@/lib/services/literacy-review.service";
import { isBookId } from "@/lib/literacy/books";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string; book: string }> };

export async function GET(req: Request, { params }: Ctx) {
  try {
    const { workspaceId, book } = await params;
    if (!isBookId(book)) return NextResponse.json({ error: "That book isn't here." }, { status: 404 });
    const { userId } = await getSession();
    return NextResponse.json({ rows: await Review.bookChapter(workspaceId, userId, book, new URL(req.url).searchParams.get("key") ?? "") });
  } catch (err) { return apiError(err); }
}
