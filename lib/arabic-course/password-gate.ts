/**
 * The password in front of /arabic (owner's request, 14 Dec 2026).
 *
 * Nothing about the password is in this public repository. The environment
 * variable ARABIC_PASSWORD_HASH holds an scrypt hash of it ("scrypt$N$r$p$salt$hash",
 * base64 parts), and passing it sets an httpOnly cookie holding an HMAC of that
 * hash signed with SESSION_SECRET: it cannot be forged, and changing the password
 * signs every device out. Compared case-insensitively, like the other gates (a
 * phone capitalises the first letter of a field).
 *
 * Fails closed: with no hash configured, nobody gets through.
 *
 * Pure (no next/headers), so the proxy can call it.
 */

import { createHmac, scryptSync, timingSafeEqual } from "node:crypto";

export const ARABIC_COOKIE = "tl-arabic";
export const ARABIC_COOKIE_MAX_AGE = 60 * 60 * 24 * 90;

function storedHash(): string | null {
  return process.env.ARABIC_PASSWORD_HASH?.trim() || null;
}

function sign(hash: string): string | null {
  const s = process.env.SESSION_SECRET;
  if (!s) return null;
  return createHmac("sha256", s).update(`arabic:${hash}`).digest("base64url");
}

function same(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Is this cookie value a valid pass for the current password? */
export function arabicCookieValid(value: string | undefined): boolean {
  const h = storedHash();
  if (!value || !h) return false;
  const want = sign(h);
  return !!want && same(value, want);
}

/** Check a typed password. Returns the cookie value to set, or null. */
export function arabicUnlock(typed: string): string | null {
  const stored = storedHash();
  if (!stored) return null;
  const [kind, N, r, p, salt, hash] = stored.split("$");
  if (kind !== "scrypt" || !salt || !hash) return null;
  const want = Buffer.from(hash, "base64");
  const got = scryptSync(typed.trim().toLowerCase(), Buffer.from(salt, "base64"), want.length, {
    N: Number(N), r: Number(r), p: Number(p), maxmem: 64 * 1024 * 1024,
  });
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  return sign(stored);
}
