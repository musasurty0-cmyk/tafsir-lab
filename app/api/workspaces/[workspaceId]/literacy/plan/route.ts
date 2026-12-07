/**
 * GET /api/workspaces/[workspaceId]/literacy/plan  → { plan }
 * PUT /api/workspaces/[workspaceId]/literacy/plan  Body: the plan (lib/literacy/plan.ts) → { plan }
 *   Owner or admin only. A malformed plan is refused with what to correct.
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
    return NextResponse.json({ plan: await Lit.getPlan(workspaceId, userId) });
  } catch (err) { return apiError(err); }
}

export async function PUT(req: Request, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    const body = await req.json().catch(() => null);
    return NextResponse.json({ plan: await Lit.savePlan(workspaceId, userId, body) });
  } catch (err) { return apiError(err); }
}
