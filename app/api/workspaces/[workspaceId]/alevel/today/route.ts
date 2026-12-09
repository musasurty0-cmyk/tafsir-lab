/**
 * GET /api/workspaces/[workspaceId]/alevel/today?minutes=&energy=&mode=&subject=
 *   → the plan for today (lib/services/alevel.service.ts). Query values
 *   override the saved preferences for this answer only.
 */
import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as AL from "@/lib/services/alevel.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string }> };

export async function GET(req: Request, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    const q = new URL(req.url).searchParams;
    const o: Record<string, unknown> = {};
    if (q.has("minutes")) o.minutes = q.get("minutes") === "open" ? null : Number(q.get("minutes"));
    for (const k of ["energy", "mode", "subject"]) if (q.has(k)) o[k] = q.get(k) || null;
    return NextResponse.json(await AL.today(workspaceId, userId, Object.keys(o).length ? o : null));
  } catch (err) { return apiError(err); }
}
