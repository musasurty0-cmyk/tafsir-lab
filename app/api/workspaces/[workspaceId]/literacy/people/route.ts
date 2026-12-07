/**
 * GET    /api/workspaces/[workspaceId]/literacy/people       → { people }
 * POST   /api/workspaces/[workspaceId]/literacy/people       Body: { id?, name, role?, why?, resetFields? } → { id }
 * DELETE /api/workspaces/[workspaceId]/literacy/people?id=   → { ok }
 */

import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as Seerah from "@/lib/services/literacy-seerah.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    return NextResponse.json({ people: await Seerah.people(workspaceId, userId) });
  } catch (err) { return apiError(err); }
}

export async function POST(req: Request, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    return NextResponse.json(await Seerah.savePerson(workspaceId, userId, await req.json().catch(() => null)));
  } catch (err) { return apiError(err); }
}

export async function DELETE(req: Request, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    await Seerah.deletePerson(workspaceId, userId, new URL(req.url).searchParams.get("id") ?? "");
    return NextResponse.json({ ok: true });
  } catch (err) { return apiError(err); }
}
