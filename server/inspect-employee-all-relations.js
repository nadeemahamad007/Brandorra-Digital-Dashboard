import dotenv from 'dotenv';
import pg from 'pg';

dotenv.config({ path: 'server/.env' });

const pool = new pg.Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_SSL === 'true'
    ? { rejectUnauthorized: true }
    : false
});

try {
  const result = await pool.query(`
    SELECT
      conrelid::regclass AS table_name,
      confrelid::regclass AS referenced_table,
      conname AS constraint_name,
      pg_get_constraintdef(oid) AS definition
    FROM pg_constraint
    WHERE contype = 'f'
      AND (
        conrelid = 'employees'::regclass
        OR confrelid = 'employees'::regclass
      )
    ORDER BY conrelid::regclass::text;
  `);

  console.table(result.rows);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
