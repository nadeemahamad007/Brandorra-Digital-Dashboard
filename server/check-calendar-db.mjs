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
  const result = await pool.query(
    "SELECT to_regclass($1) AS clients, to_regclass($2) AS projects, to_regclass($3) AS app_users, to_regclass($4) AS calendar",
    ["public.clients", "public.projects", "public.app_users", "public.content_calendar_events"]
  );
  console.table(result.rows);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
