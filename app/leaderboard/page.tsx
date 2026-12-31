/**
 * /leaderboard — ranking by annotations written.
 */

export const dynamic = "force-dynamic";

import { getSession } from "@/lib/session";
import { db } from "@/lib/db";
import * as Social from "@/lib/services/social.service";
import LeaderboardClient from "./LeaderboardClient";

export default async function LeaderboardRoute() {
  const { userId } = await getSession();

  const [user, rows] = await Promise.all([
    db.user.findUnique({
      where:  { id: userId },
      select: { name: true, avatarUrl: true, publicLeaderboard: true },
    }),
    Social.leaderboard(userId, "global"),
  ]);

  return (
    <LeaderboardClient
      user={user ? { name: user.name, avatarUrl: user.avatarUrl } : null}
      isPublic={user?.publicLeaderboard ?? true}
      initialRows={rows}
    />
  );
}
