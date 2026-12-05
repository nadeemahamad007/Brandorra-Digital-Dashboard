import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const pool = new pg.Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_SSL === 'true'
    ? { rejectUnauthorized: true }
    : false
});

const client = await pool.connect();

try {
  await client.query('BEGIN');

  // Create the permission safely and idempotently.
  await client.query(`
    INSERT INTO permissions (permission_key, description)
    VALUES ('leave.request', 'Submit own leave requests')
    ON CONFLICT (permission_key) DO NOTHING
  `);

  // Allow Employee, Manager, HR and Owner to submit their own requests.
  await client.query(`
    INSERT INTO role_permissions (role_id, permission_id)
    SELECT r.role_id, p.permission_id
    FROM roles r
    CROSS JOIN permissions p
    WHERE r.role_name IN ('employee', 'manager', 'hr', 'owner')
      AND p.permission_key = 'leave.request'
    ON CONFLICT (role_id, permission_id) DO NOTHING
  `);

  // Remove leave approval authority from Payroll.
  await client.query(`
    DELETE FROM role_permissions rp
    USING roles r, permissions p
    WHERE rp.role_id = r.role_id
      AND rp.permission_id = p.permission_id
      AND r.role_name = 'payroll'
      AND p.permission_key = 'leave.manage'
  `);

  // Verify the resulting Leave permissions.
  const result = await client.query(`
    SELECT
      r.role_name,
      p.permission_key
    FROM roles r
    CROSS JOIN permissions p
    LEFT JOIN role_permissions rp
      ON rp.role_id = r.role_id
      AND rp.permission_id = p.permission_id
    WHERE p.permission_key IN (
      'leave.view',
      'leave.manage',
      'leave.request'
    )
      AND rp.role_id IS NOT NULL
    ORDER BY r.role_name, p.permission_key
  `);

  const expected = {
    employee: ['leave.request', 'leave.view'],
    manager: ['leave.manage', 'leave.request', 'leave.view'],
    hr: ['leave.manage', 'leave.request', 'leave.view'],
    owner: ['leave.manage', 'leave.request', 'leave.view'],
    payroll: ['leave.view']
  };

  const actual = {};
  for (const row of result.rows) {
    actual[row.role_name] ??= [];
    actual[row.role_name].push(row.permission_key);
  }

  for (const [role, permissions] of Object.entries(expected)) {
    const found = actual[role] || [];
    if (
      permissions.length !== found.length ||
      !permissions.every(permission => found.includes(permission))
    ) {
      throw new Error(`RBAC verification failed for role: ${role}`);
    }
  }

  await client.query('COMMIT');

  console.log('\nRBAC update committed successfully.\n');
  console.table(result.rows);
} catch (error) {
  await client.query('ROLLBACK');
  console.error('RBAC update rolled back:', error.message);
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}

