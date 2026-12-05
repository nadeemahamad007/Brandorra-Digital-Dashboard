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
    SELECT
      audit_log_id,
      actor_user_id,
      action,
      entity_type,
      entity_id,
      details,
      occurred_at
    FROM public.audit_logs
    WHERE entity_type = 'attendance'
      AND entity_id = '4'
      AND action IN (
        'attendance_checked_in',
        'attendance_checked_out',
        'attendance_corrected'
      )
    ORDER BY occurred_at DESC
  `);

  console.log('\nAttendance audit events for record ID 4:\n');
  console.log(JSON.stringify(result.rows, null, 2));

  const correction = result.rows.find(
    row => row.action === 'attendance_corrected'
  );

  if (correction) {
    console.log('\nSUCCESS: Attendance correction audit found.');
    console.log('Actor user ID:', correction.actor_user_id);
    console.log('Correction reason:', correction.details?.reason);
    console.log('Previous notes:', correction.details?.before?.notes);
    console.log('Updated notes:', correction.details?.after?.notes);
  } else {
    console.log('\nWARNING: No attendance_corrected event found for record ID 4.');
  }

} catch (error) {
  console.error('Audit verification failed:', error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
