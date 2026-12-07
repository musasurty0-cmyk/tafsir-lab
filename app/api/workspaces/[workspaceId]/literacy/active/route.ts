/**
 * POST /api/workspaces/[workspaceId]/literacy/active  Body: { subject }
 *   One minute of study, sent by the page while it is visible and in use.
 *   Keyed by the minute on the server, so open tabs count it once. → 204
 */

import { getSession } from "@/lib/session";
import * as Lit from "@/lib/services/literacy.service";
import { apiError } from "@/lib/api-errors";

type Ctx = { params: Promise<{ workspaceId: string }> };

export async function POST(req: Request, { params }: Ctx) {
  try {
    const { workspaceId } = await params;
    const { userId } = await getSession();
    const body = await req.json().catch(() => ({})) as { subject?: unknown };
    await Lit.recordActive(workspaceId, userId, body.subject);
    return new Response(null, { status: 204 });
  } catch (err) { return apiError(err); }
}
