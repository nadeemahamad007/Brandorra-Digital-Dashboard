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
    SELECT column_name, data_type
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'audit_logs'
    ORDER BY ordinal_position
  `);

  console.table(result.rows);

  if (result.rowCount === 0) {
    console.log('audit_logs table not found in public schema');
  }
} catch (error) {
  console.error('Database query failed:', error.message);
} finally {
  await pool.end();
}
