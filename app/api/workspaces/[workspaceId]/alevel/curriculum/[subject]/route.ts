/** GET …/alevel/curriculum/[subject] → units with school status, objectives with mastery, resources. */
import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as AL from "@/lib/services/alevel.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string; subject: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  try {
    const { workspaceId, subject } = await params;
    const { userId } = await getSession();
    return NextResponse.json(await AL.curriculumView(workspaceId, userId, subject));
  } catch (err) { return apiError(err); }
}
