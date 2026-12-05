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
  const columns = await pool.query(`
    SELECT column_name, data_type, is_nullable, column_default
    FROM information_schema.columns
    WHERE table_name = 'role_permissions'
    ORDER BY ordinal_position
  `);

  const constraints = await pool.query(`
    SELECT conname, pg_get_constraintdef(oid) AS definition
    FROM pg_constraint
    WHERE conrelid = 'role_permissions'::regclass
    ORDER BY conname
  `);

  console.log("ROLE_PERMISSIONS COLUMNS:");
  console.table(columns.rows);
  console.log("ROLE_PERMISSIONS CONSTRAINTS:");
  console.table(constraints.rows);
} catch (e) {
  console.log("DATABASE ERROR:", e.message);
} finally {
  await pool.end();
}
