BEGIN;

-- Money, payment, relationship and Google Sheet import history for influencers.

ALTER TABLE influencers
  ADD COLUMN IF NOT EXISTS management_model varchar(20) NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS monthly_fee numeric(12,2),
  ADD COLUMN IF NOT EXISTS commission_rate numeric(5,2),
  ADD COLUMN IF NOT EXISTS setup_fee numeric(12,2),
  ADD COLUMN IF NOT EXISTS billing_cycle varchar(20) NOT NULL DEFAULT 'monthly',
  ADD COLUMN IF NOT EXISTS contract_start date,
  ADD COLUMN IF NOT EXISTS contract_end date,
  ADD COLUMN IF NOT EXISTS next_invoice_date date,
  ADD COLUMN IF NOT EXISTS auto_renew boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS currency varchar(3) NOT NULL DEFAULT 'INR',
  ADD COLUMN IF NOT EXISTS payment_status varchar(20) NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS amount_received numeric(12,2),
  ADD COLUMN IF NOT EXISTS last_payment_date date,
  ADD COLUMN IF NOT EXISTS payment_mode varchar(30),
  ADD COLUMN IF NOT EXISTS invoice_number varchar(80),
  ADD COLUMN IF NOT EXISTS payer_name varchar(160),
  ADD COLUMN IF NOT EXISTS account_manager varchar(120),
  ADD COLUMN IF NOT EXISTS reliability_rating smallint,
  ADD COLUMN IF NOT EXISTS next_follow_up date,
  ADD COLUMN IF NOT EXISTS tags text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'influencers_management_model_check'
  ) THEN
    ALTER TABLE influencers
      ADD CONSTRAINT influencers_management_model_check
      CHECK (management_model IN ('none', 'retainer', 'commission', 'hybrid', 'per_service'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'influencers_billing_cycle_check'
  ) THEN
    ALTER TABLE influencers
      ADD CONSTRAINT influencers_billing_cycle_check
      CHECK (billing_cycle IN ('monthly', 'quarterly', 'half_yearly', 'yearly', 'one_time'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'influencers_payment_status_check'
  ) THEN
    ALTER TABLE influencers
      ADD CONSTRAINT influencers_payment_status_check
      CHECK (payment_status IN ('pending', 'paid', 'partial', 'overdue', 'waived'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'influencers_currency_check'
  ) THEN
    ALTER TABLE influencers
      ADD CONSTRAINT influencers_currency_check
      CHECK (currency ~ '^[A-Z]{3}$');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'influencers_monthly_fee_check'
  ) THEN
    ALTER TABLE influencers
      ADD CONSTRAINT influencers_monthly_fee_check
      CHECK (monthly_fee IS NULL OR monthly_fee >= 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'influencers_commission_rate_check'
  ) THEN
    ALTER TABLE influencers
      ADD CONSTRAINT influencers_commission_rate_check
      CHECK (commission_rate IS NULL OR (commission_rate >= 0 AND commission_rate <= 100));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'influencers_setup_fee_check'
  ) THEN
    ALTER TABLE influencers
      ADD CONSTRAINT influencers_setup_fee_check
      CHECK (setup_fee IS NULL OR setup_fee >= 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'influencers_amount_received_check'
  ) THEN
    ALTER TABLE influencers
      ADD CONSTRAINT influencers_amount_received_check
      CHECK (amount_received IS NULL OR amount_received >= 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'influencers_reliability_rating_check'
  ) THEN
    ALTER TABLE influencers
      ADD CONSTRAINT influencers_reliability_rating_check
      CHECK (reliability_rating IS NULL OR (reliability_rating >= 1 AND reliability_rating <= 5));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_influencers_email_lower
  ON influencers (lower(email));

CREATE INDEX IF NOT EXISTS idx_influencers_payment_status
  ON influencers (payment_status);

CREATE TABLE IF NOT EXISTS influencer_import_history (
  import_id bigserial PRIMARY KEY,
  actor_user_id bigint,
  source varchar(20) NOT NULL DEFAULT 'csv_paste',
  source_ref text,
  mode varchar(20) NOT NULL DEFAULT 'upsert',
  total_rows integer NOT NULL DEFAULT 0,
  created_count integer NOT NULL DEFAULT 0,
  updated_count integer NOT NULL DEFAULT 0,
  skipped_count integer NOT NULL DEFAULT 0,
  error_count integer NOT NULL DEFAULT 0,
  error_details jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_influencer_import_history_created
  ON influencer_import_history (created_at DESC);

COMMIT;
