import 'dotenv/config';
import pg from 'pg';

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
  const result = await pool.query(
    'SELECT candidate_id, full_name, archived_at FROM candidates WHERE LOWER(full_name) LIKE $1 ORDER BY candidate_id',
    ['%rahul%']
  );
  console.table(result.rows);
} finally {
  await pool.end();
}
