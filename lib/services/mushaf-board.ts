/**
 * The one Mushaf board of a sūrah in a workspace.
 *
 * A sūrah's pages ("channels": Names of the Surah, Merits and Virtues, …) each
 * keep their own notes and whiteboard, but they share ONE Mushaf: its ink and
 * the text boxes written on it live on a single page, named on the sūrah
 * (WorkspaceSurah.mushafPageId, sql 032), and every channel shows that page's
 * Mushaf. The page is chosen the first time it is needed and then kept, so
 * reordering or renaming channels never moves the board:
 *   1. a page that already has Mushaf text boxes or ink (the earliest inked),
 *   2. else the first page.
 * (When this shipped, every sūrah with Mushaf ink or boxes had them on exactly
 * one page, so nothing was hidden by sharing.)
 */
import { db } from "@/lib/db";

const MUSHAF_ANCHORS = ["page", "ayah", "word"];

export async function mushafPageFor(workspaceSurahId: string): Promise<string | null> {
  const ws = await db.workspaceSurah.findUnique({ where: { id: workspaceSurahId }, select: { mushafPageId: true } });
  if (!ws) return null;
  if (ws.mushafPageId) return ws.mushafPageId;

  const pages = await db.page.findMany({
    where:   { workspaceSurahId, status: { not: "archived" } },
    orderBy: { orderIndex: "asc" },
    select:  { id: true, inkAt: true },
  });
  if (!pages.length) return null;
  const withBoxes = await db.structuredNote.findFirst({
    where:  { pageId: { in: pages.map((p) => p.id) }, anchorType: { in: MUSHAF_ANCHORS } },
    select: { pageId: true },
  });
  const inked = pages.filter((p) => p.inkAt).sort((a, b) => +a.inkAt! - +b.inkAt!)[0];
  const pick = withBoxes?.pageId ?? inked?.id ?? pages[0].id;

  // Only fill an empty slot: two first visits at once must agree on one board.
  await db.workspaceSurah.updateMany({ where: { id: workspaceSurahId, mushafPageId: null }, data: { mushafPageId: pick } });
  const now = await db.workspaceSurah.findUnique({ where: { id: workspaceSurahId }, select: { mushafPageId: true } });
  return now?.mushafPageId ?? pick;
}

export function isMushafAnchor(anchorType: string | null | undefined): boolean {
  return !!anchorType && MUSHAF_ANCHORS.includes(anchorType);
}
