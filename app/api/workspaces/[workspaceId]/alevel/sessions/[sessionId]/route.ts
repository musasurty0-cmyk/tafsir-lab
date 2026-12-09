/**
 * GET    …/alevel/sessions/[sessionId]  → the session, its current task and log
 * PATCH  …/alevel/sessions/[sessionId]  Body: { key, status: "done" | "skipped" | "stop", minutes? } → { next }
 *   Finishes the current task; the next one is worked out fresh for the time left.
 * DELETE …/alevel/sessions/[sessionId]  → ends it
 */
import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as AL from "@/lib/services/alevel.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string; sessionId: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  try {
    const { workspaceId, sessionId } = await params;
    const { userId } = await getSession();
    return NextResponse.json(await AL.sessionView(workspaceId, userId, sessionId));
  } catch (err) { return apiError(err); }
}

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const { workspaceId, sessionId } = await params;
    const { userId } = await getSession();
    return NextResponse.json(await AL.advance(workspaceId, userId, sessionId, await req.json().catch(() => null)));
  } catch (err) { return apiError(err); }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const { workspaceId, sessionId } = await params;
    const { userId } = await getSession();
    return NextResponse.json(await AL.endSession(workspaceId, userId, sessionId));
  } catch (err) { return apiError(err); }
}
