/** GET …/alevel/cards/queue?deck= → { cards } : what to review now, learning and due first, then today's new ones. */
import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as Cards from "@/lib/services/alevel-cards.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string }> };

export async function GET(req: Request, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    const deck = new URL(req.url).searchParams.get("deck");
    return NextResponse.json({ cards: await Cards.queue(workspaceId, userId, deck || null) });
  } catch (err) { return apiError(err); }
}
