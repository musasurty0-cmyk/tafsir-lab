/**
 * /library — whole tafsīr books, read sūrah by sūrah, some read aloud.
 */

export const dynamic = "force-dynamic";

import { getSession } from "@/lib/session";
import { db } from "@/lib/db";
import LibraryClient from "./LibraryClient";

export default async function LibraryRoute() {
  const { userId } = await getSession();
  const user = await db.user.findUnique({ where: { id: userId }, select: { name: true, avatarUrl: true } });
  return (
    <LibraryClient
      user={user ?? null}
    />
  );
}
