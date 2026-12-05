import dotenv from 'dotenv';
import pg from 'pg';

dotenv.config();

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
    SELECT employee_id, user_id, employment_status
    FROM employees
    WHERE employee_id = 1;
  `);

  console.table(result.rows);
} catch (error) {
  console.error('Inspection failed:', error.message);
} finally {
  await pool.end();
}