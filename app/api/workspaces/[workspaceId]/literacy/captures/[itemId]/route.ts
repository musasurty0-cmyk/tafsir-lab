/**
 * PATCH  /api/workspaces/[workspaceId]/literacy/captures/[itemId]  Body: { text?, kind?, processed? } → { ok: true }
 * DELETE /api/workspaces/[workspaceId]/literacy/captures/[itemId]  → { ok: true }
 */

import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as Lit from "@/lib/services/literacy.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string; itemId: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const { workspaceId, itemId } = await params;
    const { userId } = await getSession();
    const body = await req.json().catch(() => null);
    await Lit.updateCapture(workspaceId, userId, itemId, body);
    return NextResponse.json({ ok: true });
  } catch (err) { return apiError(err); }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const { workspaceId, itemId } = await params;
    const { userId } = await getSession();
    await Lit.deleteCapture(workspaceId, userId, itemId);
    return NextResponse.json({ ok: true });
  } catch (err) { return apiError(err); }
}
