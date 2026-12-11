BEGIN;

-- Owner-only console: hiring, messaging and growth channel workspaces.

CREATE TABLE IF NOT EXISTS owner_integrations (
  integration_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  provider VARCHAR(40) NOT NULL UNIQUE,
  account_name VARCHAR(180),
  external_id VARCHAR(180),
  status VARCHAR(30) NOT NULL DEFAULT 'not_connected',
  config JSONB NOT NULL DEFAULT '{}'::jsonb,
  connected_by BIGINT REFERENCES app_users(user_id) ON DELETE SET NULL,
  connected_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO owner_integrations (provider, status)
VALUES
  ('workindia', 'not_connected'),
  ('whatsapp', 'not_connected'),
  ('instagram', 'not_connected'),
  ('facebook', 'not_connected'),
  ('google_sheets', 'not_connected')
ON CONFLICT (provider) DO NOTHING;

CREATE TABLE IF NOT EXISTS owner_requisitions (
  requisition_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title VARCHAR(180) NOT NULL,
  department VARCHAR(120),
  location VARCHAR(150),
  employment_type VARCHAR(40) NOT NULL DEFAULT 'full_time',
  openings INTEGER NOT NULL DEFAULT 1 CHECK (openings > 0),
  budget_min NUMERIC(12, 2),
  budget_max NUMERIC(12, 2),
  spend_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  hires_count INTEGER NOT NULL DEFAULT 0,
  priority VARCHAR(20) NOT NULL DEFAULT 'medium',
  status VARCHAR(30) NOT NULL DEFAULT 'open',
  source VARCHAR(60) NOT NULL DEFAULT 'WorkIndia',
  job_link TEXT,
  description TEXT,
  created_by BIGINT REFERENCES app_users(user_id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_owner_requisitions_status
ON owner_requisitions(status, created_at DESC);

CREATE TABLE IF NOT EXISTS owner_whatsapp_templates (
  template_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  category VARCHAR(40) NOT NULL DEFAULT 'utility',
  language VARCHAR(20) NOT NULL DEFAULT 'en',
  header_text VARCHAR(180),
  body TEXT NOT NULL,
  footer_text VARCHAR(180),
  variables TEXT,
  status VARCHAR(30) NOT NULL DEFAULT 'draft',
  created_by BIGINT REFERENCES app_users(user_id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO owner_whatsapp_templates
  (name, category, language, header_text, body, footer_text, variables, status)
SELECT * FROM (VALUES
  ('Interview Invitation', 'utility', 'en',
   'Interview scheduled',
   'Hi {{1}}, your interview for {{2}} is scheduled on {{3}} at {{4}}. Reply YES to confirm or NO to reschedule.',
   'Brandorra Digital', '1=Name, 2=Role, 3=Date, 4=Time', 'draft'),
  ('Offer Update', 'utility', 'en',
   'Offer from Brandorra',
   'Hi {{1}}, we are pleased to share your offer for {{2}}. Please review it by {{3}} and reply with your decision.',
   'Brandorra Digital', '1=Name, 2=Role, 3=Deadline', 'draft'),
  ('Shift Reminder', 'utility', 'en',
   'Shift reminder',
   'Hi {{1}}, your {{2}} shift starts at {{3}} on {{4}}. Please reach the office 10 minutes early.',
   'Brandorra Digital', '1=Name, 2=Shift, 3=Time, 4=Date', 'draft')
) AS seed
WHERE NOT EXISTS (SELECT 1 FROM owner_whatsapp_templates);

CREATE TABLE IF NOT EXISTS owner_whatsapp_broadcasts (
  broadcast_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  template_id BIGINT REFERENCES owner_whatsapp_templates(template_id) ON DELETE SET NULL,
  audience VARCHAR(150),
  audience_size INTEGER NOT NULL DEFAULT 0,
  scheduled_at TIMESTAMPTZ,
  status VARCHAR(30) NOT NULL DEFAULT 'draft',
  sent_count INTEGER NOT NULL DEFAULT 0,
  failed_count INTEGER NOT NULL DEFAULT 0,
  created_by BIGINT REFERENCES app_users(user_id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS owner_instagram_assignments (
  assignment_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  influencer_id BIGINT NOT NULL REFERENCES influencers(influencer_id) ON DELETE CASCADE,
  campaign_id BIGINT REFERENCES campaigns(campaign_id) ON DELETE SET NULL,
  deliverable VARCHAR(180) NOT NULL,
  due_date DATE,
  fee_amount NUMERIC(12, 2),
  status VARCHAR(30) NOT NULL DEFAULT 'assigned',
  notes TEXT,
  created_by BIGINT REFERENCES app_users(user_id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_owner_ig_assignments_status
ON owner_instagram_assignments(status, due_date);

CREATE TABLE IF NOT EXISTS owner_facebook_leads (
  lead_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  campaign_name VARCHAR(180),
  form_name VARCHAR(150),
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(254),
  phone VARCHAR(40),
  city VARCHAR(120),
  status VARCHAR(30) NOT NULL DEFAULT 'new',
  notes TEXT,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_owner_fb_leads_status
ON owner_facebook_leads(status, received_at DESC);

CREATE TABLE IF NOT EXISTS owner_sheet_connections (
  sheet_connection_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  spreadsheet_id VARCHAR(180) NOT NULL,
  sheet_name VARCHAR(150) NOT NULL DEFAULT 'Sheet1',
  target_entity VARCHAR(40) NOT NULL DEFAULT 'candidates',
  mapping JSONB NOT NULL DEFAULT '{}'::jsonb,
  sync_frequency VARCHAR(30) NOT NULL DEFAULT 'manual',
  status VARCHAR(30) NOT NULL DEFAULT 'paused',
  last_synced_at TIMESTAMPTZ,
  last_sync_rows INTEGER NOT NULL DEFAULT 0,
  created_by BIGINT REFERENCES app_users(user_id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS owner_sheet_sync_logs (
  sync_log_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  sheet_connection_id BIGINT NOT NULL
    REFERENCES owner_sheet_connections(sheet_connection_id) ON DELETE CASCADE,
  status VARCHAR(30) NOT NULL DEFAULT 'queued',
  rows_synced INTEGER NOT NULL DEFAULT 0,
  message TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_owner_sheet_sync_logs_connection
ON owner_sheet_sync_logs(sheet_connection_id, started_at DESC);

COMMIT;
