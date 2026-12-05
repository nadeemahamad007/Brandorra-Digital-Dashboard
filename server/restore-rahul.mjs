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
    `UPDATE candidates
     SET archived_at = NULL,
         archived_by = NULL,
         updated_at = NOW()
     WHERE candidate_id = $1
       AND LOWER(full_name) = $2
       AND archived_at IS NOT NULL
     RETURNING candidate_id, full_name, archived_at`,
    [4, 'rahul sharma']
  );

  console.table(result.rows);
} finally {
  await pool.end();
}
