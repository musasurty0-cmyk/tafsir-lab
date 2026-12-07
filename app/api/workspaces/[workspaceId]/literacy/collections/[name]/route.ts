/**
 * GET /api/workspaces/[workspaceId]/literacy/collections/[name]   name: nawawi | adhkar
 *   → { rows }  every text in the collection, with the reader's aim, placement and demonstrated level.
 */

import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as Review from "@/lib/services/literacy-review.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string; name: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  try {
    const { workspaceId, name } = await params;
    if (name !== "nawawi" && name !== "adhkar") return NextResponse.json({ error: "No such collection." }, { status: 404 });
    const { userId } = await getSession();
    return NextResponse.json({ rows: await Review.collection(workspaceId, userId, name) });
  } catch (err) { return apiError(err); }
}
