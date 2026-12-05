import "dotenv/config";
import pg from "pg";

const pool = new pg.Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_SSL === "true"
    ? { rejectUnauthorized: false }
    : false
});

try {
  const result = await pool.query(`
    SELECT
      r.role_name,
      p.permission_key
    FROM role_permissions rp
    JOIN roles r ON r.role_id = rp.role_id
    JOIN permissions p ON p.permission_id = rp.permission_id
    WHERE p.permission_key LIKE 'employees.%'
       OR p.permission_key LIKE 'leave.%'
    ORDER BY r.role_name, p.permission_key
  `);

  console.log("EMPLOYEE AND LEAVE ROLE PERMISSIONS:");
  console.table(result.rows);
} catch (error) {
  console.error("Database error:", error.message);
} finally {
  await pool.end();
}
