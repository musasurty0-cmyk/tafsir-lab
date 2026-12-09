/** POST …/alevel/cards  Body: { front, back, deck?, objectiveId?, origin? } → { id, deck } : a card of your own. */
import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as Cards from "@/lib/services/alevel-cards.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string }> };

export async function POST(req: Request, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    return NextResponse.json(await Cards.createCard(workspaceId, userId, await req.json().catch(() => null)));
  } catch (err) { return apiError(err); }
}
