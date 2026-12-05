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
      pg_get_serial_sequence(
        'public.permissions',
        'permission_id'
      ) AS associated_sequence,
      MAX(permission_id) AS highest_permission_id,
      COUNT(*) AS total_permissions
    FROM public.permissions
  `);

  console.table(result.rows);
} catch (error) {
  console.error('Inspection failed:', error.message);
} finally {
  await pool.end();
}
