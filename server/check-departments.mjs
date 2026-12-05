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
      department_id,
      department_name,
      description,
      is_active,
      created_at
    FROM departments
    ORDER BY department_id
  `);

  console.log('\nExisting Department Records:\n');
  console.table(result.rows);

} catch (error) {
  console.error('Database query failed:', error.message);
} finally {
  await pool.end();
}
