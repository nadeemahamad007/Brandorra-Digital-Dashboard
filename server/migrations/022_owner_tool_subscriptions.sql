BEGIN;

-- Owner-only Tools & Subscriptions tracker (Type A: tools Brandorra pays for).
-- Client subscriptions/retainers live separately in the retainers module.

CREATE TABLE IF NOT EXISTS owner_tool_subscriptions (
  tool_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name VARCHAR(180) NOT NULL,
  category VARCHAR(40) NOT NULL DEFAULT 'Other',
  vendor VARCHAR(180),
  plan_name VARCHAR(180),
  status VARCHAR(30) NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'trial', 'paused', 'expired', 'cancelled')),
  start_date DATE,
  next_renewal_date DATE,
  billing_cycle VARCHAR(30) NOT NULL DEFAULT 'monthly'
    CHECK (billing_cycle IN ('monthly', 'quarterly', 'half_yearly', 'yearly', 'one_time')),
  amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (amount >= 0),
  currency VARCHAR(3) NOT NULL DEFAULT 'INR',

  -- Renewal controls
  auto_renew BOOLEAN NOT NULL DEFAULT TRUE,
  auto_renew_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  reminder_days INTEGER NOT NULL DEFAULT 7 CHECK (reminder_days IN (3, 5, 7)),
  reminder_channels TEXT[] NOT NULL DEFAULT ARRAY['in_app']::text[],
  renewal_owner VARCHAR(150),
  cancellation_notes TEXT,
  cancellation_steps TEXT,

  -- Login & security (password is stored encrypted; never returned in lists/exports)
  login_id VARCHAR(255),
  password_encrypted TEXT,
  login_url TEXT,
  account_email VARCHAR(254),
  recovery_phone VARCHAR(40),
  two_factor_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  recovery_code_location VARCHAR(255),
  password_last_changed DATE,

  -- Usage / value tracking
  team VARCHAR(150),
  seats INTEGER CHECK (seats IS NULL OR seats >= 0),
  last_used_date DATE,
  usage_status VARCHAR(30) NOT NULL DEFAULT 'active'
    CHECK (usage_status IN ('active', 'rarely', 'unused')),
  purpose VARCHAR(500),
  cancel_decision_note TEXT,
  cheaper_alternative VARCHAR(300),
  notes TEXT,

  -- Archive instead of hard delete
  archived_at TIMESTAMPTZ,
  archived_by BIGINT REFERENCES app_users(user_id) ON DELETE SET NULL,
  created_by BIGINT REFERENCES app_users(user_id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_owner_tools_active
ON owner_tool_subscriptions(archived_at, status, next_renewal_date);

CREATE INDEX IF NOT EXISTS idx_owner_tools_category
ON owner_tool_subscriptions(category, archived_at);

-- Renewal / change history keeps old amount, dates and status forever.
CREATE TABLE IF NOT EXISTS owner_tool_renewal_history (
  history_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tool_id BIGINT NOT NULL
    REFERENCES owner_tool_subscriptions(tool_id) ON DELETE CASCADE,
  event_type VARCHAR(30) NOT NULL DEFAULT 'updated',
  old_amount NUMERIC(12, 2),
  new_amount NUMERIC(12, 2),
  old_renewal_date DATE,
  new_renewal_date DATE,
  old_status VARCHAR(30),
  new_status VARCHAR(30),
  note TEXT,
  performed_by BIGINT REFERENCES app_users(user_id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_owner_tool_history_tool
ON owner_tool_renewal_history(tool_id, created_at DESC);

-- Internal employees who use each tool.
CREATE TABLE IF NOT EXISTS owner_tool_subscription_access (
  access_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tool_id BIGINT NOT NULL
    REFERENCES owner_tool_subscriptions(tool_id) ON DELETE CASCADE,
  employee_id BIGINT REFERENCES employees(employee_id) ON DELETE SET NULL,
  person_name VARCHAR(180) NOT NULL,
  person_email VARCHAR(254),
  role_or_team VARCHAR(150),
  created_by BIGINT REFERENCES app_users(user_id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_owner_tool_access_tool
ON owner_tool_subscription_access(tool_id, created_at);

-- Every password reveal/copy is audited. Passwords themselves are never logged.
CREATE TABLE IF NOT EXISTS owner_tool_credential_audit (
  audit_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tool_id BIGINT NOT NULL
    REFERENCES owner_tool_subscriptions(tool_id) ON DELETE CASCADE,
  actor_user_id BIGINT REFERENCES app_users(user_id) ON DELETE SET NULL,
  actor_name VARCHAR(180),
  action VARCHAR(30) NOT NULL CHECK (action IN ('reveal', 'copy')),
  ip_address VARCHAR(100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_owner_tool_cred_audit_tool
ON owner_tool_credential_audit(tool_id, created_at DESC);

COMMIT;
