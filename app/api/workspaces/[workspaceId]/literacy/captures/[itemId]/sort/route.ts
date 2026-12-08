/**
 * POST /api/workspaces/[workspaceId]/literacy/captures/[itemId]/sort
 *   Body: { to: hadith|ayah|person|event|theme|situation, ref?, review?, period?, name? } → { became }
 *   Turns a captured line into what it is; the capture is kept, marked done.
 */

import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as Inbox from "@/lib/services/literacy-inbox.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string; itemId: string }> };

export async function POST(req: Request, { params }: Ctx) {
  try {
    const { workspaceId, itemId } = await params;
    const { userId } = await getSession();
    return NextResponse.json(await Inbox.sortCapture(workspaceId, userId, itemId, await req.json().catch(() => null)));
  } catch (err) { return apiError(err); }
}
