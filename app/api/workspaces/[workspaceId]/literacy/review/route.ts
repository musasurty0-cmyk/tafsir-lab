/**
 * GET  /api/workspaces/[workspaceId]/literacy/review?minutes=  → { cards, minutes, waiting }
 *   Today's cards, most important first, sized to the time.
 * POST /api/workspaces/[workspaceId]/literacy/review
 *   Body: { cardId, rating, hinted, key }  one answer; the key makes a retry count once.
 */

import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as Review from "@/lib/services/literacy-review.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string }> };

export async function GET(req: Request, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    const q = new URL(req.url).searchParams;
    const m = Number(q.get("minutes"));
    return NextResponse.json(await Review.reviewQueue(workspaceId, userId, {
      minutes: Number.isFinite(m) && m > 0 && m <= 240 ? m : undefined,
      topic: q.get("topic") ?? undefined,
    }));
  } catch (err) { return apiError(err); }
}

export async function POST(req: Request, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    return NextResponse.json(await Review.answer(workspaceId, userId, await req.json().catch(() => null)));
  } catch (err) { return apiError(err); }
}
