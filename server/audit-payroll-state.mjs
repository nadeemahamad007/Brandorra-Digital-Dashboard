import "dotenv/config";
import pg from "pg";

const pool = new pg.Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: false } : false
});

try {
  const tables = await pool.query(`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema='public'
      AND table_name IN (
        'payroll_records','salary_structures','payroll_approvals',
        'payroll_line_items','salary_advances','payroll_payments',
        'payslip_versions','leave_policies',
        'employee_leave_balances','leave_balance_adjustments'
      )
    ORDER BY table_name
  `);
  console.log("PAYROLL TABLES:");
  console.table(tables.rows);

  const permissions = await pool.query(`
    SELECT r.role_name, p.permission_key
    FROM role_permissions rp
    JOIN roles r ON r.role_id=rp.role_id
    JOIN permissions p ON p.permission_id=rp.permission_id
    WHERE p.permission_key LIKE 'payroll.%'
    ORDER BY r.role_name,p.permission_key
  `);
  console.log("PAYROLL ROLE PERMISSIONS:");
  console.table(permissions.rows);

  const counts = await pool.query(`
    SELECT
      (SELECT COUNT(*) FROM payroll_records) AS payroll_records,
      (SELECT COUNT(*) FROM salary_structures) AS salary_structures,
      (SELECT COUNT(*) FROM payroll_approvals) AS approvals,
      (SELECT COUNT(*) FROM salary_advances) AS advances,
      (SELECT COUNT(*) FROM payslip_versions) AS payslips
  `);
  console.log("EXISTING RECORD COUNTS:");
  console.table(counts.rows);
} catch (error) {
  console.error("AUDIT ERROR:", error.message);
} finally {
  await pool.end();
}
