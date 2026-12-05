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
  const result = await pool.query(`
    SELECT
      pg_get_serial_sequence('public.employees', 'employee_id') AS employee_sequence,
      pg_get_expr(d.adbin, d.adrelid) AS employee_id_default
    FROM pg_attribute a
    LEFT JOIN pg_attrdef d
      ON d.adrelid = a.attrelid AND d.adnum = a.attnum
    WHERE a.attrelid = 'public.employees'::regclass
      AND a.attname = 'employee_id';

    SELECT conname, pg_get_constraintdef(oid) AS definition
    FROM pg_constraint
    WHERE conrelid = 'public.employees'::regclass;
  `);

  for (let i = 0; i < result.length; i++) {
    console.log(`\n--- CHECK ${i + 1} ---`);
    console.table(result[i].rows);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
