/**
 * GET  /api/workspaces/[workspaceId]/literacy/books/[book]/read?at=<id>  → one hadith in reading mode (resumes without ?at)
 * POST /api/workspaces/[workspaceId]/literacy/books/[book]/read          Body: { ref } → { weekRead }  recorded once per hadith
 */

import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as Books from "@/lib/services/literacy-books.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string; book: string }> };

export async function GET(req: Request, { params }: Ctx) {
  try {
    const { workspaceId, book } = await params;
    const { userId } = await getSession();
    const at = Number(new URL(req.url).searchParams.get("at"));
    return NextResponse.json(await Books.reader(workspaceId, userId, book, Number.isInteger(at) && at > 0 ? at : null));
  } catch (err) { return apiError(err); }
}

export async function POST(req: Request, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    return NextResponse.json(await Books.markRead(workspaceId, userId, await req.json().catch(() => null)));
  } catch (err) { return apiError(err); }
}
