/**
 * POST …/alevel/cards/import  Body: { deck, created, cards: [...] } → { added, already, skipped }
 * One batch of an Anki deck, already read in the browser (lib/alevel/anki.ts).
 */
import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as Cards from "@/lib/services/alevel-cards.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string }> };

export async function POST(req: Request, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    return NextResponse.json(await Cards.importBatch(workspaceId, userId, await req.json().catch(() => null)));
  } catch (err) { return apiError(err); }
}
