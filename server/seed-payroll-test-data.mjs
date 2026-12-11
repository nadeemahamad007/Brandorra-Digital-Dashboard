/**
 * Replaces all payroll data with a clean, realistic test data set.
 *
 * Usage (from the server directory):
 *   node seed-payroll-test-data.mjs
 *
 * This script deletes payroll records and their dependent rows, then creates
 * salary structures and payroll records for every active employee.
 */
import 'dotenv/config';
import pg from 'pg';

const pool = new pg.Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false
});

const OWNER_USER_ID = 2;

const salaryStructures = {
  1: {
    basic_salary: 35000,
    hra: 14000,
    earnings: [
      { name: 'Conveyance Allowance', amount: 2000 },
      { name: 'Medical Allowance', amount: 1500 },
      { name: 'Special Allowance', amount: 5000 }
    ],
    deductions: [
      { name: 'Employee PF', amount: 1800 },
      { name: 'Professional Tax', amount: 200 }
    ]
  },
  9: {
    basic_salary: 50000,
    hra: 20000,
    earnings: [
      { name: 'Conveyance Allowance', amount: 2500 },
      { name: 'Special Allowance', amount: 7500 }
    ],
    deductions: [
      { name: 'Employee PF', amount: 1800 },
      { name: 'Professional Tax', amount: 200 }
    ]
  },
  13: {
    basic_salary: 40000,
    hra: 16000,
    earnings: [
      { name: 'Conveyance Allowance', amount: 2000 },
      { name: 'Medical Allowance', amount: 1500 },
      { name: 'Special Allowance', amount: 6000 }
    ],
    deductions: [
      { name: 'Employee PF', amount: 1800 },
      { name: 'Professional Tax', amount: 200 }
    ]
  },
  18: {
    basic_salary: 28000,
    hra: 11200,
    earnings: [
      { name: 'Conveyance Allowance', amount: 1500 },
      { name: 'Special Allowance', amount: 3000 }
    ],
    deductions: [
      { name: 'Employee PF', amount: 1800 },
      { name: 'Professional Tax', amount: 200 }
    ]
  },
  20: {
    basic_salary: 60000,
    hra: 24000,
    earnings: [
      { name: 'Conveyance Allowance', amount: 3000 },
      { name: 'Medical Allowance', amount: 2000 },
      { name: 'Special Allowance', amount: 10000 },
      { name: 'Internet Allowance', amount: 2000 }
    ],
    deductions: [
      { name: 'Employee PF', amount: 1800 },
      { name: 'Professional Tax', amount: 200 }
    ]
  }
};

const bankDetails = {
  1: {
    bank_account_holder_name: 'Test Employee',
    bank_name: 'ICICI Bank',
    bank_account_number: '002401234567',
    bank_ifsc_code: 'ICIC0000123',
    bank_branch: 'Bandra West, Mumbai'
  },
  9: {
    bank_account_holder_name: 'Moonlight',
    bank_name: 'Axis Bank',
    bank_account_number: '918020012345678',
    bank_ifsc_code: 'UTIB0000456',
    bank_branch: 'Powai, Mumbai'
  },
  13: {
    bank_account_holder_name: 'Nadeem Ahamad',
    bank_name: 'State Bank of India',
    bank_account_number: '31234567890',
    bank_ifsc_code: 'SBIN0001234',
    bank_branch: 'Kurla, Mumbai'
  },
  18: {
    bank_account_holder_name: 'Irfan Ahama',
    bank_name: 'Kotak Mahindra Bank',
    bank_account_number: '7412345678',
    bank_ifsc_code: 'KKBK0000123',
    bank_branch: 'Thane West'
  },
  20: {
    bank_account_holder_name: 'Neeha Khan',
    bank_name: 'HDFC Bank',
    bank_account_number: '50100123456789',
    bank_ifsc_code: 'HDFC0001234',
    bank_branch: 'Andheri West, Mumbai'
  }
};

const payrolls = [
  {
    employee_id: 20,
    period_start: '2026-10-01',
    period_end: '2026-10-31',
    bonus: 0,
    workflow_status: 'approved',
    payment_status: 'paid',
    payment_date: '2026-10-31'
  },
  {
    employee_id: 20,
    period_start: '2026-11-01',
    period_end: '2026-11-30',
    bonus: 5000,
    workflow_status: 'approved',
    payment_status: 'paid',
    payment_date: '2026-12-01'
  },
  {
    employee_id: 1,
    period_start: '2026-11-01',
    period_end: '2026-11-30',
    bonus: 0,
    workflow_status: 'approved',
    payment_status: 'paid',
    payment_date: '2026-12-01'
  },
  {
    employee_id: 9,
    period_start: '2026-11-01',
    period_end: '2026-11-30',
    bonus: 4000,
    workflow_status: 'approved',
    payment_status: 'approved'
  },
  {
    employee_id: 13,
    period_start: '2026-11-01',
    period_end: '2026-11-30',
    bonus: 2500,
    workflow_status: 'submitted',
    payment_status: 'draft'
  },
  {
    employee_id: 18,
    period_start: '2026-11-01',
    period_end: '2026-11-30',
    bonus: 0,
    workflow_status: 'draft',
    payment_status: 'draft'
  },
  {
    employee_id: 1,
    period_start: '2026-10-01',
    period_end: '2026-10-31',
    bonus: 0,
    workflow_status: 'rejected',
    payment_status: 'draft',
    reviewer_comments: 'Please correct the deduction details and resubmit.'
  }
];

const sum = (items) => items.reduce((total, item) => total + Number(item.amount || 0), 0);

const resetIdentity = async (client, table, column) => {
  try {
    await client.query(`ALTER TABLE ${table} ALTER COLUMN ${column} RESTART WITH 1`);
  } catch (error) {
    console.warn(`Could not reset ${table}.${column}: ${error.message}`);
  }
};

const run = async () => {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const activeEmployees = await client.query(
      `SELECT employee_id, full_name, employee_code
       FROM employees
       WHERE employment_status = 'active'
       ORDER BY employee_id`
    );

    const activeIds = new Set(activeEmployees.rows.map((row) => Number(row.employee_id)));
    const missingStructures = [...activeIds].filter((id) => !salaryStructures[id]);
    if (missingStructures.length) {
      throw new Error(`No test salary structure configured for active employee(s): ${missingStructures.join(', ')}`);
    }

    console.log('Clearing existing payroll data...');
    await client.query('DELETE FROM payroll_line_items');
    await client.query('DELETE FROM payroll_payments');
    await client.query('DELETE FROM payroll_approvals');
    await client.query('DELETE FROM payslip_versions');
    await client.query('DELETE FROM payroll_records');
    await client.query('DELETE FROM salary_structures');

    await resetIdentity(client, 'payroll_line_items', 'payroll_line_item_id');
    await resetIdentity(client, 'payroll_payments', 'payroll_payment_id');
    await resetIdentity(client, 'payroll_approvals', 'payroll_approval_id');
    await resetIdentity(client, 'payslip_versions', 'payslip_version_id');
    await resetIdentity(client, 'payroll_records', 'payroll_id');
    await resetIdentity(client, 'salary_structures', 'salary_structure_id');

    console.log('Creating salary structures...');
    for (const employee of activeEmployees.rows) {
      const structure = salaryStructures[employee.employee_id];
      const otherEarnings = structure.earnings.map((item) => ({
        name: item.name,
        amount: item.amount,
        type: 'fixed'
      }));
      const recurringDeductions = structure.deductions.map((item) => ({
        name: item.name,
        amount: item.amount,
        type: 'fixed'
      }));

      await client.query(
        `INSERT INTO salary_structures
           (employee_id, currency, basic_salary, hra, other_earnings, recurring_deductions,
            effective_from, is_active, created_by)
         VALUES ($1, 'INR', $2, $3, $4::jsonb, $5::jsonb, $6, TRUE, $7)`,
        [
          employee.employee_id,
          structure.basic_salary,
          structure.hra,
          JSON.stringify(otherEarnings),
          JSON.stringify(recurringDeductions),
          '2026-10-01',
          OWNER_USER_ID
        ]
      );
    }

    console.log('Creating payroll records...');
    for (const payroll of payrolls) {
      const employee = activeEmployees.rows.find(
        (row) => Number(row.employee_id) === payroll.employee_id
      );
      if (!employee) {
        throw new Error(`Employee ${payroll.employee_id} is not active or does not exist`);
      }

      const structure = salaryStructures[payroll.employee_id];
      const bank = bankDetails[payroll.employee_id];
      const fixedEarnings =
        Number(structure.basic_salary) +
        Number(structure.hra) +
        sum(structure.earnings);
      const fixedDeductions = sum(structure.deductions);
      const bonus = Number(payroll.bonus || 0);
      const netPay = fixedEarnings + bonus - fixedDeductions;

      const inserted = await client.query(
        `INSERT INTO payroll_records
           (employee_id, period_start, period_end, currency, gross_pay, deductions, bonus, net_pay,
            payment_status, payment_date, bank_account_holder_name, bank_name, bank_account_number,
            bank_ifsc_code, bank_branch)
         VALUES ($1,$2,$3,'INR',$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
         RETURNING payroll_id`,
        [
          payroll.employee_id,
          payroll.period_start,
          payroll.period_end,
          fixedEarnings,
          fixedDeductions,
          bonus,
          netPay,
          payroll.payment_status,
          payroll.payment_date || null,
          bank.bank_account_holder_name,
          bank.bank_name,
          bank.bank_account_number,
          bank.bank_ifsc_code,
          bank.bank_branch
        ]
      );

      const payrollId = inserted.rows[0].payroll_id;
      const submitted = ['submitted', 'approved', 'rejected'].includes(payroll.workflow_status);
      const reviewed = ['approved', 'rejected'].includes(payroll.workflow_status);
      const comments = payroll.reviewer_comments ||
        (payroll.workflow_status === 'approved' ? 'Approved for payment.' : null);

      await client.query(
        `INSERT INTO payroll_approvals
           (payroll_id, workflow_status, submitted_by, submitted_at, reviewed_by, reviewed_at, reviewer_comments)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [
          payrollId,
          payroll.workflow_status,
          submitted ? OWNER_USER_ID : null,
          submitted ? new Date().toISOString() : null,
          reviewed ? OWNER_USER_ID : null,
          reviewed ? new Date().toISOString() : null,
          comments
        ]
      );

      const lineItems = [
        ['earning', 'Basic Salary', structure.basic_salary],
        ['earning', 'House Rent Allowance', structure.hra],
        ...structure.earnings.map((item) => ['earning', item.name, item.amount]),
        ...(bonus > 0 ? [['earning', 'Bonus', bonus]] : []),
        ...structure.deductions.map((item) => ['deduction', item.name, item.amount])
      ];

      let displayOrder = 1;
      for (const [type, name, amount] of lineItems) {
        await client.query(
          `INSERT INTO payroll_line_items
             (payroll_id, component_type, component_name, amount, display_order)
           VALUES ($1,$2,$3,$4,$5)`,
          [payrollId, type, name, amount, displayOrder]
        );
        displayOrder += 1;
      }

      if (payroll.payment_status === 'paid') {
        await client.query(
          `INSERT INTO payroll_payments
             (payroll_id, payment_method, transaction_reference, payment_notes, recorded_by)
           VALUES ($1,'bank_transfer',$2,$3,$4)`,
          [
            payrollId,
            `NEFT-${payroll.period_end.replace(/-/g, '')}-${payroll.employee_id}`,
            'Monthly salary payout',
            OWNER_USER_ID
          ]
        );

        await client.query(
          `INSERT INTO payslip_versions
             (payroll_id, payslip_number, version_number, generated_by)
           VALUES ($1,$2,1,$3)`,
          [
            payrollId,
            `PS-${String(payrollId).padStart(4, '0')}-V1`,
            OWNER_USER_ID
          ]
        );
      }
    }

    await client.query('COMMIT');

    const summary = await client.query(
      `SELECT
         (SELECT COUNT(*) FROM payroll_records) AS payroll_records,
         (SELECT COUNT(*) FROM salary_structures) AS salary_structures,
         (SELECT COUNT(*) FROM payroll_approvals) AS approvals,
         (SELECT COUNT(*) FROM payroll_line_items) AS line_items,
         (SELECT COUNT(*) FROM payroll_payments) AS payments,
         (SELECT COUNT(*) FROM payslip_versions) AS payslips`
    );

    console.log('\nTest payroll data created:');
    console.table(summary.rows);
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('\nSeed failed:', error.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
};

run();
