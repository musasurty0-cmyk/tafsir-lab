/**
 * Links to the private PDFs: counted against the free-tier allowance and
 * signed for two minutes. Shared by /api/dunya/file and the A-level
 * workspace's file route; each checks its own gate first.
 */

import { SignJWT } from "jose";
import { db } from "@/lib/db";
import { PLAN_ID } from "./gate";

/* R2's free plan allows 10 million reads a month. A link is good for two
   minutes, so even if every one were opened a hundred times this many a
   month stays ten-fold inside it — and it is about 300 a day, far more
   than anyone downloads. */
const MONTHLY_FILE_LINKS = 10_000;

// The deployed worker, in development too: the files are only in the real bucket.
const FILES_ORIGIN = process.env.DUNYA_FILES_ORIGIN ?? "https://tafsir-lab-realtime.tafsir-lab.workers.dev";

function secret(): Uint8Array {
  const s = process.env.COLLAB_SECRET || process.env.SESSION_SECRET;
  if (!s) throw new Error("COLLAB_SECRET / SESSION_SECRET is not set");
  return new TextEncoder().encode(s);
}

export const ALLOWANCE_USED = "This month’s download allowance is used up, to keep the file store inside Cloudflare’s free plan. It resets on the 1st.";

/** The worker URL for a file, or null once this month's allowance is used. */
export async function fileLink(key: string, name: string, view: boolean): Promise<string | null> {
  /* The free-tier guard. R2 has no spending cap of its own, so one is kept
     here: the worker only reads the bucket for a token, and tokens only come
     from here, so counting them bounds every read. Counted and checked in one
     statement, so two downloads at once cannot both slip past. */
  const month = new Date().toISOString().slice(0, 7);
  const counted = await db.$queryRaw<{ fileReads: number }[]>`
    UPDATE "DunyaPlan"
       SET "fileReads" = CASE WHEN "fileReadsMonth" = ${month} THEN "fileReads" + 1 ELSE 1 END,
           "fileReadsMonth" = ${month}
     WHERE "id" = ${PLAN_ID}
       AND ("fileReadsMonth" IS DISTINCT FROM ${month} OR "fileReads" < ${MONTHLY_FILE_LINKS})
    RETURNING "fileReads"`;
  if (counted.length === 0) return null;

  const token = await new SignJWT({ file: key, name: `Tafsir Lab ${name}` })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("2m")
    .sign(secret());
  return `${FILES_ORIGIN}/files/${key.split("/").map(encodeURIComponent).join("/")}?token=${token}${view ? "" : "&download=1"}`;
}
