/**
 * /settings — appearance, account, plan, and how to reach us.
 */

export const dynamic = "force-dynamic";

import { getSession } from "@/lib/session";
import { db } from "@/lib/db";
import SettingsClient from "./SettingsClient";

export default async function SettingsRoute() {
  const { userId } = await getSession();

  const user = await db.user.findUnique({
    where:  { id: userId },
    select: { name: true, email: true, avatarUrl: true, publicLeaderboard: true, dailyGoal: true },
  });

  return (
    <SettingsClient
      user={user ?? null}
    />
  );
}
