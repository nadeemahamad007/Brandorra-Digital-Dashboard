import 'dotenv/config';
import pg from 'pg';

const pool = new pg.Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_SSL === 'true'
    ? { rejectUnauthorized: false }
    : false,
});

try {
  const result = await pool.query(`
    SELECT attendance_id, employee_id, attendance_date,
           check_in, check_out, attendance_status
    FROM attendance
    WHERE employee_id = 1
    ORDER BY attendance_date DESC
    LIMIT 5
  `);

  console.table(result.rows);
} catch (error) {
  console.error(error.message);
} finally {
  await pool.end();
}
