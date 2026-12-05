import dotenv from 'dotenv';
import pg from 'pg';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const scriptDir = new URL('.', import.meta.url);
dotenv.config({ path: fileURLToPath(new URL('./.env', scriptDir)) });

const { Pool } = pg;

const required = ['DB_HOST', 'DB_NAME', 'DB_USER', 'DB_PASSWORD'];
const missing = required.filter((key) => !process.env[key]);

if (missing.length) {
  throw new Error(`Missing database environment variables: ${missing.join(', ')}`);
}

const pool = new Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: true } : false
});

try {
  let sql = await fs.readFile(
    new URL('./migrations/012_payroll_module.sql', scriptDir),
    'utf8'
  );

  sql = sql.replace(/^\uFEFF/, '');

  await pool.query(sql);

  console.log('Migration 012 completed successfully.');
  console.log('Payroll support tables and default leave policies are ready.');
} catch (error) {
  console.error('Migration 012 failed:', error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
