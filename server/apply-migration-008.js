import dotenv from 'dotenv';
import pg from 'pg';
import fs from 'node:fs/promises';

dotenv.config();

const { Pool } = pg;

const required = ['DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER', 'DB_PASSWORD'];
const missing = required.filter(key => !process.env[key]);

if (missing.length) {
  console.error('Missing environment variables:', missing.join(', '));
  process.exit(1);
}

const pool = new Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_SSL === 'true'
    ? { rejectUnauthorized: true }
    : false,
});

try {
  const sql = await fs.readFile(
    './migrations/008_candidate_archive.sql',
    'utf8'
  );

  await pool.query(sql);

  const result = await pool.query(`
    SELECT r.role_name, p.permission_key
    FROM role_permissions rp
    JOIN roles r ON r.role_id = rp.role_id
    JOIN permissions p ON p.permission_id = rp.permission_id
    WHERE p.permission_key = 'recruitment.archive'
    ORDER BY r.role_name
  `);

  console.log('Migration 008 applied. Verification:');
  console.table(result.rows);

  const columns = await pool.query(`
    SELECT column_name
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'candidates'
      AND column_name IN ('archived_at', 'archived_by')
    ORDER BY column_name
  `);

  console.log('Archive columns:');
  console.table(columns.rows);
} catch (error) {
  console.error('Migration failed:', error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
