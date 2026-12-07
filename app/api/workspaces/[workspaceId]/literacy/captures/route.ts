/**
 * GET  /api/workspaces/[workspaceId]/literacy/captures?all=1 → { captures }
 * POST /api/workspaces/[workspaceId]/literacy/captures
 *   Body: { ref, text, kind?, resourceId? }  `ref` is made by the page, so
 *   the same capture sent twice is kept once. → { capture }
 */

import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as Lit from "@/lib/services/literacy.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string }> };

export async function GET(req: Request, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    const all = new URL(req.url).searchParams.get("all") === "1";
    return NextResponse.json({ captures: await Lit.listCaptures(workspaceId, userId, { all }) });
  } catch (err) { return apiError(err); }
}

export async function POST(req: Request, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    const body = await req.json().catch(() => null);
    return NextResponse.json({ capture: await Lit.createCapture(workspaceId, userId, body) }, { status: 201 });
  } catch (err) { return apiError(err); }
}
