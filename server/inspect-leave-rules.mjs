import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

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
      conname AS constraint_name,
      pg_get_constraintdef(oid) AS rule
    FROM pg_constraint
    WHERE conrelid = 'public.leave_requests'::regclass
      AND contype = 'c'
    ORDER BY conname
  `);

  console.log('\nLeave Management Validation Rules:\n');
  console.table(result.rows);
} catch (error) {
  console.error('Inspection failed:', error.message);
} finally {
  await pool.end();
}
