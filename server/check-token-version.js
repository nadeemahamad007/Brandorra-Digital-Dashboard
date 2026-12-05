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
      token_version,
      pg_typeof(token_version)::text AS postgres_type
    FROM app_users
    WHERE user_id = 3
  `);

  console.table(result.rows.map(row => ({
    user_id: row.user_id,
    token_version: row.token_version,
    javascript_type: typeof row.token_version,
    postgres_type: row.postgres_type
  })));
} catch (error) {
  console.error("Diagnostic failed:", error.message);
} finally {
  await pool.end();
}
