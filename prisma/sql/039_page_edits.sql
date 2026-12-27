-- Unread dots in the sidebar (27 Dec 2026, owner's request): a page someone
-- else has written on since you last had it on screen gets a dot.
-- "PageEdit" holds the last time each person added words to a page.
-- "seenAt" is when the reader really had the page open. openedAt cannot serve:
-- the sidebar preloads its pages, and each preload stamps it. Additive only.
create table if not exists "PageEdit" (
  "pageId"   uuid not null references "Page"(id) on delete cascade,
  "userId"   uuid not null references "User"(id) on delete cascade,
  "editedAt" timestamptz(6) not null,
  primary key ("pageId", "userId")
);
create index if not exists "PageEdit_userId_idx" on "PageEdit" ("userId");
alter table "PageEdit" enable row level security;
alter table "PageUserPrefs" add column if not exists "seenAt" timestamptz(6);
