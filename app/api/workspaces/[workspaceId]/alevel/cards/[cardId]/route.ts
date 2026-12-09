/**
 * PATCH  …/alevel/cards/[cardId]  Body: { front?, back?, flag?, suspended? } → { ok }
 * DELETE …/alevel/cards/[cardId]  → { ok }   (the page confirms first)
 */
import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as Cards from "@/lib/services/alevel-cards.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string; cardId: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const { workspaceId, cardId } = await params;
    const { userId } = await getSession();
    return NextResponse.json(await Cards.updateCard(workspaceId, userId, cardId, await req.json().catch(() => null)));
  } catch (err) { return apiError(err); }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const { workspaceId, cardId } = await params;
    const { userId } = await getSession();
    return NextResponse.json(await Cards.deleteCard(workspaceId, userId, cardId));
  } catch (err) { return apiError(err); }
}
