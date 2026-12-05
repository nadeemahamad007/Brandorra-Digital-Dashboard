BEGIN;

ALTER TABLE candidates
  ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS archived_by BIGINT;

INSERT INTO permissions (permission_key, description)
SELECT
  'recruitment.archive',
  'Archive candidates while preserving recruitment records'
WHERE NOT EXISTS (
  SELECT 1 FROM permissions
  WHERE permission_key = 'recruitment.archive'
);

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.role_id, p.permission_id
FROM roles r
CROSS JOIN permissions p
WHERE r.role_name IN ('owner', 'hr')
  AND p.permission_key = 'recruitment.archive'
  AND NOT EXISTS (
    SELECT 1
    FROM role_permissions rp
    WHERE rp.role_id = r.role_id
      AND rp.permission_id = p.permission_id
  );

COMMIT;
