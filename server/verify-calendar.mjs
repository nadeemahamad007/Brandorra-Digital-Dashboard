import "dotenv/config";
import pg from "pg";

const pool = new pg.Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_SSL === "true"
    ? { rejectUnauthorized: false }
    : undefined
});

try {
  const columns = await pool.query(`
    SELECT column_name, data_type
    FROM information_schema.columns
    WHERE table_name = 'content_calendar_events'
    ORDER BY ordinal_position
  `);

  const permissions = await pool.query(`
    SELECT r.role_name, p.permission_key
    FROM roles r
    JOIN role_permissions rp ON rp.role_id = r.role_id
    JOIN permissions p ON p.permission_id = rp.permission_id
    WHERE p.permission_key LIKE 'content_calendar.%'
    ORDER BY r.role_name, p.permission_key
  `);

  console.log("\nCONTENT CALENDAR TABLE:");
  console.table(columns.rows);
  console.log("\nCONTENT CALENDAR ROLE PERMISSIONS:");
  console.table(permissions.rows);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
