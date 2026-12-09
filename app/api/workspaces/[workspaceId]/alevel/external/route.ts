/** POST …/alevel/external  Body: { subject, title, series?, date?, marks, maxMarks, minutes?, seen?, assisted?, units?, note?, idem } → { id } : a paper done outside the app. */
import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as AL from "@/lib/services/alevel.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string }> };

export async function POST(req: Request, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    return NextResponse.json(await AL.logExternal(workspaceId, userId, await req.json().catch(() => null)));
  } catch (err) { return apiError(err); }
}
