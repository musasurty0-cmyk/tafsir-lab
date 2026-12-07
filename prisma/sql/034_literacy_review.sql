-- Islamic literacy workspace, slice 2 (7 Dec 2026): what the reader aims to
-- know, the review cards that show it, their schedule, and the daily adhkār.
-- lib/literacy/levels.ts, placement.ts, budget.ts. Additive only.

-- How well the reader means to know an item (intent) and what they said
-- they already knew (placement). Never the demonstrated level: that is
-- worked out from LitReview on every read.
CREATE TABLE IF NOT EXISTS "LitUserItem" (
    "userId"    UUID NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
    "itemId"    UUID NOT NULL REFERENCES "LitItem"("id") ON DELETE CASCADE,
    "intent"    TEXT,
    "placement" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LitUserItem_pkey" PRIMARY KEY ("userId", "itemId")
);

-- One card per item per kind; the key "<itemId>:<kind>" stops duplicates.
CREATE TABLE IF NOT EXISTS "LitCard" (
    "id"          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "workspaceId" UUID NOT NULL REFERENCES "Workspace"("id") ON DELETE CASCADE,
    "itemId"      UUID NOT NULL REFERENCES "LitItem"("id") ON DELETE CASCADE,
    "kind"        TEXT NOT NULL,
    "key"         TEXT NOT NULL,
    "dependsOn"   TEXT[] NOT NULL DEFAULT '{}',
    "createdAt"   TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LitCard_key_key" UNIQUE ("key")
);
CREATE INDEX IF NOT EXISTS "LitCard_itemId_idx" ON "LitCard"("itemId");

-- One reader's memory of one card. Successes are unhinted right answers:
-- the evidence the levels are worked out from.
CREATE TABLE IF NOT EXISTS "LitReview" (
    "userId"            UUID NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
    "cardId"            UUID NOT NULL REFERENCES "LitCard"("id") ON DELETE CASCADE,
    "workspaceId"       UUID NOT NULL REFERENCES "Workspace"("id") ON DELETE CASCADE,
    "box"               INTEGER NOT NULL DEFAULT 0,
    "due"               TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reps"              INTEGER NOT NULL DEFAULT 0,
    "lapses"            INTEGER NOT NULL DEFAULT 0,
    "consecutiveLapses" INTEGER NOT NULL DEFAULT 0,
    "successes"         INTEGER NOT NULL DEFAULT 0,
    "firstSuccessAt"    TIMESTAMPTZ(6),
    "lastSuccessAt"     TIMESTAMPTZ(6),
    "lastAt"            TIMESTAMPTZ(6),
    CONSTRAINT "LitReview_pkey" PRIMARY KEY ("userId", "cardId")
);
CREATE INDEX IF NOT EXISTS "LitReview_user_ws_due_idx" ON "LitReview"("userId", "workspaceId", "due");

-- The morning and evening adhkār, ticked once a day. Personal, not per
-- workspace: it is the reader's practice wherever they study.
CREATE TABLE IF NOT EXISTS "LitAdhkarDay" (
    "userId"  UUID NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
    "day"     DATE NOT NULL,
    "morning" BOOLEAN NOT NULL DEFAULT false,
    "evening" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "LitAdhkarDay_pkey" PRIMARY KEY ("userId", "day")
);

ALTER TABLE "LitUserItem"  ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LitCard"      ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LitReview"    ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LitAdhkarDay" ENABLE ROW LEVEL SECURITY;
