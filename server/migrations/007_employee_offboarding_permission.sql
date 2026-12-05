BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM roles WHERE role_name = 'owner'
  ) THEN
    RAISE EXCEPTION 'Required owner role was not found';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM roles WHERE role_name = 'hr'
  ) THEN
    RAISE EXCEPTION 'Required HR role was not found';
  END IF;
END $$;

INSERT INTO permissions (permission_key, description)
SELECT 'employees.offboard', 'Offboard employees and revoke account access'
WHERE NOT EXISTS (
  SELECT 1 FROM permissions
  WHERE permission_key = 'employees.offboard'
);

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.role_id, p.permission_id
FROM roles r
CROSS JOIN permissions p
WHERE r.role_name IN ('owner', 'hr')
  AND p.permission_key = 'employees.offboard'
  AND NOT EXISTS (
    SELECT 1
    FROM role_permissions rp
    WHERE rp.role_id = r.role_id
      AND rp.permission_id = p.permission_id
  );

COMMIT;
