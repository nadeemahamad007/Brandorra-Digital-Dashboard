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
  const result = await pool.query(`
    SELECT
      r.role_name,
      p.permission_key,
      CASE WHEN rp.role_id IS NULL THEN 'NO' ELSE 'YES' END AS assigned
    FROM roles r
    CROSS JOIN permissions p
    LEFT JOIN role_permissions rp
      ON rp.role_id = r.role_id
     AND rp.permission_id = p.permission_id
    WHERE p.permission_key IN (
      'projects.view', 'projects.create',
      'projects.edit', 'projects.delete',
      'campaigns.view', 'campaigns.create',
      'campaigns.edit', 'campaigns.delete'
    )
    ORDER BY r.role_id, p.permission_key
  `);

  console.table(result.rows);
} catch (error) {
  console.log("QUERY ERROR:", error.message);
} finally {
  await pool.end();
}
