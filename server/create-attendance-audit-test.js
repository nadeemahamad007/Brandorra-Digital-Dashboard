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
    INSERT INTO attendance (
      employee_id,
      attendance_date,
      check_in,
      attendance_status,
      notes
    )
    VALUES (
      1,
      (NOW() AT TIME ZONE 'Asia/Kolkata')::date - 1,
      NOW() - INTERVAL '1 hour',
      'present',
      'Temporary test record for checkout audit verification'
    )
    ON CONFLICT (employee_id, attendance_date) DO NOTHING
    RETURNING attendance_id, employee_id, attendance_date,
              check_in, check_out, attendance_status;
  `);

  if (result.rowCount === 0) {
    console.log('No record created: attendance date already exists.');
  } else {
    console.log('Temporary test record created:');
    console.table(result.rows);
  }
} catch (error) {
  console.error('Insert failed:', error.message);
} finally {
  await pool.end();
}