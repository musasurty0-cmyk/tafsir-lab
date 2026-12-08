/** GET /api/workspaces/[workspaceId]/literacy/find-hadith?q=<Arabic words> → { matches }  across Nawawī's Forty and the three books. */

import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as Inbox from "@/lib/services/literacy-inbox.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string }> };

export async function GET(req: Request, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    return NextResponse.json({ matches: await Inbox.findHadith(workspaceId, userId, (new URL(req.url).searchParams.get("q") ?? "").slice(0, 200)) });
  } catch (err) { return apiError(err); }
}
