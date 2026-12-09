-- A-level study workspace, slice 1 (9 Dec 2026): the curriculum, where school
-- has got to, the evidence of learning, attempts at papers and questions, and
-- study sessions. Workspace kind 'alevel' (lib/services/alevel.service.ts).
-- Additive only.
--
-- The curriculum is the boards' own specification text, so it lives here and
-- never in the repository (which is public). It is built outside the repo and
-- loaded by scripts/alevel-curriculum.mts.
--
-- Mastery is never stored: it is derived from AlEvidence on read
-- (lib/alevel/mastery.ts). Every evidence row carries a client idempotency
-- key, so a retried request is recorded once.

CREATE TABLE IF NOT EXISTS "AlCurriculum" (
    "id"       TEXT PRIMARY KEY,               -- 'alevel'
    "version"  INTEGER NOT NULL,
    "data"     JSONB NOT NULL,
    "builtAt"  TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- One per student per workspace: where each class has got to (school) and
-- study preferences (prefs). Attendance lives here, never in the evidence.
CREATE TABLE IF NOT EXISTS "AlState" (
    "workspaceId" UUID NOT NULL REFERENCES "Workspace"("id") ON DELETE CASCADE,
    "userId"      UUID NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
    "school"      JSONB NOT NULL DEFAULT '{}'::jsonb,
    "prefs"       JSONB NOT NULL DEFAULT '{}'::jsonb,
    "onboardedAt" TIMESTAMPTZ(6),
    "updatedAt"   TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY ("workspaceId", "userId")
);

-- A paper, booklet section or set of questions, marked (usually by the student).
CREATE TABLE IF NOT EXISTS "AlAttempt" (
    "id"          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "workspaceId" UUID NOT NULL REFERENCES "Workspace"("id") ON DELETE CASCADE,
    "userId"      UUID NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
    "kind"        TEXT NOT NULL,               -- paper | booklet | check
    "ref"         TEXT NOT NULL,               -- 'paper:chemistry-test-02', 'booklet:<id>@<chapter>'
    "marks"       REAL,
    "maxMarks"    REAL,
    "questions"   JSONB NOT NULL DEFAULT '[]'::jsonb,
    "unseen"      BOOLEAN NOT NULL DEFAULT TRUE,
    "assisted"    BOOLEAN NOT NULL DEFAULT FALSE,  -- notes, hints or the answers used
    "selfMarked"  BOOLEAN NOT NULL DEFAULT TRUE,
    "minutes"     INTEGER,
    "sessionId"   UUID,
    "at"          TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "idemKey"     TEXT NOT NULL UNIQUE
);
CREATE INDEX IF NOT EXISTS "AlAttempt_user_idx" ON "AlAttempt"("userId", "workspaceId", "at");

-- One piece of evidence about one objective (lib/alevel/mastery.ts).
CREATE TABLE IF NOT EXISTS "AlEvidence" (
    "id"          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "workspaceId" UUID NOT NULL REFERENCES "Workspace"("id") ON DELETE CASCADE,
    "userId"      UUID NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
    "objectiveId" TEXT NOT NULL,
    "dimension"   TEXT NOT NULL,               -- exposure | recall | understanding | standard | unfamiliar | exam | self
    "source"      TEXT NOT NULL,               -- video | lesson | paper | booklet | check | placement
    "ref"         TEXT,
    "score"       REAL,                        -- 0..1; null for exposure
    "independent" BOOLEAN NOT NULL DEFAULT TRUE,
    "selfMarked"  BOOLEAN NOT NULL DEFAULT FALSE,
    "unseen"      BOOLEAN NOT NULL DEFAULT TRUE,
    "attemptId"   UUID REFERENCES "AlAttempt"("id") ON DELETE CASCADE,
    "sessionId"   UUID,
    "at"          TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "idemKey"     TEXT NOT NULL UNIQUE
);
CREATE INDEX IF NOT EXISTS "AlEvidence_user_idx" ON "AlEvidence"("userId", "workspaceId", "objectiveId", "at");

-- A study session: the plan it was given, how far through it is.
CREATE TABLE IF NOT EXISTS "AlSession" (
    "id"          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "workspaceId" UUID NOT NULL REFERENCES "Workspace"("id") ON DELETE CASCADE,
    "userId"      UUID NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
    "minutes"     INTEGER,                     -- the time asked for; null when open-ended
    "mode"        TEXT NOT NULL DEFAULT 'recommended',
    "energy"      TEXT NOT NULL DEFAULT 'normal',
    "tasks"       JSONB NOT NULL DEFAULT '[]'::jsonb,
    "startedAt"   TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt"     TIMESTAMPTZ(6),
    "updatedAt"   TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "AlSession_user_idx" ON "AlSession"("userId", "workspaceId", "startedAt");

ALTER TABLE "AlCurriculum" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AlState"      ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AlAttempt"    ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AlEvidence"   ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AlSession"    ENABLE ROW LEVEL SECURITY;
