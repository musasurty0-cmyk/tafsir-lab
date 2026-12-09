/**
 * GET /api/dunya/file?key=biology/test-08.pdf  → 302 to the file
 *
 * The PDFs are in a private R2 bucket behind the realtime worker, which hands
 * one out only with a token for that file. This route is where the password
 * is checked: behind the gate, for a key on the paper list, it signs a token
 * good for two minutes and sends you to the worker (lib/dunya/files.ts).
 */

import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { hasAccess, PLAN_ID } from "@/lib/dunya/gate";
import { asCatalog, fileFor } from "@/lib/dunya/catalog";
import { ALLOWANCE_USED, fileLink } from "@/lib/dunya/files";

export async function GET(req: NextRequest) {
  if (!(await hasAccess())) return NextResponse.redirect(new URL("/dunya", req.url));
  const key = req.nextUrl.searchParams.get("key") ?? "";
  const row = await db.dunyaPlan.findUnique({ where: { id: PLAN_ID }, select: { catalog: true } });
  const name = row ? fileFor(asCatalog(row.catalog), key) : null;
  if (!name) return NextResponse.json({ error: "No such file" }, { status: 404 });

  const url = await fileLink(key, name, req.nextUrl.searchParams.get("view") === "1");
  if (!url) return new NextResponse(ALLOWANCE_USED, { status: 429, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  return NextResponse.redirect(url, { headers: { "Cache-Control": "no-store" } });
}
