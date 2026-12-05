BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM roles WHERE role_name = 'owner'
  ) THEN
    RAISE EXCEPTION 'Required owner role was not found';
  END IF;
END $$;

INSERT INTO permissions (permission_key, description)
SELECT
  'attendance.self_manage',
  'Check in and check out for own attendance record'
WHERE NOT EXISTS (
  SELECT 1
  FROM permissions
  WHERE permission_key = 'attendance.self_manage'
);

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.role_id, p.permission_id
FROM roles r
CROSS JOIN permissions p
WHERE r.role_name IN ('employee', 'hr', 'manager', 'payroll', 'owner')
  AND p.permission_key = 'attendance.self_manage'
  AND NOT EXISTS (
    SELECT 1
    FROM role_permissions rp
    WHERE rp.role_id = r.role_id
      AND rp.permission_id = p.permission_id
  );

COMMIT;
