-- Islamic literacy workspace, slice 3 (7 Dec 2026): links between things the
-- reader knows. In this slice: the people involved in a Seerah event. Later:
-- topics, āyāt, hadith, notes. Additive only.
--
-- The target is one canonical text column, "item:<uuid>", "ayah:2:153" or
-- "note:<uuid>", so the unique constraint holds without nullable columns
-- (Postgres treats NULLs as distinct, which lets duplicates through).

CREATE TABLE IF NOT EXISTS "LitLink" (
    "id"          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "workspaceId" UUID NOT NULL REFERENCES "Workspace"("id") ON DELETE CASCADE,
    "fromId"      UUID NOT NULL REFERENCES "LitItem"("id") ON DELETE CASCADE,
    "target"      TEXT NOT NULL,
    "kind"        TEXT NOT NULL,             -- involves | led_to | about | tells | related | equivalent
    "createdAt"   TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LitLink_from_target_kind_key" UNIQUE ("fromId", "target", "kind")
);
CREATE INDEX IF NOT EXISTS "LitLink_target_idx" ON "LitLink"("workspaceId", "target");

ALTER TABLE "LitLink" ENABLE ROW LEVEL SECURITY;
