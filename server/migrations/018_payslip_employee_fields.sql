BEGIN;

-- Employee profile fields printed on the statutory-style payslip.
ALTER TABLE employees
  ADD COLUMN IF NOT EXISTS gender VARCHAR(20),
  ADD COLUMN IF NOT EXISTS pan_number VARCHAR(10),
  ADD COLUMN IF NOT EXISTS esic_number VARCHAR(20),
  ADD COLUMN IF NOT EXISTS uan_number VARCHAR(12),
  ADD COLUMN IF NOT EXISTS work_location VARCHAR(150),
  ADD COLUMN IF NOT EXISTS group_joining_date DATE,
  ADD COLUMN IF NOT EXISTS leaving_date DATE;

-- Attendance days captured for the payroll period.
ALTER TABLE payroll_records
  ADD COLUMN IF NOT EXISTS days_worked NUMERIC(5, 2);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_employees_pan_number'
  ) THEN
    ALTER TABLE employees
      ADD CONSTRAINT chk_employees_pan_number
      CHECK (pan_number IS NULL OR pan_number ~ '^[A-Za-z]{5}[0-9]{4}[A-Za-z]$');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_payroll_days_worked'
  ) THEN
    ALTER TABLE payroll_records
      ADD CONSTRAINT chk_payroll_days_worked
      CHECK (days_worked IS NULL OR (days_worked >= 0 AND days_worked <= 31));
  END IF;
END $$;

COMMIT;
