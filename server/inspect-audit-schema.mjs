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
    SELECT table_name, column_name, data_type
    FROM information_schema.columns
    WHERE table_name ILIKE '%audit%'
    ORDER BY table_name, ordinal_position
  `);
  console.table(r.rows);
} catch (e) {
  console.log(e.message);
} finally {
  await pool.end();
}
