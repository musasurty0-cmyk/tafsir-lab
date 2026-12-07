/**
 * GET  /api/workspaces/[workspaceId]/literacy/meaning?ref=  → { tested }  has a card tested this meaning yet?
 * POST /api/workspaces/[workspaceId]/literacy/meaning
 *   Body: { ref, meaning, resetCards? }  the reader's own meaning; resetCards when the change alters the answer.
 */

import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as Review from "@/lib/services/literacy-review.service";
import { gate } from "@/lib/services/literacy.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string }> };

export async function GET(req: Request, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    await gate(workspaceId, userId);
    const ref = new URL(req.url).searchParams.get("ref") ?? "";
    return NextResponse.json({ tested: await Review.meaningTested(workspaceId, userId, ref) });
  } catch (err) { return apiError(err); }
}

export async function POST(req: Request, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    return NextResponse.json(await Review.saveMeaning(workspaceId, userId, await req.json().catch(() => null)));
  } catch (err) { return apiError(err); }
}
