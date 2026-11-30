/**
 * /library — whole tafsīr books, read sūrah by sūrah, some read aloud.
 */

export const dynamic = "force-dynamic";

import { getSession } from "@/lib/session";
import { db } from "@/lib/db";
import * as Analytics from "@/lib/services/analytics.service";
import LibraryClient from "./LibraryClient";

export default async function LibraryRoute() {
  const { userId } = await getSession();
  const [user, summary] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { name: true, avatarUrl: true } }),
    Analytics.summary(userId, 0).catch(() => null),
  ]);
  return (
    <LibraryClient
      user={user ?? null}
      streak={summary
        ? { current: summary.streak, today: summary.todayCount, goal: summary.dailyGoal }
        : { current: 0, today: 0, goal: 10 }}
    />
  );
}
