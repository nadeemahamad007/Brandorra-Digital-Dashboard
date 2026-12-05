BEGIN;

ALTER TABLE resumes
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS deleted_by BIGINT REFERENCES app_users(user_id),
  ADD COLUMN IF NOT EXISTS deleted_with_candidate BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_resumes_deleted_at
  ON resumes (deleted_at)
  WHERE deleted_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_resumes_candidate_active
  ON resumes (candidate_id, is_current)
  WHERE deleted_at IS NULL;

COMMIT;
