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
  const columns = await pool.query(`
    SELECT column_name, data_type, column_default, is_nullable
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name IN ('permissions', 'role_permissions', 'roles')
    ORDER BY table_name, ordinal_position
  `);

  const roles = await pool.query(`
    SELECT role_id, role_name
    FROM roles
    ORDER BY role_id
  `);

  console.log('\nRBAC Column Definitions:');
  console.table(columns.rows);

  console.log('\nExisting Roles:');
  console.table(roles.rows);
} catch (error) {
  console.error('Inspection failed:', error.message);
} finally {
  await pool.end();
}
