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

  const role = await client.query(
    "SELECT role_id FROM roles WHERE role_name = $1",
    ["employee"]
  );

  if (role.rowCount !== 1) {
    throw new Error("Employee role not found.");
  }

  const permissions = await client.query(
    `SELECT permission_id, permission_key
     FROM permissions
     WHERE permission_key IN ('tasks.create', 'tasks.edit')`
  );

  if (permissions.rowCount !== 2) {
    throw new Error("Required task permissions are missing from permissions table.");
  }

  for (const permission of permissions.rows) {
    await client.query(
      `INSERT INTO role_permissions (role_id, permission_id)
       VALUES ($1, $2)
       ON CONFLICT (role_id, permission_id) DO NOTHING`,
      [role.rows[0].role_id, permission.permission_id]
    );
  }

  const verification = await client.query(
    `SELECT p.permission_key,
            CASE WHEN rp.role_id IS NULL THEN 'NO' ELSE 'YES' END AS assigned
     FROM permissions p
     LEFT JOIN role_permissions rp
       ON rp.permission_id = p.permission_id
       AND rp.role_id = $1
     WHERE p.permission_key IN (
       'tasks.view', 'tasks.create', 'tasks.edit', 'tasks.delete'
     )
     ORDER BY p.permission_key`,
    [role.rows[0].role_id]
  );

  const actual = Object.fromEntries(
    verification.rows.map(row => [row.permission_key, row.assigned])
  );

  if (
    actual["tasks.view"] !== "YES" ||
    actual["tasks.create"] !== "YES" ||
    actual["tasks.edit"] !== "YES" ||
    actual["tasks.delete"] !== "NO"
  ) {
    throw new Error("Permission verification failed. Transaction rolled back.");
  }

  await client.query("COMMIT");

  console.log("SUCCESS: Employee task permissions updated.");
  console.table(verification.rows);
} catch (error) {
  await client.query("ROLLBACK");
  console.error("FAILED:", error.message);
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}
