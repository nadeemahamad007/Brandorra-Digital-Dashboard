BEGIN;

ALTER TABLE app_users
  ADD COLUMN IF NOT EXISTS token_version INTEGER NOT NULL DEFAULT 0;

ALTER TABLE app_users
  ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMPTZ;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'app_users_token_version_nonnegative'
  ) THEN
    ALTER TABLE app_users
      ADD CONSTRAINT app_users_token_version_nonnegative
      CHECK (token_version >= 0);
  END IF;
END $$;

COMMIT;