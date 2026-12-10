/** GET …/alevel/decks → { decks, due } : every deck with its counts, and what is due today. */
import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as Cards from "@/lib/services/alevel-cards.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    return NextResponse.json(await Cards.overview(workspaceId, userId));
  } catch (err) { return apiError(err); }
}
