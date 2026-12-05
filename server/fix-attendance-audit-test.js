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
    UPDATE attendance
    SET check_in = (
      (attendance_date + TIME '20:00')
      AT TIME ZONE 'Asia/Kolkata'
    )
    WHERE attendance_id = 4
      AND employee_id = 1
      AND check_out IS NULL
      AND notes = 'Temporary test record for checkout audit verification'
    RETURNING attendance_id, attendance_date, check_in, check_out;
  `);

  console.table(result.rows);
  console.log('Updated temporary records:', result.rowCount);
} catch (error) {
  console.error('Update failed:', error.message);
} finally {
  await pool.end();
}
