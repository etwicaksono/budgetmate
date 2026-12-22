-- Migration: Add RefreshSession table
--
-- Auth scope backlog #4/#7: refresh tokens are no longer stateless. Only the
-- SHA-256 hash of each refresh token is stored, so the token can be rotated on
-- every refresh and revoked on logout, replay, or reuse detection.
--
-- NOTE: this migration is prepared but must be applied by the project owner
-- (e.g. `prisma migrate deploy`) before the cookie-based auth can be used.
-- Existing sessions issued before this migration are not migrated: refresh
-- tokens without a persisted session are rejected and users must log in again.

CREATE TABLE IF NOT EXISTS "RefreshSession" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "family_id" TEXT NOT NULL,
    "jti" TEXT NOT NULL,
    "token_hash" VARCHAR(64) NOT NULL,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "revoked_at" TIMESTAMPTZ,
    "replaced_by_jti" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RefreshSession_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "RefreshSession_jti_key"
    ON "RefreshSession"("jti");

CREATE UNIQUE INDEX IF NOT EXISTS "RefreshSession_token_hash_key"
    ON "RefreshSession"("token_hash");

CREATE INDEX IF NOT EXISTS "RefreshSession_user_id_family_id_revoked_at_idx"
    ON "RefreshSession"("user_id", "family_id", "revoked_at");

CREATE INDEX IF NOT EXISTS "RefreshSession_expires_at_idx"
    ON "RefreshSession"("expires_at");

ALTER TABLE "RefreshSession"
    ADD CONSTRAINT "RefreshSession_user_id_fkey" FOREIGN KEY ("user_id")
    REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
