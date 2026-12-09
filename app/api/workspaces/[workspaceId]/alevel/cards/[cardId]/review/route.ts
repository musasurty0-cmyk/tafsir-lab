/** POST …/alevel/cards/[cardId]/review  Body: { rating: 1-4, idem } → { ok, due } */
import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as Cards from "@/lib/services/alevel-cards.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string; cardId: string }> };

export async function POST(req: Request, { params }: Ctx) {
  try {
    const { workspaceId, cardId } = await params;
    const { userId } = await getSession();
    return NextResponse.json(await Cards.reviewCard(workspaceId, userId, cardId, await req.json().catch(() => null)));
  } catch (err) { return apiError(err); }
}
