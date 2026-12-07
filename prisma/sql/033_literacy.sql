-- Islamic literacy workspace, slice 1 (6 Dec 2026): the plan, study resources,
-- captured items, a log of dated events, and active study minutes.
-- Workspace kind 'literacy' (lib/services/literacy.service.ts). Additive only.
--
-- Counts on the page are derived from LitEvent and LitActive on read, never
-- kept as counters, and never from an updatedAt: editing an old note must not
-- count as new work. Every event carries a client idempotency key, so a
-- retried request is recorded once.

-- The reader's plan, one per workspace (lib/literacy/plan.ts, versioned JSON).
CREATE TABLE IF NOT EXISTS "LitPlan" (
    "workspaceId" UUID PRIMARY KEY REFERENCES "Workspace"("id") ON DELETE CASCADE,
    "plan"        JSONB NOT NULL DEFAULT '{}'::jsonb,
    "updatedAt"   TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- A book, lecture series, course, tafsīr series or single lecture: a link and
-- how far through it the reader is. Nothing is hosted.
CREATE TABLE IF NOT EXISTS "LitResource" (
    "id"          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "workspaceId" UUID NOT NULL REFERENCES "Workspace"("id") ON DELETE CASCADE,
    "kind"        TEXT NOT NULL,             -- book | series | course | tafsir | lecture
    "title"       TEXT NOT NULL,
    "url"         TEXT,
    "subject"     TEXT NOT NULL DEFAULT 'other',
    "unitLabel"   TEXT NOT NULL DEFAULT 'Chapter',
    "units"       INTEGER,                   -- how many there are, when known
    "done"        INTEGER NOT NULL DEFAULT 0,
    "finishedAt"  TIMESTAMPTZ(6),
    "lastAt"      TIMESTAMPTZ(6),            -- last time a unit was marked: orders "Continue"
    "createdAt"   TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "LitResource_workspaceId_idx" ON "LitResource"("workspaceId");

-- Anything the reader keeps: in slice 1, quick captures (type 'capture');
-- later hadith, duʿāʾs, sūrahs, events, people and topics. The book texts
-- themselves live in data files, referenced by `ref`.
CREATE TABLE IF NOT EXISTS "LitItem" (
    "id"          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "workspaceId" UUID NOT NULL REFERENCES "Workspace"("id") ON DELETE CASCADE,
    "type"        TEXT NOT NULL,
    "ref"         TEXT NOT NULL,
    "status"      TEXT NOT NULL DEFAULT 'personal',  -- lib/literacy/status.ts
    "fields"      JSONB NOT NULL DEFAULT '{}'::jsonb,
    "resourceId"  UUID REFERENCES "LitResource"("id") ON DELETE SET NULL,
    "createdById" UUID REFERENCES "User"("id") ON DELETE SET NULL,
    "createdAt"   TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LitItem_workspace_type_ref_key" UNIQUE ("workspaceId", "type", "ref")
);
CREATE INDEX IF NOT EXISTS "LitItem_workspaceId_type_idx" ON "LitItem"("workspaceId", "type", "createdAt");

-- What happened, when: UNIT_DONE, UNIT_UNDONE, CAPTURED, … The source of every count.
CREATE TABLE IF NOT EXISTS "LitEvent" (
    "id"          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "userId"      UUID NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
    "workspaceId" UUID NOT NULL REFERENCES "Workspace"("id") ON DELETE CASCADE,
    "itemId"      UUID REFERENCES "LitItem"("id") ON DELETE SET NULL,
    "resourceId"  UUID REFERENCES "LitResource"("id") ON DELETE SET NULL,
    "type"        TEXT NOT NULL,
    "at"          TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "data"        JSONB NOT NULL DEFAULT '{}'::jsonb,
    "idemKey"     TEXT NOT NULL,
    CONSTRAINT "LitEvent_idemKey_key" UNIQUE ("idemKey")
);
CREATE INDEX IF NOT EXISTS "LitEvent_user_type_at_idx" ON "LitEvent"("userId", "workspaceId", "type", "at");

-- One row per minute the reader was actively studying: the page visible and
-- in use. Keyed by the minute, so any number of open tabs count it once.
CREATE TABLE IF NOT EXISTS "LitActive" (
    "userId"      UUID NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
    "minute"      TIMESTAMPTZ(6) NOT NULL,
    "workspaceId" UUID NOT NULL REFERENCES "Workspace"("id") ON DELETE CASCADE,
    "subject"     TEXT NOT NULL DEFAULT 'other',
    CONSTRAINT "LitActive_pkey" PRIMARY KEY ("userId", "minute")
);
CREATE INDEX IF NOT EXISTS "LitActive_workspace_minute_idx" ON "LitActive"("workspaceId", "minute");

-- Deny-all row-level security on the new tables (see 027_rls.sql).
ALTER TABLE "LitPlan"     ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LitResource" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LitItem"     ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LitEvent"    ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LitActive"   ENABLE ROW LEVEL SECURITY;
