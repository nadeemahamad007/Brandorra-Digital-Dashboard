BEGIN;

-- Bank account details captured by an admin when a payroll record is created.
-- Stored on the payroll record so each payroll run keeps the account snapshot
-- that was used for payment. These columns are only exposed through
-- payroll.manage / payroll.view endpoints, never to employee self-service.
ALTER TABLE payroll_records
  ADD COLUMN IF NOT EXISTS bank_account_holder_name VARCHAR(150),
  ADD COLUMN IF NOT EXISTS bank_name VARCHAR(150),
  ADD COLUMN IF NOT EXISTS bank_account_number VARCHAR(34),
  ADD COLUMN IF NOT EXISTS bank_ifsc_code VARCHAR(20),
  ADD COLUMN IF NOT EXISTS bank_branch VARCHAR(150);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_payroll_bank_account_number'
  ) THEN
    ALTER TABLE payroll_records
      ADD CONSTRAINT chk_payroll_bank_account_number
      CHECK (bank_account_number IS NULL OR bank_account_number ~ '^[0-9]{6,34}$');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_payroll_bank_ifsc_code'
  ) THEN
    ALTER TABLE payroll_records
      ADD CONSTRAINT chk_payroll_bank_ifsc_code
      CHECK (bank_ifsc_code IS NULL OR bank_ifsc_code ~ '^[A-Za-z]{4}0[A-Za-z0-9]{6}$');
  END IF;
END $$;

COMMIT;
