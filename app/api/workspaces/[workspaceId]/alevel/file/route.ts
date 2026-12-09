/**
 * GET …/alevel/file?key=maths/booklets/x.pdf[&view=1]  → 302 to the file
 *
 * The papers and booklets are the owner's private files (the /dunya page's
 * bucket). Being in an A-level workspace is not enough to read them: the
 * /dunya password cookie is needed as well, so anyone else's A-level
 * workspace sees the list but never the files.
 */
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as AL from "@/lib/services/alevel.service";
import { apiError } from "@/lib/api-errors";
import { hasAccess } from "@/lib/dunya/gate";
import { fileFor } from "@/lib/dunya/catalog";
import { ALLOWANCE_USED, fileLink } from "@/lib/dunya/files";

type Ctx = { params: Promise<{ workspaceId: string }> };

export async function GET(req: NextRequest, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    await AL.gate(workspaceId, userId);
    if (!(await hasAccess())) return NextResponse.json({ error: "locked" }, { status: 403 });
    const key = req.nextUrl.searchParams.get("key") ?? "";
    const name = fileFor(await AL.catalog(), key) ?? (await AL.questionImageName(key));
    if (!name) return NextResponse.json({ error: "No such file" }, { status: 404 });
    /* A dry run: can this be opened? Asked before opening a tab, and not counted. */
    if (req.nextUrl.searchParams.get("check") === "1") return new NextResponse(null, { status: 204 });
    const url = await fileLink(key, name, req.nextUrl.searchParams.get("view") === "1");
    if (!url) return new NextResponse(ALLOWANCE_USED, { status: 429, headers: { "Content-Type": "text/plain; charset=utf-8" } });
    return NextResponse.redirect(url, { headers: { "Cache-Control": "no-store" } });
  } catch (err) { return apiError(err); }
}
