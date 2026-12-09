/** GET …/alevel/coverage → for each subject and topic: objectives, papers, questions, booklets, cards, lab models, videos. */
import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as AL from "@/lib/services/alevel.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    return NextResponse.json({ subjects: await AL.coverage(workspaceId, userId) });
  } catch (err) { return apiError(err); }
}
