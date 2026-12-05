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
  const result = await pool.query(`
    SELECT
      user_id,
      email,
      is_active,
      token_version,
      must_change_password,
      password_changed_at,
      last_login_at
    FROM app_users
    WHERE user_id = 3
  `);

  console.table(result.rows);
} catch (error) {
  console.error("Status check failed:", error.message);
} finally {
  await pool.end();
}
