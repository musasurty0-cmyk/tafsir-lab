/**
 * POST   /api/arabic-unlock   { password }
 *   200 { ok: true } and the gate cookie, or 401 { error } for a wrong password.
 * DELETE /api/arabic-unlock   forget this device.
 *
 * Outside /api/arabic on purpose: everything under that path is behind the gate.
 */

import { NextRequest, NextResponse } from "next/server";
import { ARABIC_COOKIE, ARABIC_COOKIE_MAX_AGE, arabicUnlock } from "@/lib/arabic-course/password-gate";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null) as { password?: unknown } | null;
  const typed = typeof body?.password === "string" ? body.password.slice(0, 200) : "";
  if (!typed.trim()) return NextResponse.json({ error: "Enter the password." }, { status: 400 });

  const value = arabicUnlock(typed);
  if (value) {
    const res = NextResponse.json({ ok: true });
    res.cookies.set(ARABIC_COOKIE, value, {
      httpOnly: true,
      secure:   process.env.NODE_ENV === "production",
      sameSite: "lax",
      path:     "/",
      maxAge:   ARABIC_COOKIE_MAX_AGE,
    });
    return res;
  }

  // A beat before answering, so the gate is not a free guessing machine.
  await new Promise((r) => setTimeout(r, 800));
  return NextResponse.json({ error: "That password isn’t right." }, { status: 401 });
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(ARABIC_COOKIE);
  return res;
}
