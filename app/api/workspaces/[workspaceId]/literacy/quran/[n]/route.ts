/**
 * GET  /api/workspaces/[workspaceId]/literacy/quran/[n]  → the sūrah's overview, themes and level
 * POST /api/workspaces/[workspaceId]/literacy/quran/[n]  Body: any of objective, themes, structure,
 *      keyAyat, context, connections, reflections, sources, resetFields → the overview as saved
 */

import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as Quran from "@/lib/services/literacy-quran.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string; n: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  try {
    const { workspaceId, n } = await params;
    const { userId } = await getSession();
    return NextResponse.json(await Quran.overview(workspaceId, userId, Number(n)));
  } catch (err) { return apiError(err); }
}

export async function POST(req: Request, { params }: Ctx) {
  try {
    const { workspaceId, n } = await params;
    const { userId } = await getSession();
    return NextResponse.json(await Quran.saveSurah(workspaceId, userId, Number(n), await req.json().catch(() => null)));
  } catch (err) { return apiError(err); }
}
