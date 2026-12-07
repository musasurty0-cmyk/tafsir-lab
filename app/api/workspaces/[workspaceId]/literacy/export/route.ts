/**
 * GET /api/workspaces/[workspaceId]/literacy/export?format=json|md
 *   Everything the reader has put into the workspace, as a download:
 *   JSON (schema version, stable ids, provenance) or Markdown notes.
 */

import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as Export from "@/lib/services/literacy-export.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string }> };

export async function GET(req: Request, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    const day = new Date().toISOString().slice(0, 10);
    if (new URL(req.url).searchParams.get("format") === "md") {
      return new Response(await Export.exportMarkdown(workspaceId, userId), {
        headers: { "Content-Type": "text/markdown; charset=utf-8", "Content-Disposition": `attachment; filename="islamic-literacy-${day}.md"`, "Cache-Control": "no-store" },
      });
    }
    return new NextResponse(JSON.stringify(await Export.exportJson(workspaceId, userId), null, 1), {
      headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="islamic-literacy-${day}.json"`, "Cache-Control": "no-store" },
    });
  } catch (err) { return apiError(err); }
}
