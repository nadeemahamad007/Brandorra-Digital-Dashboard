import 'dotenv/config';
import pg from 'pg';

const pool = new pg.Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: true } : false
});

try {
  const result = await pool.query(`
    SELECT u.user_id, u.full_name, u.email, u.is_active, r.role_name
    FROM app_users u
    JOIN user_roles ur ON ur.user_id = u.user_id
    JOIN roles r ON r.role_id = ur.role_id
    WHERE r.role_name = 'owner'
    ORDER BY u.user_id
  `);
  console.table(result.rows);
} catch (error) {
  console.error('Database query failed:', error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
