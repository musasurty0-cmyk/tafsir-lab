/**
 * POST /api/workspaces/[workspaceId]/literacy/seerah/drill
 *   Body: { kind: order|blank|narrate, results: [{ ref, ok }], key, label? } → { right, total, credited }
 *   Each event's "what came after" card is credited, once per key.
 */

import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as Seerah from "@/lib/services/literacy-seerah.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string }> };

export async function POST(req: Request, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    return NextResponse.json(await Seerah.recordDrill(workspaceId, userId, await req.json().catch(() => null)));
  } catch (err) { return apiError(err); }
}
