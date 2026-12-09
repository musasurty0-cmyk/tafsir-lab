/**
 * POST /api/workspaces/[workspaceId]/alevel/sessions
 *   Body: { minutes?, energy?, mode?, subject?, task? } → { id }
 *   Starts a session on the recommended task, or on `task` (a key from Today's plan).
 */
import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as AL from "@/lib/services/alevel.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string }> };

export async function POST(req: Request, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    return NextResponse.json(await AL.startSession(workspaceId, userId, await req.json().catch(() => null)));
  } catch (err) { return apiError(err); }
}
