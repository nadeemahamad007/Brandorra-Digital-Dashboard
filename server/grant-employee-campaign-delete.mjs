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

try {
  await pool.query(`
    INSERT INTO role_permissions (role_id, permission_id)
    SELECT r.role_id, p.permission_id
    FROM roles r
    CROSS JOIN permissions p
    WHERE r.role_name = 'employee'
      AND p.permission_key = 'campaigns.delete'
    ON CONFLICT (role_id, permission_id) DO NOTHING;
  `);

  const result = await pool.query(`
    SELECT p.permission_key, 'YES' AS assigned
    FROM roles r
    JOIN role_permissions rp ON rp.role_id = r.role_id
    JOIN permissions p ON p.permission_id = rp.permission_id
    WHERE r.role_name = 'employee'
      AND p.permission_key LIKE 'campaigns.%'
    ORDER BY p.permission_key;
  `);

  console.table(result.rows);
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
