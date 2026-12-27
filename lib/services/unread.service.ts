/**
 * Unread pages: which pages of a sūrah someone else has written on since you
 * last had them on screen (the dots in the sidebar).
 */
import { db } from "@/lib/db";

/** The longest a save can trail the typing it carries and still be believed. */
const MAX_AGE_MS = 10 * 60_000;

/** `userId` added words to the page, `ageMs` ago. */
export async function recordEdit(pageId: string, userId: string, ageMs = 0): Promise<void> {
  const age = Number.isFinite(ageMs) ? Math.min(Math.max(ageMs, 0), MAX_AGE_MS) : 0;
  const editedAt = new Date(Date.now() - age);
  try {
    await db.pageEdit.upsert({
      where:  { pageId_userId: { pageId, userId } },
      create: { pageId, userId, editedAt },
      update: { editedAt },
    });
  } catch (e) {
    // A missing dot must never cost anyone their save.
    console.error("[unread] edit not recorded:", e);
  }
}

/** `userId` has the page on screen now. */
export async function markSeen(pageId: string, userId: string): Promise<void> {
  const seenAt = new Date();
  await db.pageUserPrefs.upsert({
    where:  { pageId_userId: { pageId, userId } },
    create: { pageId, userId, seenAt },
    update: { seenAt },
  });
}

/** Ids of the sūrah's unread pages. Nothing for anyone who is not a member. */
export async function unreadPages(workspaceId: string, surahNumber: number, userId: string): Promise<string[]> {
  const rows = await db.$queryRaw<{ id: string }[]>`
    SELECT p.id
    FROM "Page" p
    JOIN "WorkspaceSurah" s  ON s.id = p."workspaceSurahId"
    JOIN "WorkspaceMember" m ON m."workspaceId" = s."workspaceId" AND m."userId" = ${userId}::uuid
    LEFT JOIN "PageUserPrefs" u ON u."pageId" = p.id AND u."userId" = ${userId}::uuid
    WHERE s."workspaceId" = ${workspaceId}::uuid AND s."surahNumber" = ${surahNumber}
      AND p.status = 'published'
      AND EXISTS (
        SELECT 1 FROM "PageEdit" e
        WHERE e."pageId" = p.id AND e."userId" <> ${userId}::uuid
          AND (u."seenAt" IS NULL OR e."editedAt" > u."seenAt")
      )`;
  return rows.map((r) => r.id);
}
