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

const client = await pool.connect();

try {
  await client.query('BEGIN');

  const account = await client.query(`
    SELECT user_id, full_name, email
    FROM app_users
    WHERE user_id = 2
    FOR UPDATE
  `);

  if (
    account.rowCount !== 1 ||
    account.rows[0].full_name !== 'Neeha Khan' ||
    account.rows[0].email.toLowerCase() !== 'digitalbrandorra@gmail.com'
  ) throw new Error('Neeha identity verification failed.');

  const role = await client.query(`
    SELECT 1 FROM user_roles ur
    JOIN roles r ON r.role_id = ur.role_id
    WHERE ur.user_id = 2 AND LOWER(r.role_name) = 'owner'
  `);

  if (role.rowCount !== 1) throw new Error('Neeha Owner role not found.');

  const moonlight = await client.query(`
    SELECT employee_id, user_id, full_name
    FROM employees
    WHERE employee_id = 9
    FOR UPDATE
  `);

  if (
    moonlight.rowCount !== 1 ||
    moonlight.rows[0].user_id !== '2' ||
    moonlight.rows[0].full_name !== 'Moonlight'
  ) throw new Error('Moonlight identity or mapping changed.');

  const existing = await client.query(`
    SELECT employee_id, user_id, full_name, work_email
    FROM employees
    WHERE user_id = 2
       OR LOWER(full_name) = 'neeha khan'
       OR LOWER(work_email) = 'digitalbrandorra@gmail.com'
    FOR UPDATE
  `);

  if (existing.rowCount !== 1) {
    throw new Error('Unexpected Neeha employee record. Manual review required.');
  }

  await client.query(`
    UPDATE employees
    SET user_id = NULL, updated_at = NOW()
    WHERE employee_id = 9 AND user_id = 2
  `);

  const inserted = await client.query(`
    INSERT INTO employees (
      user_id, full_name, work_email,
      employment_status, created_at, updated_at
    )
    VALUES (2, 'Neeha Khan', 'digitalbrandorra@gmail.com',
            'active', NOW(), NOW())
    RETURNING employee_id, user_id, full_name, work_email, employment_status
  `);

  await client.query(`
    UPDATE app_users
    SET is_active = TRUE, updated_at = NOW()
    WHERE user_id = 2
      AND email = 'digitalbrandorra@gmail.com'
  `);

  const verification = await client.query(`
    SELECT e.employee_id, e.user_id, e.full_name,
           e.work_email, e.employment_status,
           u.email AS login_email, u.is_active,
           EXISTS (
             SELECT 1 FROM user_roles ur
             JOIN roles r ON r.role_id = ur.role_id
             WHERE ur.user_id = u.user_id
               AND LOWER(r.role_name) = 'owner'
           ) AS has_owner_role
    FROM employees e
    LEFT JOIN app_users u ON u.user_id = e.user_id
    WHERE e.employee_id IN (9, $1)
    ORDER BY e.employee_id
  `, [inserted.rows[0].employee_id]);

  const neeha = verification.rows.find(r => r.full_name === 'Neeha Khan');
  const moon = verification.rows.find(r => r.employee_id === '9');

  if (
    verification.rowCount !== 2 ||
    !neeha || neeha.user_id !== '2' ||
    neeha.is_active !== true || neeha.has_owner_role !== true ||
    !moon || moon.user_id !== null
  ) throw new Error('Final verification failed.');

  await client.query('COMMIT');

  console.log('\nSUCCESS: NEEHA ACCOUNT RESTORED');
  console.table(verification.rows);
  console.log('Existing password preserved.');
  console.log('Existing Owner role preserved.');
  console.log('Moonlight attendance and leave history untouched.');
} catch (error) {
  await client.query('ROLLBACK');
  console.error('\nNO CHANGES COMMITTED:', error.message);
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}
