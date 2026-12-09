/**
 * POST …/alevel/attempts
 *   Body: { resource, marks?, maxMarks?, rating?, assisted?, unseen?, minutes?, focus?, sessionId?, idem } → { id, score }
 *   A paper marked out of its total, or a booklet section rated; evidence for each objective it tests.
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
    return NextResponse.json(await AL.recordAttempt(workspaceId, userId, await req.json().catch(() => null)));
  } catch (err) { return apiError(err); }
}
