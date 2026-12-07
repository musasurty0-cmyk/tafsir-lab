/** GET /api/workspaces/[workspaceId]/literacy/hisn → { occasions }  Ḥiṣn al-Muslim's 132, from hisnmuslim.com (never stored). */

import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as Review from "@/lib/services/literacy-review.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    return NextResponse.json({ occasions: await Review.hisnOccasions(workspaceId, userId) });
  } catch (err) { return apiError(err); }
}
