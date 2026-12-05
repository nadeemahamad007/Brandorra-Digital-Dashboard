
import dotenv from 'dotenv';
import path from 'node:path';
import pg from 'pg';

dotenv.config({
  path: path.resolve('server/.env')
});

const pool = new pg.Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_SSL === 'true'
    ? { rejectUnauthorized: false }
    : false
});

try {
  const result = await pool.query(`
    SELECT
      column_name,
      data_type,
      is_nullable,
      column_default
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'employees'
    ORDER BY ordinal_position
  `);

  console.table(result.rows);

} catch (error) {
  console.error('Employee inspection failed:', error.message);

} finally {
  await pool.end();
}
