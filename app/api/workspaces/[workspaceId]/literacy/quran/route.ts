/** GET /api/workspaces/[workspaceId]/literacy/quran → { rows, next, done }  the 114 in Mushaf order. */

import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as Quran from "@/lib/services/literacy-quran.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    return NextResponse.json(await Quran.surahList(workspaceId, userId));
  } catch (err) { return apiError(err); }
}
