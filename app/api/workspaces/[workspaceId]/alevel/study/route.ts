/**
 * POST …/alevel/study  Body: { objectives: string[], sessionId?, confidence?, idem } → { ok }
 *   "I've studied these": recorded as exposure, which is never mastery.
 */
import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as AL from "@/lib/services/alevel.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string }> };

export async function POST(req: Request, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    return NextResponse.json(await AL.recordStudy(workspaceId, userId, await req.json().catch(() => null)));
  } catch (err) { return apiError(err); }
}
