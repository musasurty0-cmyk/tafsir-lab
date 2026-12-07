/**
 * GET  /api/workspaces/[workspaceId]/literacy/resources → { resources }
 * POST /api/workspaces/[workspaceId]/literacy/resources
 *   Body: { kind, title, url?, subject, unitLabel?, units? } → { resource }
 */

import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as Lit from "@/lib/services/literacy.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    return NextResponse.json({ resources: await Lit.listResources(workspaceId, userId) });
  } catch (err) { return apiError(err); }
}

export async function POST(req: Request, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    const body = await req.json().catch(() => null);
    return NextResponse.json({ resource: await Lit.createResource(workspaceId, userId, body) }, { status: 201 });
  } catch (err) { return apiError(err); }
}
