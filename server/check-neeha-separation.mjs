import dotenv from 'dotenv';
import pg from 'pg';
import { fileURLToPath } from 'node:url';

dotenv.config({ path: fileURLToPath(new URL('./.env', import.meta.url)) });

const pool = new pg.Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: true } : false
});

try {
  const details = await pool.query(`
    SELECT u.user_id, u.full_name, u.email, u.department_id,
           u.is_active, u.token_version,
           e.employee_id, e.full_name AS employee_name,
           e.work_email, e.department_id AS employee_department
    FROM app_users u
    LEFT JOIN employees e ON e.user_id = u.user_id
    WHERE u.user_id = 2;

    SELECT employee_id, full_name, work_email, department_id,
           (SELECT COUNT(*) FROM attendance a
            WHERE a.employee_id = e.employee_id) AS attendance_count,
           (SELECT COUNT(*) FROM employee_leave_balances b
            WHERE b.employee_id = e.employee_id) AS leave_balance_count,
           (SELECT COUNT(*) FROM leave_requests l
            WHERE l.employee_id = e.employee_id) AS leave_request_count,
           (SELECT COUNT(*) FROM payroll_records p
            WHERE p.employee_id = e.employee_id) AS payroll_count
    FROM employees e
    WHERE e.employee_id = 9;

    SELECT indexname, indexdef
    FROM pg_indexes
    WHERE schemaname = 'public'
      AND tablename = 'employees';
  `);

  for (let i = 0; i < details.length; i++) {
    console.log(`\n--- CHECK ${i + 1} ---`);
    console.table(details[i].rows);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
