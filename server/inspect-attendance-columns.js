import dotenv from 'dotenv';
import pg from 'pg';

dotenv.config({
  path: new URL('./.env', import.meta.url),
});

const pool = new pg.Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_SSL === 'true'
    ? { rejectUnauthorized: true }
    : false,
});

try {
  const result = await pool.query(`
    SELECT
      column_name,
      is_identity,
      identity_generation,
      column_default
    FROM information_schema.columns
    WHERE table_name = 'attendance'
      AND column_name = 'attendance_id';
  `);

  console.table(result.rows);
} catch (error) {
  console.error('Inspection failed:', error.message);
} finally {
  await pool.end();
}