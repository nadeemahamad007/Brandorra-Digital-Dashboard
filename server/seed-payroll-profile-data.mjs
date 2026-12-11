import 'dotenv/config';
import pg from 'pg';

const pool = new pg.Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: true } : false
});

const profiles = [
  { id: 1, gender: 'Male', pan: 'ABCDE1234F', esic: '3100000001', uan: '100000000001', location: 'Mumbai', group: '2024-04-01', leaving: null },
  { id: 9, gender: 'Female', pan: 'FGHIJ5678K', esic: '3100000009', uan: '100000000009', location: 'Bengaluru', group: '2025-01-15', leaving: null },
  { id: 13, gender: 'Male', pan: 'AKTPN4321Q', esic: '3100000013', uan: '100000000013', location: 'Mumbai', group: '2024-04-01', leaving: null },
  { id: 15, gender: 'Female', pan: 'PQRST9012L', esic: '3100000015', uan: '100000000015', location: 'Mumbai', group: '2024-09-01', leaving: '2026-11-22' },
  { id: 16, gender: 'Male', pan: 'UVWXY3456M', esic: '3100000016', uan: '100000000016', location: 'Mumbai', group: '2024-06-10', leaving: '2026-11-22' },
  { id: 17, gender: 'Male', pan: 'UVWXY3457N', esic: '3100000017', uan: '100000000017', location: 'Mumbai', group: '2025-02-01', leaving: '2026-11-22' },
  { id: 18, gender: 'Male', pan: 'UVWXY3458P', esic: '3100000018', uan: '100000000018', location: 'Mumbai', group: '2025-03-01', leaving: null },
  { id: 20, gender: 'Female', pan: 'NEEHA1234Q', esic: '3100000020', uan: '100000000020', location: 'Mumbai', group: '2023-04-01', leaving: null }
];

for (const p of profiles) {
  await pool.query(
    `UPDATE employees SET
       gender = COALESCE(gender, $2),
       pan_number = COALESCE(pan_number, $3),
       esic_number = COALESCE(esic_number, $4),
       uan_number = COALESCE(uan_number, $5),
       work_location = COALESCE(work_location, $6),
       group_joining_date = COALESCE(group_joining_date, $7),
       leaving_date = COALESCE(leaving_date, $8)
     WHERE employee_id = $1`,
    [p.id, p.gender, p.pan, p.esic, p.uan, p.location, p.group, p.leaving]
  );
}

const existing = await pool.query(
  `SELECT payroll_id FROM payroll_records
   WHERE employee_id = 13 AND period_start = '2026-11-01' AND period_end = '2026-11-30'`
);

let payrollId = existing.rows[0]?.payroll_id;
if (!payrollId) {
  const inserted = await pool.query(
    `INSERT INTO payroll_records
       (employee_id, period_start, period_end, currency, gross_pay, deductions, bonus, net_pay,
        days_worked, payment_status, payment_date,
        bank_account_holder_name, bank_name, bank_account_number, bank_ifsc_code, bank_branch)
     VALUES (13, '2026-11-01', '2026-11-30', 'INR', 150000, 0, 0, 150000,
        30, 'paid', '2026-12-09',
        'Nadeem Ahamad', 'HDFC', '74185296301230258', 'HDFC0003699', 'Malad East')
     RETURNING payroll_id`
  );
  payrollId = inserted.rows[0].payroll_id;
  await pool.query(
    `INSERT INTO payroll_approvals (payroll_id, workflow_status, submitted_at, reviewed_at)
     VALUES ($1, 'approved', NOW(), NOW())`,
    [payrollId]
  );
  await pool.query(
    `INSERT INTO payslip_versions (payroll_id, payslip_number, version_number)
     VALUES ($1, $2, 1) ON CONFLICT DO NOTHING`,
    [payrollId, `PS-${String(payrollId).padStart(4, '0')}-V1`]
  );
}

console.log('Profile data seeded. Payroll record:', payrollId);
await pool.end();
