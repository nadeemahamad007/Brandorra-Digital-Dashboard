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

const tests = [
  ['Change Primary Owner email',
   "UPDATE public.app_users SET email = 'unauthorized@example.com' WHERE user_id = 2"],
  ['Delete Primary Owner account',
   'DELETE FROM public.app_users WHERE user_id = 2'],
  ['Remove Primary Owner role',
   'DELETE FROM public.user_roles WHERE user_id = 2 AND role_id = 1'],
  ['Change Primary Owner role assignment',
   'UPDATE public.user_roles SET role_id = role_id + 999999 WHERE user_id = 2 AND role_id = 1']
];

const client = await pool.connect();

try {
  await client.query('BEGIN');

  for (let i = 0; i < tests.length; i++) {
    const [name, sql] = tests[i];
    const savepoint = `owner_test_${i}`;

    await client.query(`SAVEPOINT ${savepoint}`);

    try {
      const result = await client.query(sql);
      await client.query(`ROLLBACK TO SAVEPOINT ${savepoint}`);
      console.log(`NOT BLOCKED: ${name} (affected rows: ${result.rowCount})`);
    } catch (error) {
      await client.query(`ROLLBACK TO SAVEPOINT ${savepoint}`);
      console.log(`BLOCKED as expected: ${name}`);
      console.log(`  Database: ${error.message}`);
    }
  }

  await client.query('ROLLBACK');
  console.log('All test changes rolled back. No account data was committed.');
} catch (error) {
  await client.query('ROLLBACK');
  console.error('Test execution failed:', error.message);
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}
