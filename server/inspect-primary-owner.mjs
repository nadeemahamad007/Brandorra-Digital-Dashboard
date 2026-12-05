import 'dotenv/config';
import pg from 'pg';

const pool = new pg.Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: true } : false
});

try {
  const a = await pool.query(`
    SELECT column_name, data_type
    FROM information_schema.columns
    WHERE table_schema='public' AND table_name='employees'
    ORDER BY ordinal_position
  `);
  const b = await pool.query(`
    SELECT employee_id, user_id, full_name, work_email, employment_status
    FROM public.employees
    WHERE user_id = 2
  `);
  const c = await pool.query(`
    SELECT role_id, role_name
    FROM public.roles
    WHERE role_name = 'owner'
  `);

  console.log('EMPLOYEES SCHEMA');
  console.table(a.rows);
  console.log('PRIMARY OWNER LINKED EMPLOYEE');
  console.table(b.rows);
  console.log('OWNER ROLE');
  console.table(c.rows);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
