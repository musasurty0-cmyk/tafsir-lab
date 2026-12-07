/** GET /api/workspaces/[workspaceId]/literacy/books/[book] → the book's parts and chapters, what has been read, where to resume. */

import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as Books from "@/lib/services/literacy-books.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string; book: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  try {
    const { workspaceId, book } = await params;
    const { userId } = await getSession();
    return NextResponse.json(await Books.bookIndex(workspaceId, userId, book));
  } catch (err) { return apiError(err); }
}
