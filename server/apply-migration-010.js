import dotenv from 'dotenv';
import pg from 'pg';
import fs from 'node:fs/promises';

dotenv.config();
const { Pool } = pg;
const pool = new Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: true } : false
});

try {
  const sql = await fs.readFile('./migrations/010_projects_tasks_campaigns.sql', 'utf8');
  await pool.query(sql);
  const result = await pool.query(`
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'project_tasks'
  `);
  const permissions = await pool.query(`
    SELECT permission_key FROM permissions
    WHERE permission_key LIKE 'tasks.%' OR permission_key LIKE 'campaigns.%'
       OR permission_key = 'projects.delete'
    ORDER BY permission_key
  `);
  console.log('Migration 010 applied.');
  console.log('Task table:', result.rows);
  console.log('Permissions:', permissions.rows);
} catch (error) {
  console.error('Migration failed:', error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}