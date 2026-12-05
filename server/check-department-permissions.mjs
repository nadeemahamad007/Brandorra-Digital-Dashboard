import pg from 'pg';
import fs from 'node:fs';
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
    : false,
  max: 2
});

try {
  const sql = fs.readFileSync('./check_department_permissions.sql', 'utf8');
  const result = await pool.query(sql);

  console.log('\nDepartment permissions by role:\n');
  console.table(result.rows);

} catch (error) {
  console.error('Database query failed:', error.message);
} finally {
  await pool.end();
}
