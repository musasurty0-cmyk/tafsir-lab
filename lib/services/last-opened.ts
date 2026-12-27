/**
 * Remembers which page a reader last opened, for "Continue studying" on /home.
 *
 * Stamped by the browser once the page is on screen (components/MarkOpened),
 * never while the server renders it: the sidebar preloads every page of a
 * sūrah, each preload is a full render, and all of them used to be stamped as
 * opened within a second. The card then resumed whichever finished last.
 */
import { db } from "@/lib/db";
import { assertPageAccess, PageError } from "@/lib/services/pages.service";
import { isAdmin } from "@/lib/services/workspaces.service";

export async function markPageOpened(pageId: string, userId: string): Promise<void> {
  const { role } = await assertPageAccess(pageId, userId);
  // The home card shows this page's title: only a page the reader may see.
  const visible = await db.page.count({
    where: { id: pageId, ...(isAdmin(role) ? {} : { OR: [{ status: "published" }, { status: "draft", createdById: userId }] }) },
  });
  if (!visible) throw new PageError("Page not found", "NOT_FOUND");

  const openedAt = new Date();
  await db.pageUserPrefs.upsert({
    where:  { pageId_userId: { pageId, userId } },
    create: { pageId, userId, openedAt },
    update: { openedAt },
  });
}
