-- A-level flashcards (9 Dec 2026): decks, cards with their FSRS state, and
-- every review. Workspace kind 'alevel' (lib/services/alevel-cards.service.ts).
-- Additive only. A card's front and back are sanitised HTML; imported card
-- templates never run as code.

CREATE TABLE IF NOT EXISTS "AlDeck" (
    "id"          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "workspaceId" UUID NOT NULL REFERENCES "Workspace"("id") ON DELETE CASCADE,
    "userId"      UUID NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
    "name"        TEXT NOT NULL,
    "source"      TEXT NOT NULL DEFAULT 'own',   -- own | anki | mistakes
    "subject"     TEXT,
    "createdAt"   TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AlDeck_user_name_key" UNIQUE ("workspaceId", "userId", "name")
);

CREATE TABLE IF NOT EXISTS "AlCard" (
    "id"            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "deckId"        UUID NOT NULL REFERENCES "AlDeck"("id") ON DELETE CASCADE,
    "workspaceId"   UUID NOT NULL REFERENCES "Workspace"("id") ON DELETE CASCADE,
    "userId"        UUID NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
    "front"         TEXT NOT NULL,
    "back"          TEXT NOT NULL,
    "tags"          TEXT[] NOT NULL DEFAULT '{}',
    "objectiveId"   TEXT,
    "origin"        TEXT,                        -- 'anki:<note>:<ord>', 'mistake:<attempt>:<part>'
    "flag"          TEXT,                        -- incorrect | confusing | duplicate | edit | outside
    "suspended"     BOOLEAN NOT NULL DEFAULT FALSE,
    -- FSRS state (ts-fsrs)
    "due"           TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "stability"     REAL NOT NULL DEFAULT 0,
    "difficulty"    REAL NOT NULL DEFAULT 0,
    "scheduledDays" INTEGER NOT NULL DEFAULT 0,
    "learningSteps" INTEGER NOT NULL DEFAULT 0,
    "reps"          INTEGER NOT NULL DEFAULT 0,
    "lapses"        INTEGER NOT NULL DEFAULT 0,
    "state"         SMALLINT NOT NULL DEFAULT 0, -- 0 new, 1 learning, 2 review, 3 relearning
    "lastReview"    TIMESTAMPTZ(6),
    "createdAt"     TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"     TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AlCard_deck_origin_key" UNIQUE ("deckId", "origin")
);
CREATE INDEX IF NOT EXISTS "AlCard_due_idx" ON "AlCard"("userId", "workspaceId", "due") WHERE NOT "suspended";
CREATE INDEX IF NOT EXISTS "AlCard_deck_idx" ON "AlCard"("deckId");

CREATE TABLE IF NOT EXISTS "AlCardReview" (
    "id"            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "cardId"        UUID NOT NULL REFERENCES "AlCard"("id") ON DELETE CASCADE,
    "userId"        UUID NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
    "rating"        SMALLINT NOT NULL,           -- 1 again, 2 hard, 3 good, 4 easy
    "state"         SMALLINT NOT NULL,           -- the card's state before this review
    "scheduledDays" INTEGER NOT NULL DEFAULT 0,
    "at"            TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "source"        TEXT NOT NULL DEFAULT 'app', -- app | anki (imported history)
    "idemKey"       TEXT NOT NULL UNIQUE
);
CREATE INDEX IF NOT EXISTS "AlCardReview_user_idx" ON "AlCardReview"("userId", "at");

ALTER TABLE "AlDeck"       ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AlCard"       ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AlCardReview" ENABLE ROW LEVEL SECURITY;
