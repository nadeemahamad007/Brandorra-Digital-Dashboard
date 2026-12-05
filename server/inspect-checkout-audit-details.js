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
    SELECT
      audit_log_id,
      actor_user_id,
      action,
      entity_type,
      entity_id,
      details,
      occurred_at
    FROM audit_logs
    WHERE action = 'attendance_checked_out'
      AND entity_id = '4'
    ORDER BY audit_log_id DESC
    LIMIT 5;
  `);

  console.log(JSON.stringify(result.rows, null, 2));
} catch (error) {
  console.error('Audit inspection failed:', error.message);
} finally {
  await pool.end();
}