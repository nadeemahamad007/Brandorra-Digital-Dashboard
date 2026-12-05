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
SELECT v.permission_key, v.description
FROM (
  VALUES
    ('retainers.view',   'View retainer agreements and fees'),
    ('retainers.create', 'Create retainer agreements'),
    ('retainers.edit',   'Edit retainer agreements'),
    ('retainers.delete', 'Delete retainer agreements')
) AS v(permission_key, description)
WHERE NOT EXISTS (
  SELECT 1
  FROM permissions p
  WHERE p.permission_key = v.permission_key
);

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.role_id, p.permission_id
FROM roles r
CROSS JOIN permissions p
WHERE r.role_name = 'owner'
  AND p.permission_key IN (
    'retainers.view',
    'retainers.create',
    'retainers.edit',
    'retainers.delete'
  )
  AND NOT EXISTS (
    SELECT 1
    FROM role_permissions rp
    WHERE rp.role_id = r.role_id
      AND rp.permission_id = p.permission_id
  );

COMMIT;
