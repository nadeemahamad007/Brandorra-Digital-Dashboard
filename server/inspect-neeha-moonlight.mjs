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
  const users = await pool.query(`
    SELECT u.user_id, u.full_name, u.email, u.is_active,
           STRING_AGG(DISTINCT r.role_name, ', ') AS roles
    FROM app_users u
    LEFT JOIN user_roles ur ON ur.user_id = u.user_id
    LEFT JOIN roles r ON r.role_id = ur.role_id
    WHERE u.user_id = 2
       OR LOWER(u.full_name) LIKE '%moonlight%'
       OR LOWER(u.full_name) LIKE '%neeha%'
       OR LOWER(u.email) IN ('digitalbrandorra@gmail.com', 'nfnfn@gmail.com')
    GROUP BY u.user_id, u.full_name, u.email, u.is_active
    ORDER BY u.user_id;
  `);

  const employees = await pool.query(`
    SELECT e.employee_id, e.user_id, e.full_name,
           e.work_email, e.employment_status,
           u.email AS login_email, u.is_active AS login_active
    FROM employees e
    LEFT JOIN app_users u ON u.user_id = e.user_id
    ORDER BY e.employee_id;
  `);

  console.log('\n--- LOGIN ACCOUNTS ---');
  console.table(users.rows);
  console.log('\n--- EMPLOYEE RECORDS ---');
  console.table(employees.rows);
} catch (error) {
  console.error('Inspection failed:', error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
