/** GET /api/workspaces/[workspaceId]/literacy/hisn/[ch] → { rows }  one occasion as a collection, fetched from hisnmuslim.com. */

import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as Review from "@/lib/services/literacy-review.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string; ch: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  try {
    const { workspaceId, ch } = await params;
    const { userId } = await getSession();
    return NextResponse.json({ rows: await Review.hisnCollection(workspaceId, userId, Number(ch)) });
  } catch (err) { return apiError(err); }
}
