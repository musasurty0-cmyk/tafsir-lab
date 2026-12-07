/**
 * PATCH  /api/workspaces/[workspaceId]/literacy/resources/[resourceId]  Body: any of the resource's fields → { resource }
 * DELETE /api/workspaces/[workspaceId]/literacy/resources/[resourceId]  → { ok: true }
 */

import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as Lit from "@/lib/services/literacy.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string; resourceId: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const { workspaceId, resourceId } = await params;
    const { userId } = await getSession();
    const body = await req.json().catch(() => null);
    return NextResponse.json({ resource: await Lit.updateResource(workspaceId, userId, resourceId, body) });
  } catch (err) { return apiError(err); }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const { workspaceId, resourceId } = await params;
    const { userId } = await getSession();
    await Lit.deleteResource(workspaceId, userId, resourceId);
    return NextResponse.json({ ok: true });
  } catch (err) { return apiError(err); }
}
