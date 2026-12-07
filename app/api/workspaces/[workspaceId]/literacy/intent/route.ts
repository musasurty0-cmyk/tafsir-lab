/**
 * POST /api/workspaces/[workspaceId]/literacy/intent
 *   Body: { ref, intent: familiar|recall|memorised|understood|null, placement?, spread? } → { ok }
 *   How well the reader means to know a text, and optionally what they know of it now.
 */

import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as Review from "@/lib/services/literacy-review.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string }> };

export async function POST(req: Request, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    return NextResponse.json(await Review.setIntent(workspaceId, userId, await req.json().catch(() => null)));
  } catch (err) { return apiError(err); }
}
