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
    SELECT
      attendance_id,
      employee_id,
      attendance_date,
      check_in,
      check_out,
      attendance_status
    FROM attendance
    WHERE employee_id = 1
      AND check_in IS NOT NULL
      AND check_out IS NULL
    ORDER BY attendance_date DESC;
  `);

  console.table(result.rows);
  console.log('Open attendance records:', result.rowCount);
} catch (error) {
  console.error('Inspection failed:', error.message);
} finally {
  await pool.end();
}