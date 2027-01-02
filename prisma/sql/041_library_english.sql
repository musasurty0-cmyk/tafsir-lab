-- The English of the Library's stored books (2 Jan 2027). Each group of paragraphs
-- is put into English once and kept: the free model allows about 100 requests a day,
-- and the CDN's copy is lost on every deploy. "src" is a hash of the Arabic it was made
-- from, so a corrected text is translated again. Additive only.
create table if not exists "LibraryEnglish" (
  "key"       text primary key,
  "src"       text not null,
  "en"        jsonb not null,
  "createdAt" timestamptz(6) not null default now()
);
alter table "LibraryEnglish" enable row level security;
