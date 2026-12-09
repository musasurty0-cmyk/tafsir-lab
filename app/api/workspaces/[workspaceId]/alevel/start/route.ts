/**
 * POST …/alevel/start  Body: { unit, action: "learn" | "practise" | "test" } → { id }
 *   A session on a unit chosen from the curriculum, rather than the recommended one.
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
    return NextResponse.json(await AL.startOn(workspaceId, userId, await req.json().catch(() => null)));
  } catch (err) { return apiError(err); }
}
