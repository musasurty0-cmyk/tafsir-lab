-- One Mushaf board per sūrah in a workspace (5 Dec 2026, owner's request).
-- Every page (channel) of a sūrah used to have its own Mushaf ink and text
-- boxes, so a new channel opened on a blank Mushaf. The sūrah now names the
-- page whose ink and Mushaf text boxes every channel shows: chosen once, lazily
-- (lib/services/mushaf-board.ts), from the page that already has Mushaf ink or
-- text boxes, else the first page. Cleared if that page is deleted, and then
-- chosen again. Whiteboards stay per page.
alter table "WorkspaceSurah"
  add column if not exists "mushafPageId" uuid references "Page"(id) on delete set null;
