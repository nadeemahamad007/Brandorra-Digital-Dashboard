import 'dotenv/config';
import pg from 'pg';

const pool = new pg.Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false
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
    WHERE entity_type = 'leave_request'
      AND entity_id = '2'
    ORDER BY occurred_at ASC
  `);

  console.log(JSON.stringify(result.rows, null, 2));
} finally {
  await pool.end();
}
