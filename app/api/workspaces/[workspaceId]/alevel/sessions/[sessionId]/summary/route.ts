/** GET …/alevel/sessions/[sessionId]/summary → what the session's evidence shows, and nothing more. */
import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as AL from "@/lib/services/alevel.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string; sessionId: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  try {
    const { workspaceId, sessionId } = await params;
    const { userId } = await getSession();
    return NextResponse.json(await AL.sessionSummary(workspaceId, userId, sessionId));
  } catch (err) { return apiError(err); }
}
