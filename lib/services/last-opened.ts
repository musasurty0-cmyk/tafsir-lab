/**
 * Remembers which page a reader last opened, for "Continue studying" on /home.
 *
 * Call from a page route AFTER its access checks: `after()` callbacks run even
 * when the route goes on to redirect or 404, so registering it earlier would
 * stamp pages the reader never saw. The write happens once the response has
 * gone, so opening a page never waits on it, and a failed write only costs
 * the resume card its freshness.
 */
import { after } from "next/server";
import { db } from "@/lib/db";

export function markPageOpened(pageId: string, userId: string): void {
  after(async () => {
    const openedAt = new Date();
    try {
      await db.pageUserPrefs.upsert({
        where:  { pageId_userId: { pageId, userId } },
        create: { pageId, userId, openedAt },
        update: { openedAt },
      });
    } catch (e) {
      console.error("[last-opened] stamp failed:", e);
    }
  });
}
