/**
 * POST /api/pages/[pageId]/opened: the reader has opened this page.
 * What "Continue studying" on /home resumes. Unlike /seen (unread dots), it is
 * sent once when the page opens, and never when it is left.
 */
import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { apiError } from "@/lib/api-errors";
import { markPageOpened } from "@/lib/services/last-opened";

export async function POST(_req: Request, { params }: { params: Promise<{ pageId: string }> }) {
  try {
    const { userId } = await getSession();
    const { pageId } = await params;
    await markPageOpened(pageId, userId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiError(err);
  }
}
