/**
 * PUT …/alevel/cards/open  Body: { unit, open: true | false | null }
 *   Switch a topic's new flashcards on or off by hand, or back to automatic
 *   (on once it's taught at school or started in the app).
 */
import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as Cards from "@/lib/services/alevel-cards.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string }> };

export async function PUT(req: Request, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    return NextResponse.json(await Cards.setUnitCards(workspaceId, userId, await req.json().catch(() => null)));
  } catch (err) { return apiError(err); }
}
