/**
 * PUT /api/workspaces/[workspaceId]/alevel/prefs  Body: { minutes?, energy?, mode?, subject?, ahead? } → { prefs }
 */
import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as AL from "@/lib/services/alevel.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string }> };

export async function PUT(req: Request, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    return NextResponse.json(await AL.savePrefs(workspaceId, userId, await req.json().catch(() => null)));
  } catch (err) { return apiError(err); }
}
