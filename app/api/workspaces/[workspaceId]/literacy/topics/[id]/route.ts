/** GET /api/workspaces/[workspaceId]/literacy/topics/[id] → the topic and everything held on it, grouped by kind. */

import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as Topics from "@/lib/services/literacy-topics.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string; id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  try {
    const { workspaceId, id } = await params;
    const { userId } = await getSession();
    return NextResponse.json(await Topics.topicView(workspaceId, userId, id));
  } catch (err) { return apiError(err); }
}
