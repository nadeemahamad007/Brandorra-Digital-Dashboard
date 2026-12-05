import "dotenv/config";
import pg from "pg";

const { Pool } = pg;

const pool = new Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_SSL === "true"
    ? { rejectUnauthorized: true }
    : false,
});

try {
  const result = await pool.query(
    `SELECT
       u.user_id,
       u.email,
       u.is_active,
       e.employee_id,
       e.work_email,
       e.employment_status
     FROM app_users u
     LEFT JOIN employees e ON e.user_id = u.user_id
     WHERE lower(u.email) = $1`,
    ["test.employee@example.com"]
  );

  console.table(result.rows);
} catch (error) {
  console.error("Database check failed:", error.message);
} finally {
  await pool.end();
}
