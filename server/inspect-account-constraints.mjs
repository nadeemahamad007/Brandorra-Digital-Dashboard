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
    SELECT c.conrelid::regclass::text AS table_name,
           c.conname AS constraint_name,
           pg_get_constraintdef(c.oid) AS definition
    FROM pg_constraint c
    WHERE c.conrelid IN (
      'app_users'::regclass,
      'employees'::regclass
    )
    ORDER BY c.conrelid::regclass::text, c.conname
  `);
  console.table(r.rows);
} catch (e) {
  console.log("DATABASE ERROR:", e.message);
} finally {
  await pool.end();
}
