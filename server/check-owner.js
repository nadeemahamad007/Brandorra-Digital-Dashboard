
import "dotenv/config";
import pg from "pg";

const pool = new pg.Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD
});

try {
  const result = await pool.query(`
    SELECT
      u.user_id,
      u.email,
      u.is_active,
      u.must_change_password,
      r.role_name
    FROM app_users u
    LEFT JOIN user_roles ur ON ur.user_id = u.user_id
    LEFT JOIN roles r ON r.role_id = ur.role_id
    ORDER BY u.email, r.role_name
  `);

  console.table(result.rows);
} catch (error) {
  console.error("Inspection failed:", error.message);
} finally {
  await pool.end();
}
