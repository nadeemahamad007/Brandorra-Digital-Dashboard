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
    SELECT permission_id, permission_key, description
    FROM permissions
    WHERE permission_key ILIKE '%resume%'
       OR permission_key ILIKE '%recruitment%'
    ORDER BY permission_key
  `);

  console.log('\nRESUME AND RECRUITMENT PERMISSIONS:');
  console.table(result.rows);

  const roles = await pool.query(`
    SELECT table_name, column_name, data_type
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name IN ('roles', 'app_users')
    ORDER BY table_name, ordinal_position
  `);

  console.log('\nROLE AND USER TABLE STRUCTURE:');
  console.table(roles.rows);
} catch (error) {
  console.error('Inspection failed:', error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
