-- The Arabic course at /arabic (docs/arabic/implementation-status.md). Additive.
--
-- Course content (lessons, rules, lexicon, readings) is authored outside this
-- public repository and loaded into ArContent by scripts/arabic-course.mts.
-- Every other table is one learner's own record. Nothing here is a counter that
-- can drift: totals are derived on read from these rows, and every write that a
-- retry could repeat carries a unique key.

CREATE TABLE IF NOT EXISTS "ArContent" (
    "kind"    TEXT NOT NULL,          -- catalog | lesson | rule | lexicon | book | bookch | meta
    "id"      TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "data"    JSONB NOT NULL,
    "builtAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY ("kind", "id")
);

CREATE TABLE IF NOT EXISTS "ArPref" (
    "userId"      UUID PRIMARY KEY REFERENCES "User"("id") ON DELETE CASCADE,
    "startLevel"  SMALLINT NOT NULL DEFAULT 2,
    "dailyGoal"   SMALLINT NOT NULL DEFAULT 45,     -- minutes
    "timeZone"    TEXT NOT NULL DEFAULT 'UTC',      -- IANA
    "prefs"       JSONB NOT NULL DEFAULT '{}'::jsonb,
    "onboardedAt" TIMESTAMPTZ(6),
    "updatedAt"   TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- One per learner per lesson: the draft being worked on and the best result.
CREATE TABLE IF NOT EXISTS "ArLessonProgress" (
    "userId"         UUID NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
    "lessonId"       TEXT NOT NULL,
    "contentVersion" INTEGER NOT NULL,
    "draft"          JSONB NOT NULL DEFAULT '{}'::jsonb,
    "status"         TEXT NOT NULL DEFAULT 'started',  -- started | passed
    "bestScore"      REAL,
    "firstPassAt"    TIMESTAMPTZ(6),
    "updatedAt"      TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY ("userId", "lessonId")
);

-- Every submitted quiz or rule exercise set, graded on the server.
CREATE TABLE IF NOT EXISTS "ArAttempt" (
    "id"             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "userId"         UUID NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
    "kind"           TEXT NOT NULL,               -- lesson | rule
    "ref"            TEXT NOT NULL,               -- lesson id or rule id
    "contentVersion" INTEGER NOT NULL,
    "answers"        JSONB NOT NULL,
    "results"        JSONB NOT NULL,
    "earned"         REAL NOT NULL,
    "possible"       REAL NOT NULL,
    "score"          REAL NOT NULL,               -- 0-100
    "passed"         BOOLEAN NOT NULL,
    "activeSeconds"  INTEGER NOT NULL DEFAULT 0,
    "hints"          INTEGER NOT NULL DEFAULT 0,
    "idemKey"        TEXT NOT NULL UNIQUE,
    "createdAt"      TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "ArAttempt_user_idx" ON "ArAttempt"("userId", "kind", "ref");

CREATE TABLE IF NOT EXISTS "ArRuleProgress" (
    "userId"       UUID NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
    "ruleId"       TEXT NOT NULL,
    "introducedAt" TIMESTAMPTZ(6),
    "stagesDone"   TEXT[] NOT NULL DEFAULT '{}',
    "practiceBest" REAL,
    "masteredAt"   TIMESTAMPTZ(6),
    "updatedAt"    TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY ("userId", "ruleId")
);

-- A word in the learner's vocabulary: introduced by a lesson or saved by hand.
CREATE TABLE IF NOT EXISTS "ArWord" (
    "userId"       UUID NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
    "itemId"       TEXT NOT NULL,               -- lexeme id, or 'q:<root>|<lemma>' for a Qur'an word
    "origin"       TEXT NOT NULL,               -- lesson | manual
    "originRef"    TEXT,
    "introducedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "bookmarked"   BOOLEAN NOT NULL DEFAULT false,
    "removedAt"    TIMESTAMPTZ(6),              -- a manual save taken back; history is kept
    PRIMARY KEY ("userId", "itemId")
);

-- The FSRS card for that word (one per word).
CREATE TABLE IF NOT EXISTS "ArCard" (
    "userId"        UUID NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
    "itemId"        TEXT NOT NULL,
    "due"           TIMESTAMPTZ(6) NOT NULL,
    "stability"     DOUBLE PRECISION NOT NULL DEFAULT 0,
    "difficulty"    DOUBLE PRECISION NOT NULL DEFAULT 0,
    "elapsedDays"   INTEGER NOT NULL DEFAULT 0,
    "scheduledDays" INTEGER NOT NULL DEFAULT 0,
    "learningSteps" INTEGER NOT NULL DEFAULT 0,
    "reps"          INTEGER NOT NULL DEFAULT 0,
    "lapses"        INTEGER NOT NULL DEFAULT 0,
    "state"         SMALLINT NOT NULL DEFAULT 0, -- 0 new, 1 learning, 2 review, 3 relearning
    "lastReview"    TIMESTAMPTZ(6),
    "lastRating"    SMALLINT,
    "goodDates"     TEXT[] NOT NULL DEFAULT '{}', -- local dates with a passing scheduled review
    "version"       INTEGER NOT NULL DEFAULT 0,   -- bumped on every write (optimistic lock)
    PRIMARY KEY ("userId", "itemId")
);
CREATE INDEX IF NOT EXISTS "ArCard_due_idx" ON "ArCard"("userId", "due");

-- Every grade, never edited except to mark it undone.
CREATE TABLE IF NOT EXISTS "ArReview" (
    "id"         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "userId"     UUID NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
    "itemId"     TEXT NOT NULL,
    "sessionId"  UUID,
    "rating"     SMALLINT NOT NULL,             -- 1 again, 2 hard, 3 good
    "mode"       TEXT NOT NULL,                 -- scheduled | practice
    "direction"  TEXT NOT NULL,                 -- ar-en | en-ar
    "algorithm"  TEXT NOT NULL,                 -- ts-fsrs@5.4.2 r0.90
    "prev"       JSONB,                         -- card before, for undo
    "next"       JSONB,
    "localDate"  TEXT NOT NULL,
    "undoneAt"   TIMESTAMPTZ(6),
    "idemKey"    TEXT NOT NULL UNIQUE,
    "reviewedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "ArReview_user_idx" ON "ArReview"("userId", "reviewedAt");

CREATE TABLE IF NOT EXISTS "ArSession" (
    "id"        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "userId"    UUID NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
    "mode"      TEXT NOT NULL,                  -- scheduled | practice
    "direction" TEXT NOT NULL,
    "queue"     TEXT[] NOT NULL,
    "cursor"    INTEGER NOT NULL DEFAULT 0,
    "status"    TEXT NOT NULL DEFAULT 'open',   -- open | done
    "scope"     JSONB NOT NULL DEFAULT '{}'::jsonb,
    "startedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt"   TIMESTAMPTZ(6)
);
CREATE INDEX IF NOT EXISTS "ArSession_user_idx" ON "ArSession"("userId", "status");

CREATE TABLE IF NOT EXISTS "ArReading" (
    "userId"     UUID NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
    "ref"        TEXT NOT NULL,                 -- <bookId>/<chapterId>
    "anchor"     TEXT,
    "completeAt" TIMESTAMPTZ(6),
    "updatedAt"  TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY ("userId", "ref")
);

CREATE TABLE IF NOT EXISTS "ArBookmark" (
    "userId"    UUID NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
    "kind"      TEXT NOT NULL,                  -- lesson | rule | word | reading
    "ref"       TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY ("userId", "kind", "ref")
);

-- Qualifying study events, by the learner's local date (streak, week strip).
CREATE TABLE IF NOT EXISTS "ArActivity" (
    "id"        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "userId"    UUID NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
    "kind"      TEXT NOT NULL,                  -- lesson | review | reading
    "ref"       TEXT,
    "localDate" TEXT NOT NULL,                  -- YYYY-MM-DD in the learner's zone at the time
    "timeZone"  TEXT NOT NULL,
    "idemKey"   TEXT NOT NULL UNIQUE,
    "at"        TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "ArActivity_user_idx" ON "ArActivity"("userId", "localDate");

-- Active study time: one row per learner per minute, so two tabs or a retried
-- heartbeat can never count the same minute twice.
CREATE TABLE IF NOT EXISTS "ArActive" (
    "userId"    UUID NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
    "slot"      BIGINT NOT NULL,                -- unix minute
    "seconds"   SMALLINT NOT NULL,              -- 1-60
    "area"      TEXT NOT NULL,                  -- lesson | review | reading | quran | other
    "localDate" TEXT NOT NULL,
    PRIMARY KEY ("userId", "slot")
);
CREATE INDEX IF NOT EXISTS "ArActive_user_idx" ON "ArActive"("userId", "localDate");

CREATE TABLE IF NOT EXISTS "ArFeedback" (
    "id"        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "userId"    UUID NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
    "route"     TEXT NOT NULL,
    "ref"       TEXT,
    "text"      TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE "ArContent"        ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ArPref"           ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ArLessonProgress" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ArAttempt"        ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ArRuleProgress"   ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ArWord"           ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ArCard"           ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ArReview"         ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ArSession"        ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ArReading"        ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ArBookmark"       ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ArActivity"       ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ArActive"         ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ArFeedback"       ENABLE ROW LEVEL SECURITY;
