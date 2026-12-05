import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const pool = new pg.Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_SSL === 'true'
    ? { rejectUnauthorized: true }
    : false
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
    WHERE entity_type = 'department'
      AND entity_id = '6'
    ORDER BY occurred_at ASC
  `);

  console.log('\nDepartment ID 6 - Audit History:\n');
  console.table(result.rows);
  console.log('\nTotal audit events:', result.rowCount);
} catch (error) {
  console.error('Audit query failed:', error.message);
} finally {
  await pool.end();
}
