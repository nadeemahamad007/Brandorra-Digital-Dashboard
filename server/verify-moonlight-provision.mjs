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
  const r = await pool.query(`
    SELECT
      e.employee_id,
      e.full_name,
      e.work_email,
      e.user_id,
      u.email AS login_email,
      u.is_active,
      u.must_change_password,
      r.role_name
    FROM employees e
    LEFT JOIN app_users u ON u.user_id = e.user_id
    LEFT JOIN user_roles ur ON ur.user_id = u.user_id
    LEFT JOIN roles r ON r.role_id = ur.role_id
    WHERE e.employee_id IN (9, 20)
    ORDER BY e.employee_id
  `);
  console.table(r.rows);
} catch (e) {
  console.log("VERIFICATION ERROR:", e.message);
} finally {
  await pool.end();
}
