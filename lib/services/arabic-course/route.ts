/**
 * Route helpers for /api/arabic/*: the session decides whose data it is (a
 * userId in a request body is never read), and service errors map to HTTP
 * statuses through apiError.
 */
import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { apiError } from "@/lib/api-errors";

type Params = Record<string, string>;
type Ctx = { params: Promise<Params> };

export function handle(fn: (userId: string, body: unknown, params: Params, req: Request) => Promise<unknown>) {
  return async (req: Request, ctx?: Ctx) => {
    try {
      const { userId } = await getSession();
      const params = ctx?.params ? await ctx.params : {};
      const body = req.method === "GET" ? null : await req.json().catch(() => null);
      return NextResponse.json(await fn(userId, body, params, req));
    } catch (err) {
      return apiError(err);
    }
  };
}
