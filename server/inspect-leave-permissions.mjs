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
      r.role_name,
      p.permission_id,
      p.permission_key,
      p.description
    FROM permissions p
    LEFT JOIN role_permissions rp ON rp.permission_id = p.permission_id
    LEFT JOIN roles r ON r.role_id = rp.role_id
    WHERE p.permission_key LIKE 'leave.%'
    ORDER BY p.permission_key, r.role_name
  `);

  console.table(result.rows);
} catch (error) {
  console.error('Inspection failed:', error.message);
} finally {
  await pool.end();
}
