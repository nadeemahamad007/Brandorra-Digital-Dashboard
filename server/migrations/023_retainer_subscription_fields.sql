BEGIN;

-- Type B: richer client subscription / retainer records + renewal history.
-- Owner tools & subscriptions stay in owner_tool_subscriptions (migration 022).

ALTER TABLE retainers
  ADD COLUMN IF NOT EXISTS plan_name VARCHAR(180),
  ADD COLUMN IF NOT EXISTS service_scope TEXT,
  ADD COLUMN IF NOT EXISTS renewal_date DATE,
  ADD COLUMN IF NOT EXISTS auto_renew BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS payment_terms VARCHAR(120),
  ADD COLUMN IF NOT EXISTS account_manager VARCHAR(150),
  ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_retainers_active
ON retainers(archived_at, status, renewal_date);

CREATE TABLE IF NOT EXISTS retainer_history (
  history_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  retainer_id BIGINT NOT NULL
    REFERENCES retainers(retainer_id) ON DELETE CASCADE,
  event_type VARCHAR(30) NOT NULL DEFAULT 'updated',
  old_fee_amount NUMERIC(12, 2),
  new_fee_amount NUMERIC(12, 2),
  old_start_date DATE,
  new_start_date DATE,
  old_end_date DATE,
  new_end_date DATE,
  old_renewal_date DATE,
  new_renewal_date DATE,
  old_status VARCHAR(30),
  new_status VARCHAR(30),
  note TEXT,
  performed_by BIGINT REFERENCES app_users(user_id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_retainer_history_retainer
ON retainer_history(retainer_id, created_at DESC);

COMMIT;
