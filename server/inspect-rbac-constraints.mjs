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
      c.relname AS table_name,
      con.conname AS constraint_name,
      pg_get_constraintdef(con.oid) AS definition
    FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname IN (
        'permissions',
        'role_permissions',
        'roles'
      )
    ORDER BY c.relname, con.conname
  `);

  console.log('\nRBAC Database Constraints:\n');
  console.table(result.rows);
} catch (error) {
  console.error('Inspection failed:', error.message);
} finally {
  await pool.end();
}
