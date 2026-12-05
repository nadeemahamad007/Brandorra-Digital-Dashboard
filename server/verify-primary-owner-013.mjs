import dotenv from 'dotenv';
import pg from 'pg';
import { fileURLToPath } from 'node:url';

dotenv.config({ path: fileURLToPath(new URL('./.env', import.meta.url)) });

const pool = new pg.Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: true } : false
});

try {
  const triggers = await pool.query(`
    SELECT c.relname AS table_name,
           t.tgname AS trigger_name,
           p.proname AS function_name
    FROM pg_trigger t
    JOIN pg_class c ON c.oid = t.tgrelid
    JOIN pg_proc p ON p.oid = t.tgfoid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND NOT t.tgisinternal
      AND t.tgname IN (
        'trg_protect_primary_owner_account',
        'trg_protect_primary_owner_role'
      )
    ORDER BY c.relname;
  `);

  console.log('--- PRIMARY OWNER TRIGGERS ---');
  console.table(triggers.rows);

  const owner = await pool.query(`
    SELECT user_id, full_name, email, is_active
    FROM public.app_users
    WHERE user_id = 2;
  `);

  console.log('--- PRIMARY OWNER ACCOUNT ---');
  console.table(owner.rows);
} catch (error) {
  console.error('Verification failed:', error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
