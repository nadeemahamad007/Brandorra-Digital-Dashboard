
import dotenv from 'dotenv';
import pg from 'pg';
import { fileURLToPath } from 'node:url';

dotenv.config({
  path: fileURLToPath(new URL('./.env', import.meta.url)),
});

const pool = new pg.Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_SSL === 'true'
    ? { rejectUnauthorized: false }
    : false,
});

try {
  const constraints = await pool.query(`
    SELECT
      conname AS constraint_name,
      contype AS constraint_type,
      pg_get_constraintdef(oid) AS definition
    FROM pg_constraint
    WHERE conrelid = 'public.payroll_records'::regclass
    ORDER BY conname
  `);

  console.log('Payroll Constraint Definitions:');
  console.table(constraints.rows);

  const identity = await pool.query(`
    SELECT
      column_name,
      is_identity,
      identity_generation,
      column_default
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'payroll_records'
      AND column_name = 'payroll_id'
  `);

  console.log('Payroll ID Generation:');
  console.table(identity.rows);

} catch (error) {
  console.error('Inspection failed:', error.message);
} finally {
  await pool.end();
}
