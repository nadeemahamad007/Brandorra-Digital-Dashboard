import fs from 'node:fs/promises';

// One-time remote migration runner. The deployed Neon database was created
// before these migrations existed, so the Primary Owner can apply them once
// from the live API. Every migration in this list is idempotent.
const MIGRATIONS = [
  '016_payroll_self_service_permission.sql',
  '017_payroll_bank_account_details.sql',
  '018_payslip_employee_fields.sql',
  '019_notifications.sql',
  '020_employee_bank_master.sql',
  '021_owner_console.sql'
];

export function registerAdminMigrationRoutes({
  app,
  pool,
  requireDatabase,
  requireAuth,
  requirePrimaryOwner
}) {
  app.post(
    '/api/admin/apply-migrations',
    requireDatabase,
    requireAuth,
    requirePrimaryOwner,
    async (req, res) => {
      const applied = [];

      for (const name of MIGRATIONS) {
        try {
          const sql = (await fs.readFile(
            new URL(`./migrations/${name}`, import.meta.url),
            'utf8'
          )).replace(/^\uFEFF/, '');

          await pool.query(sql);
          applied.push({ name, status: 'applied' });
        } catch (error) {
          console.error(`Migration ${name} failed:`, error.message);
          return res.status(500).json({
            error: `Migration ${name} failed.`,
            detail: error.message,
            applied
          });
        }
      }

      res.json({ applied });
    }
  );
}
