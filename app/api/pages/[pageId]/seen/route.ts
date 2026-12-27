/** POST /api/pages/[pageId]/seen: the reader has this page on screen (unread dots). */
import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { db } from "@/lib/db";
import { apiError } from "@/lib/api-errors";
import { WorkspaceError, getWorkspaceWithRole } from "@/lib/services/workspaces.service";
import { markSeen } from "@/lib/services/unread.service";

export async function POST(_req: Request, { params }: { params: Promise<{ pageId: string }> }) {
  try {
    const { userId } = await getSession();
    const { pageId } = await params;
    const page = await db.page.findUnique({
      where: { id: pageId },
      select: { workspaceSurah: { select: { workspaceId: true } } },
    });
    if (!page) return NextResponse.json({ error: "Page not found" }, { status: 404 });
    await getWorkspaceWithRole(page.workspaceSurah.workspaceId, userId);
    await markSeen(pageId, userId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof WorkspaceError) {
      return NextResponse.json({ error: err.message }, { status: err.code === "NOT_FOUND" ? 404 : 403 });
    }
    return apiError(err);
  }
}
