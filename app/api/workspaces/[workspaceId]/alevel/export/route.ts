/** GET …/alevel/export → a JSON file of everything of yours in this workspace (school, evidence, attempts, sessions, cards, reviews). */
import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as AL from "@/lib/services/alevel.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    const data = await AL.exportAll(workspaceId, userId);
    return new NextResponse(JSON.stringify(data, null, 1), {
      headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="a-levels-${new Date().toISOString().slice(0, 10)}.json"`, "Cache-Control": "no-store" },
    });
  } catch (err) { return apiError(err); }
}
