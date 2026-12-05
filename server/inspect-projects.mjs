import dotenv from 'dotenv';
import pg from './node_modules/pg/lib/index.js';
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
  const counts = await pool.query(`
    SELECT 'projects' AS table_name, COUNT(*)::int AS records FROM projects
    UNION ALL
    SELECT 'campaigns', COUNT(*)::int FROM campaigns
    UNION ALL
    SELECT 'influencer_campaigns', COUNT(*)::int FROM influencer_campaigns
  `);
  const checks = await pool.query(`
    SELECT conrelid::regclass::text AS table_name, conname, pg_get_constraintdef(oid) AS rule
    FROM pg_constraint
    WHERE conrelid IN ('projects'::regclass, 'campaigns'::regclass)
      AND contype = 'c'
    ORDER BY 1, 2
  `);
  const roles = await pool.query(`
    SELECT p.permission_key, r.role_name
    FROM role_permissions rp
    JOIN permissions p ON p.permission_id = rp.permission_id
    JOIN roles r ON r.role_id = rp.role_id
    WHERE p.permission_key LIKE 'projects.%'
    ORDER BY p.permission_key, r.role_name
  `);
  console.log('RECORD COUNTS:', counts.rows);
  console.log('STATUS AND VALIDATION RULES:', checks.rows);
  console.log('PROJECT ROLE ACCESS:', roles.rows);
} catch (error) {
  console.log('INSPECTION ERROR:', error.message);
} finally {
  await pool.end();
}