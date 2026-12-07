/**
 * POST /api/workspaces/[workspaceId]/literacy/resources/[resourceId]/unit
 *   Body: { delta: 1 | -1, key }  The next unit done, or the last taken back.
 *   `key` is made by the page per press, so a retry counts once. → { resource }
 */

import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as Lit from "@/lib/services/literacy.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string; resourceId: string }> };

export async function POST(req: Request, { params }: Ctx) {
  try {
    const { workspaceId, resourceId } = await params;
    const { userId } = await getSession();
    const body = await req.json().catch(() => ({})) as { delta?: unknown; key?: unknown };
    return NextResponse.json({ resource: await Lit.markUnit(workspaceId, userId, resourceId, body.delta, body.key) });
  } catch (err) { return apiError(err); }
}
