BEGIN;

-- Bank master stored on the employee profile. Payroll forms pre-fill from here
-- and each payroll run still keeps its own snapshot for the payslip.
ALTER TABLE employees
  ADD COLUMN IF NOT EXISTS bank_account_holder_name VARCHAR(150),
  ADD COLUMN IF NOT EXISTS bank_name VARCHAR(150),
  ADD COLUMN IF NOT EXISTS bank_account_number VARCHAR(34),
  ADD COLUMN IF NOT EXISTS bank_ifsc_code VARCHAR(20),
  ADD COLUMN IF NOT EXISTS bank_branch VARCHAR(150);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_employees_bank_account_number'
  ) THEN
    ALTER TABLE employees
      ADD CONSTRAINT chk_employees_bank_account_number
      CHECK (bank_account_number IS NULL OR bank_account_number ~ '^[0-9]{6,34}$');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_employees_bank_ifsc_code'
  ) THEN
    ALTER TABLE employees
      ADD CONSTRAINT chk_employees_bank_ifsc_code
      CHECK (bank_ifsc_code IS NULL OR bank_ifsc_code ~ '^[A-Za-z]{4}0[A-Za-z0-9]{6}$');
  END IF;
END $$;

COMMIT;
