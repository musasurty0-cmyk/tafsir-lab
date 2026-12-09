/**
 * POST …/alevel/anki/unpack  Body: zstd bytes → the unpacked bytes
 *
 * Newer Anki exports pack their collection and images with zstd, which the
 * browser can't unpack yet. Node can (zlib), so the browser sends each packed
 * piece here and gets it back unpacked; nothing is kept.
 */
import { NextResponse } from "next/server";
import * as zlib from "node:zlib";

/* In Node since 22.15; the installed type definitions predate it. */
const zstd = (zlib as unknown as { zstdDecompressSync?: (b: Uint8Array, o?: { maxOutputLength?: number }) => Buffer }).zstdDecompressSync;
import { getSession } from "@/lib/session";
import * as AL from "@/lib/services/alevel.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string }> };
const LIMIT = 4_000_000;

export async function POST(req: Request, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    await AL.gate(workspaceId, userId);
    const body = new Uint8Array(await req.arrayBuffer());
    if (body.length > LIMIT) return NextResponse.json({ error: "That part of the deck is too large to unpack here." }, { status: 413 });
    if (!zstd) return NextResponse.json({ error: "This server can't unpack newer Anki files yet." }, { status: 501 });
    let out: Buffer;
    try { out = zstd(body, { maxOutputLength: LIMIT }); }
    catch { return NextResponse.json({ error: "That part of the deck couldn't be unpacked (or unpacks to more than 4 MB)." }, { status: 422 }); }
    return new NextResponse(new Uint8Array(out), { headers: { "Content-Type": "application/octet-stream", "Cache-Control": "no-store" } });
  } catch (err) { return apiError(err); }
}
