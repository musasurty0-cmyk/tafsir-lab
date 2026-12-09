/** POST …/alevel/recall  Body: { scores: { [objectiveId]: 0..1 }, sessionId?, idem } → { ok } : blank-page recall, ticked against the specification. */
import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as AL from "@/lib/services/alevel.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string }> };

export async function POST(req: Request, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    return NextResponse.json(await AL.recordRecall(workspaceId, userId, await req.json().catch(() => null)));
  } catch (err) { return apiError(err); }
}
