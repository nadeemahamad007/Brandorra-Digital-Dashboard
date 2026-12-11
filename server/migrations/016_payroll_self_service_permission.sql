BEGIN;

-- Employee self-service payroll access.
-- Every staff member must be able to view their own payslips without being
-- granted the broader payroll.view / payroll.manage permissions.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM roles WHERE role_name = 'owner'
  ) THEN
    RAISE EXCEPTION 'Required owner role was not found';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM roles WHERE role_name = 'employee'
  ) THEN
    RAISE EXCEPTION 'Required employee role was not found';
  END IF;
END $$;

INSERT INTO permissions (permission_key, description)
SELECT
  'payroll.own_payslip',
  'View and download own payslips'
WHERE NOT EXISTS (
  SELECT 1
  FROM permissions
  WHERE permission_key = 'payroll.own_payslip'
);

-- Grant self-service payslip access to staff roles. This permission is always
-- scoped to the logged-in user's own employee record by the API.
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.role_id, p.permission_id
FROM roles r
CROSS JOIN permissions p
WHERE r.role_name IN ('employee', 'hr', 'manager', 'payroll', 'finance')
  AND p.permission_key = 'payroll.own_payslip'
  AND NOT EXISTS (
    SELECT 1
    FROM role_permissions rp
    WHERE rp.role_id = r.role_id
      AND rp.permission_id = p.permission_id
  );

COMMIT;
