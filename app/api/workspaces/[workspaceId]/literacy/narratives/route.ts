/**
 * GET    /api/workspaces/[workspaceId]/literacy/narratives       → { narratives }
 * POST   /api/workspaces/[workspaceId]/literacy/narratives       Body: { id?, …fields, resetFields? } → { id }
 * DELETE /api/workspaces/[workspaceId]/literacy/narratives?id=   → { ok }
 */

import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as Quran from "@/lib/services/literacy-quran.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    return NextResponse.json({ narratives: await Quran.narratives(workspaceId, userId) });
  } catch (err) { return apiError(err); }
}

export async function POST(req: Request, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    return NextResponse.json(await Quran.saveNarrative(workspaceId, userId, await req.json().catch(() => null)));
  } catch (err) { return apiError(err); }
}

export async function DELETE(req: Request, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    await Quran.deleteNarrative(workspaceId, userId, new URL(req.url).searchParams.get("id") ?? "");
    return NextResponse.json({ ok: true });
  } catch (err) { return apiError(err); }
}
