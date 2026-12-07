/**
 * GET    /api/workspaces/[workspaceId]/literacy/seerah        → { periods, events, people }
 * POST   /api/workspaces/[workspaceId]/literacy/seerah        Body: { ref | "new", …fields, people?, resetFields? } → { ref }
 * DELETE /api/workspaces/[workspaceId]/literacy/seerah?ref=   an event the reader added → { ok }
 */

import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as Seerah from "@/lib/services/literacy-seerah.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    return NextResponse.json(await Seerah.timeline(workspaceId, userId));
  } catch (err) { return apiError(err); }
}

export async function POST(req: Request, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    return NextResponse.json(await Seerah.saveEvent(workspaceId, userId, await req.json().catch(() => null)));
  } catch (err) { return apiError(err); }
}

export async function DELETE(req: Request, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    await Seerah.deleteOwnEvent(workspaceId, userId, new URL(req.url).searchParams.get("ref") ?? "");
    return NextResponse.json({ ok: true });
  } catch (err) { return apiError(err); }
}
