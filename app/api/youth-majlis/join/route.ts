/**
 * POST /api/youth-majlis/join   { password, next? }
 *
 * The way in for someone who reaches a Youth Majlis link before they have
 * signed in. Signing in sits behind the private-beta access code, which the
 * cohort does not have and should not need: the Youth Majlis password stands
 * in for it. The right password opens both gates at once (the tl-beta cookie
 * that lets them sign in or make an account, and the portal's own cookie, so
 * it is not asked for again), and answers with where to go next: sign-in,
 * then the page they were trying to reach.
 */
import { NextRequest, NextResponse } from "next/server";
import { memoryLimit, clientIp } from "@/lib/rate-limit";
import { betaToken, BETA_COOKIE, BETA_MAX_AGE } from "@/lib/beta/gate";
import { unlock } from "@/lib/youth-majlis/gate";
import { safeNext } from "@/lib/youth-majlis/join";

export async function POST(req: NextRequest) {
  if (!memoryLimit(`ym-join:${clientIp(req)}`, 10, 60_000)) {
    return NextResponse.json({ error: "Too many tries. Wait a minute." }, { status: 429 });
  }
  const body = await req.json().catch(() => null) as { password?: unknown; next?: unknown } | null;
  const typed = typeof body?.password === "string" ? body.password.slice(0, 200) : "";
  if (!typed) return NextResponse.json({ error: "Enter the password." }, { status: 400 });

  if (!(await unlock("majlis", typed))) {
    // A beat before answering, so the gate is not a free guessing machine.
    await new Promise((r) => setTimeout(r, 600));
    return NextResponse.json({ error: "That password isn’t right." }, { status: 401 });
  }

  const res = NextResponse.json({ ok: true, to: `/login?next=${encodeURIComponent(safeNext(body?.next))}` });
  res.cookies.set(BETA_COOKIE, betaToken(), {
    httpOnly: true,
    secure:   process.env.NODE_ENV === "production",
    sameSite: "lax",
    path:     "/",
    maxAge:   BETA_MAX_AGE,
  });
  return res;
}
