import "dotenv/config";
import pg from "pg";

const pool = new pg.Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_SSL === "true"
});

const client = await pool.connect();

try {
  await client.query("BEGIN");

  const result = await client.query(`
    WITH target_roles AS (
      SELECT role_id
      FROM roles
      WHERE role_name IN (
        'owner', 'finance', 'payroll',
        'hr', 'manager', 'employee'
      )
    ),
    target_permissions AS (
      SELECT permission_id
      FROM permissions
      WHERE permission_key IN (
        'projects.view', 'projects.create', 'projects.edit',
        'campaigns.view', 'campaigns.create', 'campaigns.edit'
      )
    )
    INSERT INTO role_permissions (role_id, permission_id)
    SELECT tr.role_id, tp.permission_id
    FROM target_roles tr
    CROSS JOIN target_permissions tp
    ON CONFLICT (role_id, permission_id) DO NOTHING
    RETURNING role_id, permission_id
  `);

  const counts = await client.query(`
    SELECT
      (SELECT COUNT(*) FROM roles
       WHERE role_name IN (
         'owner', 'finance', 'payroll',
         'hr', 'manager', 'employee'
       )) AS role_count,
      (SELECT COUNT(*) FROM permissions
       WHERE permission_key IN (
         'projects.view', 'projects.create', 'projects.edit',
         'campaigns.view', 'campaigns.create', 'campaigns.edit'
       )) AS permission_count
  `);

  if (
    Number(counts.rows[0].role_count) !== 6 ||
    Number(counts.rows[0].permission_count) !== 6
  ) {
    throw new Error("Expected roles or permissions are missing.");
  }

  await client.query("COMMIT");

  console.log("SUCCESS: Missing permissions added.");
  console.log("New assignments:", result.rowCount);
  console.log("No delete permissions were added.");
} catch (error) {
  await client.query("ROLLBACK");
  console.error("FAILED — transaction rolled back:", error.message);
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}
