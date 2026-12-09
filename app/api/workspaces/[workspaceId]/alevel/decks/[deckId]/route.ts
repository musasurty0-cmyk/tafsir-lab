/** GET …/alevel/decks/[deckId]?q= → the deck's cards, for browsing and fixing. */
import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as Cards from "@/lib/services/alevel-cards.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string; deckId: string }> };

export async function GET(req: Request, { params }: Ctx) {
  try {
    const { workspaceId, deckId } = await params;
    const { userId } = await getSession();
    return NextResponse.json(await Cards.browse(workspaceId, userId, deckId, new URL(req.url).searchParams.get("q") ?? ""));
  } catch (err) { return apiError(err); }
}
