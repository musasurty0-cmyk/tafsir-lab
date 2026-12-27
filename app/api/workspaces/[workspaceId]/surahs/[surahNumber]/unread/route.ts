/**
 * GET /api/workspaces/[workspaceId]/surahs/[surahNumber]/unread
 * The ids of the pages someone else has written on since you last saw them.
 * Polled by the sidebar; the answer is a few ids at most, so it needs no version.
 */
import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { apiError } from "@/lib/api-errors";
import { unreadPages } from "@/lib/services/unread.service";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ workspaceId: string; surahNumber: string }> },
) {
  try {
    const { userId } = await getSession();
    const { workspaceId, surahNumber } = await params;
    const surah = parseInt(surahNumber, 10);
    if (!(surah >= 1 && surah <= 114)) return NextResponse.json({ error: "No such sūrah" }, { status: 400 });
    return NextResponse.json({ pages: await unreadPages(workspaceId, surah, userId) });
  } catch (err) {
    return apiError(err);
  }
}
