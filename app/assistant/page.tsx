/**
 * /assistant — Lab AI on a page of its own.
 */

export const dynamic = "force-dynamic";

import { getSession } from "@/lib/session";
import { db } from "@/lib/db";
import * as Analytics from "@/lib/services/analytics.service";
import AssistantClient from "./AssistantClient";

export default async function AssistantRoute() {
  const { userId } = await getSession();

  const [user, summary] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { name: true, avatarUrl: true } }),
    Analytics.summary(userId, 0).catch(() => null),
  ]);

  return (
    <AssistantClient
      user={user ?? null}
      streak={summary
        ? { current: summary.streak, today: summary.todayCount, goal: summary.dailyGoal }
        : { current: 0, today: 0, goal: 10 }}
    />
  );
}
