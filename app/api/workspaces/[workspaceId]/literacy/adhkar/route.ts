/**
 * GET  /api/workspaces/[workspaceId]/literacy/adhkar → { day, morning, evening }
 * POST /api/workspaces/[workspaceId]/literacy/adhkar  Body: { time: morning|evening, done } → the same
 *   Ticked once a day, in the plan's time zone. Personal: the same day across workspaces.
 */

import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as Review from "@/lib/services/literacy-review.service";
import { gate } from "@/lib/services/literacy.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    await gate(workspaceId, userId);
    return NextResponse.json(await Review.adhkarToday(workspaceId, userId));
  } catch (err) { return apiError(err); }
}

export async function POST(req: Request, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    return NextResponse.json(await Review.setAdhkar(workspaceId, userId, await req.json().catch(() => null)));
  } catch (err) { return apiError(err); }
}
