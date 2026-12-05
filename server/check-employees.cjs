
require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_SSL === 'true'
    ? { rejectUnauthorized: false }
    : false,
});

async function linkEmployee() {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const result = await client.query(`
      UPDATE employees e
      SET user_id = u.user_id
      FROM app_users u
      WHERE LOWER(TRIM(e.work_email)) = LOWER(TRIM(u.email))
        AND e.user_id IS NULL
        AND e.employment_status = 'active'
        AND LOWER(TRIM(u.email)) = LOWER('nadeem.blp.2050@gmail.com')
        AND u.is_active = true
        AND NOT EXISTS (
          SELECT 1
          FROM employees other
          WHERE other.user_id = u.user_id
        )
      RETURNING e.employee_id, e.full_name, e.user_id, e.work_email
    `);

    if (result.rowCount !== 1) {
      throw new Error(
        `Expected one matching employee; found ${result.rowCount}. No changes committed.`
      );
    }

    await client.query('COMMIT');
    console.table(result.rows);
    console.log('Employee account linked successfully.');
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Mapping not changed:', error.message);
  } finally {
    client.release();
    await pool.end();
  }
}

linkEmployee();
