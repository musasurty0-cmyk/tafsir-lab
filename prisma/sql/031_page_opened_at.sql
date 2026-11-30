-- "Continue studying" on /home resumes the page a reader last OPENED. It used
-- to pick the newest page CREATED in any workspace they belong to, so a page
-- someone else made in a shared workspace, or the hadith page made the first
-- time a hadith was opened, held the card long after the reader had moved on.
-- Stamped by the page routes (lib/services/last-opened.ts). Additive only;
-- PageUserPrefs already has RLS (027).
ALTER TABLE "PageUserPrefs" ADD COLUMN IF NOT EXISTS "openedAt" TIMESTAMPTZ(6);
CREATE INDEX IF NOT EXISTS "PageUserPrefs_userId_openedAt_idx"
  ON "PageUserPrefs" ("userId", "openedAt" DESC);
