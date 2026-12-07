/**
 * GET  /api/workspaces/[workspaceId]/literacy/topics?q=  → { topics }  themes and situations matching any of their names
 * POST /api/workspaces/[workspaceId]/literacy/topics     Body: { name, situation? } → { id, existed }
 */

import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import * as Topics from "@/lib/services/literacy-topics.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string }> };

export async function GET(req: Request, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    return NextResponse.json({ topics: await Topics.searchTopics(workspaceId, userId, (new URL(req.url).searchParams.get("q") ?? "").slice(0, 80)) });
  } catch (err) { return apiError(err); }
}

export async function POST(req: Request, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    return NextResponse.json(await Topics.createTopic(workspaceId, userId, await req.json().catch(() => null)));
  } catch (err) { return apiError(err); }
}
