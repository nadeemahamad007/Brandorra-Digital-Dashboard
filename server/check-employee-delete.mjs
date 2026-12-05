import 'dotenv/config';
import pg from 'pg';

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
      e.employee_id,
      e.employee_code,
      e.full_name,
      e.user_id,
      EXISTS (
        SELECT 1 FROM attendance a
        WHERE a.employee_id = e.employee_id
      ) AS has_attendance,
      EXISTS (
        SELECT 1 FROM leave_requests l
        WHERE l.employee_id = e.employee_id
      ) AS has_leave_requests,
      EXISTS (
        SELECT 1 FROM payroll_records p
        WHERE p.employee_id = e.employee_id
      ) AS has_payroll_records
    FROM employees e
    WHERE e.employee_code = $1
  `, ['EMP-1001']);

  console.table(result.rows);
} catch (error) {
  console.error('Diagnostic failed:', error.message);
} finally {
  await pool.end();
}