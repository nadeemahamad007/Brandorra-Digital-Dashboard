import { notifyRoles, notifyUsers, notifyEmployee, formatNotificationMoney } from './notifications.js';

export function registerPayrollRoutes({
  app,
  pool,
  requireDatabase,
  requireAuth,
  requirePermission,
  writeAuditTransaction
}) {
  const primaryOwnerEmail = 'digitalbrandorra@gmail.com';

  const sendError = (res, error) => {
    console.error('Payroll API error:', error.message);
    const status = Number.isInteger(error.status) ? error.status : 500;
    const message = status < 500 ? error.message : 'Payroll operation failed';
    return res.status(status).json({ error: message });
  };

  const isPrimaryOwner = async (client, userId) => {
    const result = await client.query(
      `SELECT user_id FROM app_users
       WHERE user_id = $1
         AND LOWER(TRIM(email)) = $2
         AND is_active = TRUE
       FOR UPDATE`,
      [userId, primaryOwnerEmail]
    );
    return result.rowCount === 1;
  };

  // Bank account details are captured by an admin when a payroll is created.
  // They are stored as a snapshot on the payroll record and never returned to
  // employee self-service endpoints.
  const normalizeBankDetails = (input = {}) => {
    const clean = (value) => {
      if (value === undefined || value === null) return null;
      const text = String(value).trim();
      return text === '' ? null : text;
    };

    const values = {
      bank_account_holder_name: clean(input.bank_account_holder_name),
      bank_name: clean(input.bank_name),
      bank_account_number: clean(input.bank_account_number),
      bank_ifsc_code: clean(input.bank_ifsc_code),
      bank_branch: clean(input.bank_branch)
    };

    if (values.bank_ifsc_code) {
      values.bank_ifsc_code = values.bank_ifsc_code.toUpperCase();
    }

    const maxLengths = {
      bank_account_holder_name: 150,
      bank_name: 150,
      bank_account_number: 34,
      bank_ifsc_code: 20,
      bank_branch: 150
    };

    for (const [field, maxLength] of Object.entries(maxLengths)) {
      if (values[field] && values[field].length > maxLength) {
        const error = new Error('Bank account details are too long');
        error.status = 400;
        throw error;
      }
    }

    if (values.bank_account_number && !/^\d{6,34}$/.test(values.bank_account_number)) {
      const error = new Error('Bank account number must contain 6 to 34 digits');
      error.status = 400;
      throw error;
    }

    if (values.bank_ifsc_code && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(values.bank_ifsc_code)) {
      const error = new Error('Enter a valid IFSC code (for example HDFC0001234)');
      error.status = 400;
      throw error;
    }

    return values;
  };

  const parseStructureItems = (value) => {
    if (typeof value === 'string') {
      try {
        value = JSON.parse(value);
      } catch {
        value = [];
      }
    }
    return Array.isArray(value) ? value : [];
  };

  // Build payslip line items from the employee's salary structure that is
  // effective for the payroll period. The saved gross/deduction totals stay
  // authoritative, so any manual adjustments appear as "Other" rows.
  const buildStructureLineItems = async (client, employeeId, periodEnd, totals) => {
    const result = await client.query(
      `SELECT * FROM salary_structures
       WHERE employee_id = $1
         AND is_active = TRUE
         AND effective_from <= $2
         AND (effective_to IS NULL OR effective_to >= $2)
       ORDER BY effective_from DESC, salary_structure_id DESC
       LIMIT 1`,
      [employeeId, periodEnd]
    );
    if (!result.rowCount) return [];

    const structure = result.rows[0];
    const items = [];
    let earningOrder = 1;

    const addEarning = (name, amount) => {
      if (amount > 0.004) {
        items.push({
          type: 'earning',
          name: String(name || 'Earning').slice(0, 120),
          amount,
          order: earningOrder++
        });
      }
    };

    addEarning('Basic Salary', Number(structure.basic_salary || 0));
    addEarning('House Rent Allowance', Number(structure.hra || 0));

    for (const item of parseStructureItems(structure.other_earnings)) {
      if ((item.type || 'fixed') !== 'fixed') continue;
      addEarning(item.name || 'Allowance', Number(item.amount || 0));
    }

    const bonus = Number(totals.bonus || 0);
    if (bonus > 0.004) addEarning('Bonus / Arrears', bonus);

    const earningTarget = Number(totals.gross || 0) + bonus;
    const earningSum = items.reduce((sum, item) => sum + item.amount, 0);
    const earningGap = earningTarget - earningSum;
    if (earningGap > 0.009) {
      addEarning('Other Earnings', earningGap);
    } else if (earningGap < -0.009 && earningSum > 0.004) {
      // Salary is prorated for days worked, so scale the named components down.
      const factor = earningTarget / earningSum;
      items.forEach(item => {
        item.amount = Math.round(item.amount * factor * 100) / 100;
      });
      const scaled = items.reduce((sum, item) => sum + item.amount, 0);
      const remainder = Math.round((earningTarget - scaled) * 100) / 100;
      if (Math.abs(remainder) >= 0.01) {
        const last = items[items.length - 1];
        last.amount = Math.max(0, Math.round((last.amount + remainder) * 100) / 100);
      }
    }

    let deductionOrder = 101;
    let structureDeductions = 0;
    for (const item of parseStructureItems(structure.recurring_deductions)) {
      if ((item.type || 'fixed') !== 'fixed') continue;
      const amount = Number(item.amount || 0);
      if (amount > 0.004) {
        items.push({
          type: 'deduction',
          name: String(item.name || 'Deduction').slice(0, 120),
          amount,
          order: deductionOrder++
        });
        structureDeductions += amount;
      }
    }

    const deductionTarget = Number(totals.deductions || 0);
    const deductionGap = deductionTarget - structureDeductions;
    if (deductionGap > 0.009) {
      items.push({
        type: 'deduction',
        name: 'Other Deductions',
        amount: deductionGap,
        order: deductionOrder
      });
    } else if (deductionGap < -0.009 && structureDeductions > 0.004) {
      const factor = deductionTarget / structureDeductions;
      const deductionRows = items.filter(item => item.type === 'deduction');
      deductionRows.forEach(item => {
        item.amount = Math.round(item.amount * factor * 100) / 100;
      });
      const scaled = deductionRows.reduce((sum, item) => sum + item.amount, 0);
      const remainder = Math.round((deductionTarget - scaled) * 100) / 100;
      if (Math.abs(remainder) >= 0.01) {
        const last = deductionRows[deductionRows.length - 1];
        last.amount = Math.max(0, Math.round((last.amount + remainder) * 100) / 100);
      }
    }

    return items;
  };

  const replacePayrollLineItems = async (client, payrollId, items) => {
    await client.query(
      `DELETE FROM payroll_line_items WHERE payroll_id = $1`,
      [payrollId]
    );

    for (const item of items) {
      await client.query(
        `INSERT INTO payroll_line_items
           (payroll_id, component_type, component_name, amount, display_order)
         VALUES ($1, $2, $3, $4, $5)`,
        [payrollId, item.type, item.name, item.amount, item.order]
      );
    }
  };

  const audit = async (client, req, action, entityType, entityId, details = {}) => {
    await writeAuditTransaction(client, {
      actorUserId: req.user.user_id,
      action,
      entityType,
      entityId,
      details,
      ipAddress: req.ip || null,
      requestId: req.requestId
    });
  };

  const payrollNoticeInfo = async (db, payrollId) => {
    try {
      const result = await db.query(
        `SELECT p.payroll_id, p.employee_id, p.period_end, p.net_pay, p.currency,
                e.full_name, e.employee_code, e.user_id
         FROM payroll_records p
         JOIN employees e ON e.employee_id = p.employee_id
         WHERE p.payroll_id = $1`,
        [payrollId]
      );
      return result.rows[0] || null;
    } catch {
      return null;
    }
  };

  const noticePeriodLabel = (value) => {
    if (!value) return '';
    const date = new Date(`${formatPdfDate(value)}T00:00:00`);
    return Number.isNaN(date.getTime())
      ? ''
      : date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  };

  const employeeNoticeLabel = (row) => {
    if (!row) return 'Employee';
    const name = row.full_name || `Employee #${row.employee_id}`;
    return row.employee_code ? `${name} (${row.employee_code})` : name;
  };

  const withTransaction = async (res, work) => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const result = await work(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      throw error;
    } finally {
      client.release();
    }
  };

  const manage = [requireDatabase, requireAuth, requirePermission('payroll.manage')];
  const view = [requireDatabase, requireAuth, requirePermission('payroll.view')];
  const ownPayslip = [requireDatabase, requireAuth, requirePermission('payroll.own_payslip')];

  // Payroll records
  app.get('/api/payroll', ...view, async (req, res) => {
    try {
      const values = [];
      const conditions = [];
      if (req.query.employee_id) {
        values.push(req.query.employee_id);
        conditions.push(`p.employee_id = $${values.length}`);
      }
      if (req.query.payment_status) {
        values.push(req.query.payment_status);
        conditions.push(`p.payment_status = $${values.length}`);
      }
      if (req.query.period_start) {
        values.push(req.query.period_start);
        conditions.push(`p.period_start >= $${values.length}`);
      }
      if (req.query.period_end) {
        values.push(req.query.period_end);
        conditions.push(`p.period_end <= $${values.length}`);
      }

      const result = await pool.query(
        `SELECT p.*, p.period_start::text AS period_start,
                p.period_end::text AS period_end,
                p.payment_date::text AS payment_date,
                e.full_name, e.employee_code,
                pa.workflow_status AS approval_status
         FROM payroll_records p
         JOIN employees e ON e.employee_id = p.employee_id
         LEFT JOIN payroll_approvals pa ON pa.payroll_id = p.payroll_id
         ${conditions.length ? 'WHERE ' + conditions.join(' AND ') : ''}
         ORDER BY p.period_end DESC, p.payroll_id DESC`,
        values
      );
      res.json({ records: result.rows });
    } catch (error) {
      sendError(res, error);
    }
  });

  // Only match numeric IDs here so static payroll routes registered below
  // (for example /api/payroll/my-payslips) are not shadowed by this handler.
  app.get('/api/payroll/:id(\\d+)', ...view, async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT p.*, p.period_start::text AS period_start,
                p.period_end::text AS period_end,
                p.payment_date::text AS payment_date,
                e.full_name, e.employee_code,
                pa.workflow_status AS approval_status,
                pa.reviewer_comments
         FROM payroll_records p
         JOIN employees e ON e.employee_id = p.employee_id
         LEFT JOIN payroll_approvals pa ON pa.payroll_id = p.payroll_id
         WHERE p.payroll_id = $1`,
        [req.params.id]
      );
      if (!result.rowCount) return res.status(404).json({ error: 'Payroll record not found' });

      const items = await pool.query(
        `SELECT * FROM payroll_line_items
         WHERE payroll_id = $1 ORDER BY display_order, payroll_line_item_id`,
        [req.params.id]
      );
      res.json({ ...result.rows[0], line_items: items.rows });
    } catch (error) {
      sendError(res, error);
    }
  });

  app.post('/api/payroll', ...manage, async (req, res) => {
    const { employee_id, period_start, period_end, gross_pay, deductions = 0, bonus = 0, currency = 'INR', days_worked } = req.body;
    const gross = Number(gross_pay);
    const deduct = Number(deductions);
    const extra = Number(bonus);
    if (!employee_id || !period_start || !period_end ||
        !Number.isFinite(gross) || !Number.isFinite(deduct) ||
        !Number.isFinite(extra) || gross < 0 || deduct < 0 || extra < 0 ||
        gross + extra < deduct) {
      return res.status(400).json({ error: 'Valid employee, period and payroll amounts are required' });
    }

    const days = days_worked === undefined || days_worked === null || days_worked === ''
      ? null : Number(days_worked);
    if (days !== null && (!Number.isFinite(days) || days < 0 || days > 31)) {
      return res.status(400).json({ error: 'days_worked must be between 0 and 31' });
    }

    let bank;
    try {
      bank = normalizeBankDetails(req.body);
    } catch (error) {
      return res.status(400).json({ error: error.message });
    }

    try {
      const record = await withTransaction(res, async (client) => {
        const employee = await client.query(
          `SELECT employee_id, bank_account_holder_name, bank_name,
                  bank_account_number, bank_ifsc_code, bank_branch
           FROM employees
           WHERE employee_id = $1 AND employment_status = 'active'`,
          [employee_id]
        );
        if (!employee.rowCount) {
          const error = new Error('Active employee not found');
          error.status = 404;
          throw error;
        }

        // Payroll keeps its own snapshot, but anything the admin left blank is
        // filled from the employee's bank master.
        const master = employee.rows[0];
        const bankSnapshot = {
          bank_account_holder_name:
            bank.bank_account_holder_name || master.bank_account_holder_name,
          bank_name: bank.bank_name || master.bank_name,
          bank_account_number:
            bank.bank_account_number || master.bank_account_number,
          bank_ifsc_code: bank.bank_ifsc_code || master.bank_ifsc_code,
          bank_branch: bank.bank_branch || master.bank_branch
        };

        const inserted = await client.query(
          `INSERT INTO payroll_records
           (employee_id, period_start, period_end, currency, gross_pay, deductions, bonus, net_pay, days_worked, payment_status,
            bank_account_holder_name, bank_name, bank_account_number, bank_ifsc_code, bank_branch)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'draft',$10,$11,$12,$13,$14)
           RETURNING *`,
          [employee_id, period_start, period_end, currency, gross, deduct, extra, gross + extra - deduct, days,
            bankSnapshot.bank_account_holder_name, bankSnapshot.bank_name, bankSnapshot.bank_account_number,
            bankSnapshot.bank_ifsc_code, bankSnapshot.bank_branch]
        );

        // First payroll run seeds the employee's bank master when it is empty.
        if (bankSnapshot.bank_account_number) {
          await client.query(
            `UPDATE employees
             SET bank_account_holder_name = COALESCE(bank_account_holder_name, $1),
                 bank_name = COALESCE(bank_name, $2),
                 bank_account_number = COALESCE(bank_account_number, $3),
                 bank_ifsc_code = COALESCE(bank_ifsc_code, $4),
                 bank_branch = COALESCE(bank_branch, $5)
             WHERE employee_id = $6`,
            [
              bankSnapshot.bank_account_holder_name,
              bankSnapshot.bank_name,
              bankSnapshot.bank_account_number,
              bankSnapshot.bank_ifsc_code,
              bankSnapshot.bank_branch,
              employee_id
            ]
          );
        }

        await client.query(
          `INSERT INTO payroll_approvals (payroll_id, workflow_status)
           VALUES ($1, 'draft')`,
          [inserted.rows[0].payroll_id]
        );

        const lineItems = await buildStructureLineItems(
          client,
          employee_id,
          period_end,
          { gross, deductions: deduct, bonus: extra }
        );
        await replacePayrollLineItems(client, inserted.rows[0].payroll_id, lineItems);

        await audit(client, req, 'payroll.created', 'payroll', inserted.rows[0].payroll_id);
        return inserted.rows[0];
      });
      res.status(201).json(record);
    } catch (error) {
      if (error.status) return res.status(error.status).json({ error: error.message });
      if (error.code === '23505') return res.status(409).json({ error: 'Payroll already exists for this employee and period' });
      sendError(res, error);
    }
  });

  app.patch('/api/payroll/:id', ...manage, async (req, res, next) => {
    if (!/^\d+$/.test(req.params.id)) return next();
    const {
      gross_pay, deductions, bonus, currency, days_worked,
      bank_account_holder_name, bank_name, bank_account_number,
      bank_ifsc_code, bank_branch
    } = req.body;
    try {
      const record = await withTransaction(res, async (client) => {
        const current = await client.query(
          `SELECT p.*, pa.workflow_status
           FROM payroll_records p
           JOIN payroll_approvals pa ON pa.payroll_id = p.payroll_id
           WHERE p.payroll_id = $1 FOR UPDATE OF p, pa`,
          [req.params.id]
        );
        if (!current.rowCount) {
          const error = new Error('Payroll record not found');
          error.status = 404;
          throw error;
        }
        if (!['draft', 'rejected'].includes(current.rows[0].workflow_status)) {
          const error = new Error('Only draft or rejected payroll can be edited');
          error.status = 409;
          throw error;
        }

        const old = current.rows[0];
        const gross = gross_pay === undefined ? Number(old.gross_pay) : Number(gross_pay);
        const deduct = deductions === undefined ? Number(old.deductions) : Number(deductions);
        const extra = bonus === undefined ? Number(old.bonus) : Number(bonus);
        if (![gross, deduct, extra].every(Number.isFinite) ||
            gross < 0 || deduct < 0 || extra < 0 || gross + extra < deduct) {
          const error = new Error('Invalid payroll amounts');
          error.status = 400;
          throw error;
        }

        const bank = normalizeBankDetails({
          bank_account_holder_name: bank_account_holder_name === undefined
            ? old.bank_account_holder_name : bank_account_holder_name,
          bank_name: bank_name === undefined ? old.bank_name : bank_name,
          bank_account_number: bank_account_number === undefined
            ? old.bank_account_number : bank_account_number,
          bank_ifsc_code: bank_ifsc_code === undefined ? old.bank_ifsc_code : bank_ifsc_code,
          bank_branch: bank_branch === undefined ? old.bank_branch : bank_branch
        });

        const masterResult = await client.query(
          `SELECT bank_account_holder_name, bank_name, bank_account_number,
                  bank_ifsc_code, bank_branch
           FROM employees WHERE employee_id = $1`,
          [old.employee_id]
        );
        const master = masterResult.rows[0] || {};
        const bankSnapshot = {
          bank_account_holder_name:
            bank.bank_account_holder_name || master.bank_account_holder_name,
          bank_name: bank.bank_name || master.bank_name,
          bank_account_number:
            bank.bank_account_number || master.bank_account_number,
          bank_ifsc_code: bank.bank_ifsc_code || master.bank_ifsc_code,
          bank_branch: bank.bank_branch || master.bank_branch
        };

        const days = days_worked === undefined
          ? (old.days_worked === null ? null : Number(old.days_worked))
          : (days_worked === null || days_worked === '' ? null : Number(days_worked));
        if (days !== null && (!Number.isFinite(days) || days < 0 || days > 31)) {
          const error = new Error('days_worked must be between 0 and 31');
          error.status = 400;
          throw error;
        }

        const updated = await client.query(
          `UPDATE payroll_records
           SET gross_pay=$1, deductions=$2, bonus=$3, net_pay=$4,
               currency=COALESCE($5,currency),
               days_worked=$6,
               bank_account_holder_name=$7, bank_name=$8, bank_account_number=$9,
               bank_ifsc_code=$10, bank_branch=$11,
               updated_at=NOW()
           WHERE payroll_id=$12 RETURNING *`,
          [gross, deduct, extra, gross + extra - deduct, currency || null, days,
            bankSnapshot.bank_account_holder_name, bankSnapshot.bank_name, bankSnapshot.bank_account_number,
            bankSnapshot.bank_ifsc_code, bankSnapshot.bank_branch, req.params.id]
        );

        if (bankSnapshot.bank_account_number) {
          await client.query(
            `UPDATE employees
             SET bank_account_holder_name = COALESCE(bank_account_holder_name, $1),
                 bank_name = COALESCE(bank_name, $2),
                 bank_account_number = COALESCE(bank_account_number, $3),
                 bank_ifsc_code = COALESCE(bank_ifsc_code, $4),
                 bank_branch = COALESCE(bank_branch, $5)
             WHERE employee_id = $6`,
            [
              bankSnapshot.bank_account_holder_name,
              bankSnapshot.bank_name,
              bankSnapshot.bank_account_number,
              bankSnapshot.bank_ifsc_code,
              bankSnapshot.bank_branch,
              old.employee_id
            ]
          );
        }
        await client.query(
          `UPDATE payroll_approvals
           SET workflow_status='draft', submitted_by=NULL, submitted_at=NULL,
               reviewed_by=NULL, reviewed_at=NULL, reviewer_comments=NULL, updated_at=NOW()
           WHERE payroll_id=$1`,
          [req.params.id]
        );

        const lineItems = await buildStructureLineItems(
          client,
          old.employee_id,
          old.period_end,
          { gross, deductions: deduct, bonus: extra }
        );
        await replacePayrollLineItems(client, req.params.id, lineItems);

        await audit(client, req, 'payroll.updated', 'payroll', req.params.id);
        return updated.rows[0];
      });
      res.json(record);
    } catch (error) {
      if (error.status) return res.status(error.status).json({ error: error.message });
      sendError(res, error);
    }
  });

  app.post('/api/payroll/:id/submit', ...manage, async (req, res) => {
    try {
      const result = await withTransaction(res, async (client) => {
        const record = await client.query(
          `SELECT p.payroll_id, p.payment_status, pa.workflow_status
           FROM payroll_records p
           JOIN payroll_approvals pa ON pa.payroll_id=p.payroll_id
           WHERE p.payroll_id=$1 FOR UPDATE OF p, pa`,
          [req.params.id]
        );
        if (!record.rowCount) {
          const error = new Error('Payroll record not found');
          error.status = 404;
          throw error;
        }
        if (!['draft', 'rejected'].includes(record.rows[0].workflow_status) ||
            record.rows[0].payment_status !== 'draft') {
          const error = new Error('This payroll record cannot be submitted');
          error.status = 409;
          throw error;
        }

        const updated = await client.query(
          `UPDATE payroll_approvals
           SET workflow_status='submitted', submitted_by=$1, submitted_at=NOW(),
               reviewed_by=NULL, reviewed_at=NULL, reviewer_comments=NULL, updated_at=NOW()
           WHERE payroll_id=$2 RETURNING *`,
          [req.user.user_id, req.params.id]
        );
        await audit(client, req, 'payroll.submitted', 'payroll', req.params.id);
        return updated.rows[0];
      });

      const info = await payrollNoticeInfo(pool, req.params.id);
      if (info) {
        await notifyRoles(pool, ['owner', 'hr'], {
          category: 'payroll',
          title: 'Payroll submitted for approval',
          body: `${employeeNoticeLabel(info)} · ${noticePeriodLabel(info.period_end)} · ${formatNotificationMoney(info.net_pay, info.currency)}`,
          tab: 'Payroll'
        }, { excludeUserId: req.user.user_id });
      }

      res.json(result);
    } catch (error) {
      if (error.status) return res.status(error.status).json({ error: error.message });
      sendError(res, error);
    }
  });

  // Final approval is restricted to the verified primary Owner account.
  app.patch('/api/payroll/:id/review', ...manage, async (req, res) => {
    const { decision, reviewer_comments = null } = req.body;
    if (!['approved', 'rejected'].includes(decision)) {
      return res.status(400).json({ error: 'Decision must be approved or rejected' });
    }
    try {
      const result = await withTransaction(res, async (client) => {
        if (!(await isPrimaryOwner(client, req.user.user_id))) {
          const error = new Error('Only the active primary Owner can approve or reject payroll');
          error.status = 403;
          throw error;
        }
        const record = await client.query(
          `SELECT p.payroll_id, p.payment_status, pa.workflow_status
           FROM payroll_records p
           JOIN payroll_approvals pa ON pa.payroll_id=p.payroll_id
           WHERE p.payroll_id=$1 FOR UPDATE OF p, pa`,
          [req.params.id]
        );
        if (!record.rowCount) {
          const error = new Error('Payroll record not found');
          error.status = 404;
          throw error;
        }
        if (record.rows[0].workflow_status !== 'submitted' ||
            record.rows[0].payment_status !== 'draft') {
          const error = new Error('Only submitted and unpaid payroll can be reviewed');
          error.status = 409;
          throw error;
        }
        const updated = await client.query(
          `UPDATE payroll_approvals
           SET workflow_status=$1, reviewed_by=$2, reviewed_at=NOW(),
               reviewer_comments=$3, updated_at=NOW()
           WHERE payroll_id=$4 RETURNING *`,
          [decision, req.user.user_id, reviewer_comments, req.params.id]
        );
        if (decision === 'approved') {
          await client.query(
            `UPDATE payroll_records SET payment_status='approved', updated_at=NOW()
             WHERE payroll_id=$1`,
            [req.params.id]
          );
        }
        await audit(client, req, `payroll.${decision}`, 'payroll', req.params.id, { reviewer_comments });
        return updated.rows[0];
      });

      const info = await payrollNoticeInfo(pool, req.params.id);
      if (info?.user_id) {
        await notifyUsers(pool, [info.user_id], {
          category: 'payroll',
          title: `Payroll ${decision}`,
          body: `${noticePeriodLabel(info.period_end)} · ${formatNotificationMoney(info.net_pay, info.currency)}`,
          tab: 'Payroll'
        });
      }

      res.json(result);
    } catch (error) {
      if (error.status) return res.status(error.status).json({ error: error.message });
      sendError(res, error);
    }
  });

  app.patch('/api/payroll/:id/payment', ...manage, async (req, res) => {
    const { payment_method = null, transaction_reference = null, payment_notes = null } = req.body;
    try {
      const result = await withTransaction(res, async (client) => {
        const record = await client.query(
          `SELECT payroll_id, payment_status FROM payroll_records
           WHERE payroll_id=$1 FOR UPDATE`,
          [req.params.id]
        );
        if (!record.rowCount) {
          const error = new Error('Payroll record not found');
          error.status = 404;
          throw error;
        }
        if (record.rows[0].payment_status !== 'approved') {
          const error = new Error('Only approved payroll can be marked paid');
          error.status = 409;
          throw error;
        }
        await client.query(
          `UPDATE payroll_records SET payment_status='paid', payment_date=CURRENT_DATE, updated_at=NOW()
           WHERE payroll_id=$1`,
          [req.params.id]
        );
        await client.query(
          `INSERT INTO payroll_payments
           (payroll_id, payment_method, transaction_reference, payment_notes, recorded_by)
           VALUES ($1,$2,$3,$4,$5)
           ON CONFLICT (payroll_id) DO UPDATE SET
             payment_method=EXCLUDED.payment_method,
             transaction_reference=EXCLUDED.transaction_reference,
             payment_notes=EXCLUDED.payment_notes,
             recorded_by=EXCLUDED.recorded_by,
             recorded_at=NOW()`,
          [req.params.id, payment_method, transaction_reference, payment_notes, req.user.user_id]
        );
        await audit(client, req, 'payroll.paid', 'payroll', req.params.id);
        const existingPayslip = await client.query(
          `SELECT payslip_version_id, payslip_number, version_number
           FROM payslip_versions
           WHERE payroll_id = $1
           ORDER BY version_number DESC
           LIMIT 1`,
          [req.params.id]
        );
        if (!existingPayslip.rowCount) {
          const payslipNumber = `PS-${String(req.params.id).padStart(4, '0')}-V1`;
          await client.query(
            `INSERT INTO payslip_versions
             (payroll_id, payslip_number, version_number, generated_by)
             VALUES ($1, $2, 1, $3)`,
            [req.params.id, payslipNumber, req.user.user_id]
          );
        }
        return { payroll_id: Number(req.params.id), payment_status: 'paid' };
      });

      const paidInfo = await payrollNoticeInfo(pool, req.params.id);
      if (paidInfo?.user_id) {
        await notifyUsers(pool, [paidInfo.user_id], {
          category: 'payroll',
          title: 'Salary paid',
          body: `${noticePeriodLabel(paidInfo.period_end)} · ${formatNotificationMoney(paidInfo.net_pay, paidInfo.currency)} credited. Your payslip is ready.`,
          tab: 'Payroll'
        });
      }

      res.json(result);
    } catch (error) {
      if (error.status) return res.status(error.status).json({ error: error.message });
      sendError(res, error);
    }
  });

  app.delete('/api/payroll/:id', ...manage, async (req, res, next) => {
    if (!/^\d+$/.test(req.params.id)) return next();
    try {
      const deleted = await withTransaction(res, async (client) => {
        const existing = await client.query(
          `SELECT payroll_id, employee_id, period_start, period_end, net_pay, payment_status
           FROM payroll_records
           WHERE payroll_id = $1 FOR UPDATE`,
          [req.params.id]
        );
        if (!existing.rowCount) {
          const error = new Error('Payroll record not found');
          error.status = 404;
          throw error;
        }
        await client.query(`DELETE FROM payroll_line_items WHERE payroll_id = $1`, [req.params.id]);
        await client.query(`DELETE FROM payroll_payments WHERE payroll_id = $1`, [req.params.id]);
        await client.query(`DELETE FROM payroll_approvals WHERE payroll_id = $1`, [req.params.id]);
        await client.query(`DELETE FROM payslip_versions WHERE payroll_id = $1`, [req.params.id]);
        await client.query(`DELETE FROM payroll_records WHERE payroll_id = $1`, [req.params.id]);
        await audit(client, req, 'payroll.deleted', 'payroll', req.params.id, existing.rows[0]);
        return existing.rows[0];
      });
      res.json({ deleted: true, payroll_id: Number(req.params.id), record: deleted });
    } catch (error) {
      if (error.status) return res.status(error.status).json({ error: error.message });
      sendError(res, error);
    }
  });

  // Optional PF policy and employee settings.
  app.get('/api/payroll/pf-policy', ...view, async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT * FROM payroll_pf_policy WHERE policy_id = 1`
      );
      if (!result.rowCount) {
        return res.status(404).json({ error: 'PF policy not configured' });
      }
      res.json(result.rows[0]);
    } catch (error) {
      sendError(res, error);
    }
  });

  app.patch('/api/payroll/pf-policy', ...manage, async (req, res) => {
    const {
      voluntary_pf_enabled,
      default_employee_rate,
      default_employer_rate,
      effective_from
    } = req.body;

    const validRate = value =>
      value === null ||
      (Number.isFinite(Number(value)) && Number(value) >= 0 && Number(value) <= 100);

    if (typeof voluntary_pf_enabled !== 'boolean' ||
        !validRate(default_employee_rate) ||
        !validRate(default_employer_rate) ||
        !/^\d{4}-\d{2}-\d{2}$/.test(effective_from || '')) {
      return res.status(400).json({ error: 'Valid PF policy settings are required' });
    }

    try {
      const result = await withTransaction(res, async client => {
        if (!(await isPrimaryOwner(client, req.user.user_id))) {
          const error = new Error('Only the active Primary Owner can change PF policy');
          error.status = 403;
          throw error;
        }

        const current = await client.query(
          `SELECT * FROM payroll_pf_policy WHERE policy_id = 1 FOR UPDATE`
        );

        if (!current.rowCount) {
          const error = new Error('PF policy not configured');
          error.status = 404;
          throw error;
        }

        const updated = await client.query(
          `UPDATE payroll_pf_policy
           SET voluntary_pf_enabled = $1,
               default_employee_rate = $2,
               default_employer_rate = $3,
               effective_from = $4,
               configured_by = $5,
               updated_at = NOW()
           WHERE policy_id = 1
           RETURNING *`,
          [
            voluntary_pf_enabled,
            default_employee_rate,
            default_employer_rate,
            effective_from,
            req.user.user_id
          ]
        );

        await client.query(
          `INSERT INTO payroll_pf_audit_log
           (entity_type, entity_id, action, old_values, new_values, changed_by)
           VALUES ('organisation', 1, 'updated', $1::jsonb, $2::jsonb, $3)`,
          [
            JSON.stringify(current.rows[0]),
            JSON.stringify(updated.rows[0]),
            req.user.user_id
          ]
        );

        await audit(client, req, 'payroll.pf_policy.updated', 'payroll_pf_policy', 1);
        return updated.rows[0];
      });

      res.json(result);
    } catch (error) {
      if (error.status) return res.status(error.status).json({ error: error.message });
      sendError(res, error);
    }
  });

  app.get('/api/payroll/pf-employees', ...view, async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT s.*, e.full_name, e.employee_code
         FROM employee_pf_settings s
         JOIN employees e ON e.employee_id = s.employee_id
         ORDER BY e.full_name`
      );
      res.json({ records: result.rows });
    } catch (error) {
      sendError(res, error);
    }
  });

  app.patch('/api/payroll/pf-employees/:employeeId', ...manage, async (req, res) => {
    const { voluntary_pf_enabled, employee_contribution_rate,
      employer_contribution_rate, effective_from } = req.body;

    const validRate = value =>
      value === null ||
      (Number.isFinite(Number(value)) && Number(value) >= 0 && Number(value) <= 100);

    if (!/^\d+$/.test(req.params.employeeId) ||
        typeof voluntary_pf_enabled !== 'boolean' ||
        !validRate(employee_contribution_rate) ||
        !validRate(employer_contribution_rate) ||
        !/^\d{4}-\d{2}-\d{2}$/.test(effective_from || '')) {
      return res.status(400).json({ error: 'Valid employee PF settings are required' });
    }

    try {
      const result = await withTransaction(res, async client => {
        if (!(await isPrimaryOwner(client, req.user.user_id))) {
          const error = new Error('Only the active Primary Owner can change employee PF settings');
          error.status = 403;
          throw error;
        }

        const employee = await client.query(
          `SELECT employee_id FROM employees
           WHERE employee_id = $1 AND employment_status = 'active'`,
          [req.params.employeeId]
        );

        if (!employee.rowCount) {
          const error = new Error('Active employee not found');
          error.status = 404;
          throw error;
        }

        const current = await client.query(
          `SELECT * FROM employee_pf_settings
           WHERE employee_id = $1 FOR UPDATE`,
          [req.params.employeeId]
        );

        const updated = await client.query(
          `INSERT INTO employee_pf_settings
           (employee_id, voluntary_pf_enabled, employee_contribution_rate,
            employer_contribution_rate, effective_from, configured_by)
           VALUES ($1,$2,$3,$4,$5,$6)
           ON CONFLICT (employee_id) DO UPDATE SET
             voluntary_pf_enabled = EXCLUDED.voluntary_pf_enabled,
             employee_contribution_rate = EXCLUDED.employee_contribution_rate,
             employer_contribution_rate = EXCLUDED.employer_contribution_rate,
             effective_from = EXCLUDED.effective_from,
             configured_by = EXCLUDED.configured_by,
             updated_at = NOW()
           RETURNING *`,
          [
            req.params.employeeId,
            voluntary_pf_enabled,
            employee_contribution_rate,
            employer_contribution_rate,
            effective_from,
            req.user.user_id
          ]
        );

        await client.query(
          `INSERT INTO payroll_pf_audit_log
           (entity_type, entity_id, action, old_values, new_values, changed_by)
           VALUES ('employee', $1, $2, $3::jsonb, $4::jsonb, $5)`,
          [
            req.params.employeeId,
            current.rowCount ? 'updated' : 'created',
            current.rowCount ? JSON.stringify(current.rows[0]) : null,
            JSON.stringify(updated.rows[0]),
            req.user.user_id
          ]
        );

        await audit(
          client, req, 'payroll.employee_pf.updated',
          'employee', req.params.employeeId
        );

        return updated.rows[0];
      });

      res.json(result);
    } catch (error) {
      if (error.status) return res.status(error.status).json({ error: error.message });
      sendError(res, error);
    }
  });
  // Salary structures
  app.get('/api/payroll/salary-structures', ...manage, async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT s.*, s.effective_from::text AS effective_from,
                e.full_name, e.employee_code
         FROM salary_structures s JOIN employees e ON e.employee_id=s.employee_id
         ORDER BY s.effective_from DESC, s.salary_structure_id DESC`
      );
      res.json({ records: result.rows });
    } catch (error) { sendError(res, error); }
  });

  app.post('/api/payroll/salary-structures', ...manage, async (req, res) => {
    const { employee_id, basic_salary, hra = 0, currency = 'INR',
      other_earnings = [], recurring_deductions = [], effective_from } = req.body;
    if (!employee_id || !effective_from ||
        !Number.isFinite(Number(basic_salary)) || Number(basic_salary) < 0 ||
        !Number.isFinite(Number(hra)) || Number(hra) < 0 ||
        !Array.isArray(other_earnings) || !Array.isArray(recurring_deductions)) {
      return res.status(400).json({ error: 'Invalid salary structure details' });
    }
    try {
      const result = await withTransaction(res, async (client) => {
        const inserted = await client.query(
          `INSERT INTO salary_structures
           (employee_id,basic_salary,hra,currency,other_earnings,recurring_deductions,effective_from,created_by)
           VALUES ($1,$2,$3,$4,$5::jsonb,$6::jsonb,$7,$8) RETURNING *`,
          [employee_id, basic_salary, hra, currency, JSON.stringify(other_earnings),
            JSON.stringify(recurring_deductions), effective_from, req.user.user_id]
        );
        await audit(client, req, 'salary_structure.created', 'salary_structure', inserted.rows[0].salary_structure_id);
        return inserted.rows[0];
      });

      await notifyEmployee(pool, result.employee_id, {
        category: 'payroll',
        title: 'Salary structure added',
        body: `Effective ${formatPdfDate(result.effective_from)} · ${formatNotificationMoney(result.basic_salary, result.currency || 'INR')} basic`,
        tab: 'Payroll'
      });

      res.status(201).json(result);
    } catch (error) { sendError(res, error); }
  });

  app.patch('/api/payroll/salary-structures/:id', ...manage, async (req, res) => {
    const { basic_salary, hra, currency, other_earnings, recurring_deductions, effective_to, is_active } = req.body;
    try {
      const result = await withTransaction(res, async (client) => {
        const updated = await client.query(
          `UPDATE salary_structures SET
             basic_salary=COALESCE($1,basic_salary),
             hra=COALESCE($2,hra),
             currency=COALESCE($3,currency),
             other_earnings=COALESCE($4::jsonb,other_earnings),
             recurring_deductions=COALESCE($5::jsonb,recurring_deductions),
             effective_to=COALESCE($6,effective_to),
             is_active=COALESCE($7,is_active),
             updated_at=NOW()
           WHERE salary_structure_id=$8 RETURNING *`,
          [basic_salary ?? null, hra ?? null, currency ?? null,
            other_earnings === undefined ? null : JSON.stringify(other_earnings),
            recurring_deductions === undefined ? null : JSON.stringify(recurring_deductions),
            effective_to ?? null, is_active ?? null, req.params.id]
        );
        if (!updated.rowCount) {
          const error = new Error('Salary structure not found');
          error.status = 404;
          throw error;
        }
        await audit(client, req, 'salary_structure.updated', 'salary_structure', req.params.id);
        return updated.rows[0];
      });

      await notifyEmployee(pool, result.employee_id, {
        category: 'payroll',
        title: 'Salary structure updated',
        body: `Effective ${formatPdfDate(result.effective_from)} · ${formatNotificationMoney(result.basic_salary, result.currency || 'INR')} basic`,
        tab: 'Payroll'
      });

      res.json(result);
    } catch (error) {
      if (error.status) return res.status(error.status).json({ error: error.message });
      sendError(res, error);
    }
  });

  app.delete('/api/payroll/salary-structures/:id', ...manage, async (req, res) => {
    if (!/^\d+$/.test(req.params.id)) {
      return res.status(400).json({ error: 'Invalid salary structure ID' });
    }
    try {
      const result = await withTransaction(res, async (client) => {
        const deleted = await client.query(
          `DELETE FROM salary_structures
           WHERE salary_structure_id = $1
           RETURNING salary_structure_id`,
          [req.params.id]
        );
        if (!deleted.rowCount) {
          const error = new Error('Salary structure not found');
          error.status = 404;
          throw error;
        }
        await audit(client, req, 'salary_structure.deleted', 'salary_structure', req.params.id);
        return deleted.rows[0];
      });
      res.json({ message: 'Salary structure deleted.', ...result });
    } catch (error) {
      if (error.status) return res.status(error.status).json({ error: error.message });
      sendError(res, error);
    }
  });

  // Salary advances
  app.get('/api/payroll/advances', ...manage, async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT a.*, e.full_name, e.employee_code
         FROM salary_advances a JOIN employees e ON e.employee_id=a.employee_id
         ORDER BY a.requested_at DESC`
      );
      res.json({ records: result.rows });
    } catch (error) { sendError(res, error); }
  });

  app.post('/api/payroll/advances', ...manage, async (req, res) => {
    const { employee_id, requested_amount, request_reason } = req.body;
    if (!employee_id || !Number.isFinite(Number(requested_amount)) || Number(requested_amount) <= 0) {
      return res.status(400).json({ error: 'Valid employee and requested amount are required' });
    }
    try {
      const result = await withTransaction(res, async (client) => {
        const inserted = await client.query(
          `INSERT INTO salary_advances (employee_id,requested_amount,request_reason)
           VALUES ($1,$2,$3) RETURNING *`,
          [employee_id, requested_amount, request_reason || null]
        );
        await audit(client, req, 'salary_advance.created', 'salary_advance', inserted.rows[0].advance_id);
        return inserted.rows[0];
      });
      res.status(201).json(result);
    } catch (error) { sendError(res, error); }
  });

  app.patch('/api/payroll/advances/:id/review', ...manage, async (req, res) => {
    const { decision, reviewer_comments = null, approved_amount = null, recovery_amount_per_month = null } = req.body;
    if (!['approved', 'rejected'].includes(decision)) {
      return res.status(400).json({ error: 'Decision must be approved or rejected' });
    }
    try {
      const result = await withTransaction(res, async (client) => {
        if (!(await isPrimaryOwner(client, req.user.user_id))) {
          const error = new Error('Only the active primary Owner can review salary advances');
          error.status = 403;
          throw error;
        }
        const updated = await client.query(
          `UPDATE salary_advances SET request_status=$1,
             approved_amount=$2, recovery_amount_per_month=$3,
             reviewed_by=$4, reviewed_at=NOW(), reviewer_comments=$5, updated_at=NOW()
           WHERE advance_id=$6 AND request_status='pending' RETURNING *`,
          [decision, decision === 'approved' ? (approved_amount || null) : null,
            decision === 'approved' ? (recovery_amount_per_month || null) : null,
            req.user.user_id, reviewer_comments, req.params.id]
        );
        if (!updated.rowCount) {
          const error = new Error('Pending salary advance not found');
          error.status = 404;
          throw error;
        }
        await audit(client, req, `salary_advance.${decision}`, 'salary_advance', req.params.id);
        return updated.rows[0];
      });
      res.json(result);
    } catch (error) {
      if (error.status) return res.status(error.status).json({ error: error.message });
      sendError(res, error);
    }
  });

  // Employee self-service payslips
  app.get('/api/payroll/my-payslips', ...ownPayslip, async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT p.payroll_id, p.period_start::text AS period_start, p.period_end::text AS period_end, p.currency,
                p.gross_pay, p.deductions, p.bonus, p.net_pay,
                p.payment_status, p.payment_date::text AS payment_date,
                pv.payslip_version_id, pv.payslip_number, pv.version_number
         FROM employees e
         JOIN payroll_records p ON p.employee_id=e.employee_id
         LEFT JOIN payslip_versions pv ON pv.payroll_id=p.payroll_id
         WHERE e.user_id=$1 AND p.payment_status='paid'
         ORDER BY p.period_end DESC, pv.version_number DESC`,
        [req.user.user_id]
      );
      res.json({ payslips: result.rows });
    } catch (error) { sendError(res, error); }
  });

  const formatPdfDate = (value) => {
    if (!value) return '';
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) {
      return value.slice(0, 10);
    }
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return String(value).slice(0, 10);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const streamPayrollPdf = async (res, row) => {
    const { default: PDFDocument } = await import('pdfkit');
    const fs = await import('node:fs');
    const pathModule = await import('node:path');
    const { fileURLToPath } = await import('node:url');

    const fmtNum = (val) => Number(val || 0).toFixed(2);
    const curr = String(row.currency || 'INR').toUpperCase();
    const periodDate = row.period_end ? new Date(`${formatPdfDate(row.period_end)}T00:00:00`) : null;
    const periodTitle = periodDate
      ? periodDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
      : 'Payslip';
    const periodLabel = periodDate
      ? periodTitle.toUpperCase()
      : 'PAYSLIP';

    const currentDir = pathModule.dirname(fileURLToPath(import.meta.url));
    const logoPath = pathModule.resolve(currentDir, '..', 'src', 'assets', 'brandorra-logo-circle.png');

    // A5 keeps the payslip compact and easy to print two-up on A4.
    const doc = new PDFDocument({ size: 'A5', margin: 28 });

    // Download name: Employee Name - Month Year - Company. No employee ID.
    const filePart = (value) => String(value || '')
      .replace(/[<>:"/\\|?*\u0000-\u001F]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 80);
    const fileName = [
      filePart(row.full_name) || 'Employee',
      filePart(periodTitle),
      'Brandorra Digital'
    ].filter(Boolean).join(' - ') + '.pdf';
    const asciiFileName = (fileName.replace(/[^\x20-\x7E]/g, '').replace(/\s+/g, ' ').trim()) || 'Payslip.pdf';

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${asciiFileName}"; filename*=UTF-8''${encodeURIComponent(fileName)}`
    );
    res.setHeader('Cache-Control', 'no-store');
    doc.pipe(res);

    const pageLeft = 30;
    const pageRight = 390;
    const pageWidth = pageRight - pageLeft;

    // Circular brand mark, as supplied in the approved artwork.
    try {
      if (fs.existsSync(logoPath)) {
        doc.image(logoPath, pageLeft, 26, { width: 62, height: 62 });
      }
    } catch {
      // The logo is optional; continue rendering the payslip without it.
    }

    doc.font('Helvetica-Bold').fontSize(14.5).fillColor('#111827')
      .text('BRANDORRA DIGITAL', 104, 32, { width: pageRight - 104, align: 'right' });
    doc.font('Helvetica').fontSize(8.5).fillColor('#4b5563')
      .text(`PAYSLIP  ·  ${periodLabel}`, 104, 54, { width: pageRight - 104, align: 'right' });
    doc.font('Helvetica').fontSize(7).fillColor('#6b7280')
      .text('Brandorra Digital  |  Mumbai, India', 104, 68, { width: pageRight - 104, align: 'right' });

    doc.moveTo(pageLeft, 96).lineTo(pageRight, 96).strokeColor('#111827').lineWidth(0.9).stroke();

    const displayValue = (value) => {
      const text = value === null || value === undefined ? '' : String(value).trim();
      return text || '—';
    };

    const drawField = (label, value, x, y, width, labelSize = 6.6, valueSize = 7.4) => {
      doc.font('Helvetica-Bold').fontSize(labelSize).fillColor('#374151')
        .text(`${label}: `, x, y, { continued: true, width })
        .font('Helvetica').fontSize(valueSize).fillColor('#111827')
        .text(displayValue(value), { width });
    };

    let y = 104;

    // Employee details, six compact rows in two columns.
    const employeeTop = y;
    const employeeRows = [
      ['EMP NO', row.employee_code || (row.employee_id ? `EMP-${row.employee_id}` : ''),
        'NAME', row.full_name],
      ['EMP DOJ', formatPdfDate(row.joining_date), 'GENDER', row.gender],
      ['EMP PAN', row.pan_number, 'UAN', row.uan_number],
      ['ESIC NO', row.esic_number, 'LOCATION', row.work_location],
      ['DESIGNATION', row.job_title,
        'DAYS WORKED', row.days_worked === null || row.days_worked === undefined
          ? '' : Number(row.days_worked)],
      ['LVNG DATE', formatPdfDate(row.leaving_date), '', '']
    ];
    const employeeHeight = 18 + employeeRows.length * 13 + 4;
    doc.roundedRect(pageLeft, employeeTop, pageWidth, employeeHeight, 4)
      .fillAndStroke('#fbfcfe', '#e5e7eb');
    doc.font('Helvetica-Bold').fontSize(6.8).fillColor('#6b7280')
      .text('EMPLOYEE DETAILS', pageLeft + 10, employeeTop + 7, { characterSpacing: 0.5 });

    employeeRows.forEach((fieldRow, index) => {
      const lineY = employeeTop + 19 + index * 13;
      for (let col = 0; col < 2; col++) {
        if (!fieldRow[col * 2]) continue;
        drawField(
          fieldRow[col * 2],
          fieldRow[col * 2 + 1],
          pageLeft + 10 + col * 178,
          lineY,
          158
        );
      }
    });
    y = employeeTop + employeeHeight + 8;

    const drawSideBox = (title, rows, x, width) => {
      const boxHeight = 16 + rows.length * 12 + 4;
      doc.roundedRect(x, y, width, boxHeight, 4).fillAndStroke('#fbfcfe', '#e5e7eb');
      doc.font('Helvetica-Bold').fontSize(6.4).fillColor('#6b7280')
        .text(title, x + 8, y + 6, { characterSpacing: 0.4 });
      rows.forEach(([label, value], index) => {
        drawField(label, value, x + 8, y + 17 + index * 12, width - 16, 6.1, 6.9);
      });
      return boxHeight;
    };

    // Payroll and bank details side by side to keep the page compact.
    const sideWidth = (pageWidth - 8) / 2;
    const payrollHeight = drawSideBox('PAYROLL DETAILS', [
      ['PAYSLIP NO', row.payslip_number || String(row.payslip_version_id || '')],
      ['PAYMENT STATUS', String(row.payment_status || 'paid').toUpperCase()],
      ['PERIOD', `${formatPdfDate(row.period_start)} to ${formatPdfDate(row.period_end)}`],
      ['PAYMENT DATE', formatPdfDate(row.payment_date)],
      ['CURRENCY', curr]
    ], pageLeft, sideWidth);

    const bankHeight = drawSideBox('BANK DETAILS', [
      ['BANK NAME', row.bank_name],
      ['BANK A/C NO', row.bank_account_number],
      ['ACCOUNT HOLDER', row.bank_account_holder_name],
      ['IFSC CODE', row.bank_ifsc_code],
      ['BRANCH', row.bank_branch]
    ], pageLeft + sideWidth + 8, sideWidth);

    y += Math.max(payrollHeight, bankHeight) + 10;

    const grossPay = Number(row.gross_pay || 0);
    const bonusPay = Number(row.bonus || 0);
    const grossTotal = grossPay + bonusPay;
    const deductionsAmt = Number(row.deductions || 0);
    const netPayAmt = Number(row.net_pay ?? (grossTotal - deductionsAmt));

    let lineItems = [];
    try {
      if (row.payroll_id) {
        const itemResult = await pool.query(
          `SELECT component_type, component_name, amount
           FROM payroll_line_items
           WHERE payroll_id = $1
           ORDER BY display_order, payroll_line_item_id`,
          [row.payroll_id]
        );
        lineItems = itemResult.rows;
      }
    } catch {
      lineItems = [];
    }

    // Older payrolls saved before structure-based line items existed have none.
    // Derive them from the salary structure so every payslip itemises earnings
    // and deductions the same way.
    if (!lineItems.length && row.employee_id) {
      try {
        let derived = await buildStructureLineItems(
          pool,
          row.employee_id,
          row.period_end,
          { gross: grossPay, deductions: deductionsAmt, bonus: bonusPay }
        );

        // Legacy records may not match the current structure totals. Scale the
        // derived rows so the payslip still adds up to the stored amounts.
        const scaleType = (type, target) => {
          const rows = derived.filter(item => item.type === type);
          const sum = rows.reduce((total, item) => total + item.amount, 0);
          if (!rows.length || sum <= 0.004 || Math.abs(sum - target) <= 0.009) {
            return;
          }

          const factor = target / sum;
          rows.forEach(item => {
            item.amount = Math.round(item.amount * factor * 100) / 100;
          });

          const scaled = rows.reduce((total, item) => total + item.amount, 0);
          const remainder = Math.round((target - scaled) * 100) / 100;
          if (Math.abs(remainder) >= 0.01) {
            const last = rows[rows.length - 1];
            last.amount = Math.max(0, Math.round((last.amount + remainder) * 100) / 100);
          }
        };

        scaleType('earning', grossTotal);
        scaleType('deduction', deductionsAmt);

        lineItems = derived.map(item => ({
          component_type: item.type,
          component_name: item.name,
          amount: item.amount
        }));
      } catch {
        lineItems = [];
      }
    }

    const earnings = lineItems
      .filter(item => item.component_type === 'earning')
      .map(item => ({ name: String(item.component_name || 'Earning').toUpperCase(), amount: Number(item.amount || 0) }));
    const deductions = lineItems
      .filter(item => item.component_type === 'deduction')
      .map(item => ({ name: String(item.component_name || 'Deduction').toUpperCase(), amount: Number(item.amount || 0) }));

    if (!earnings.length) {
      earnings.push({ name: 'GROSS PAY', amount: grossPay });
      if (bonusPay > 0.004) earnings.push({ name: 'BONUS / ARREARS', amount: bonusPay });
    } else if (bonusPay > 0.004 && !earnings.some(item => /BONUS|ARREAR/i.test(item.name))) {
      earnings.push({ name: 'BONUS / ARREARS', amount: bonusPay });
    }

    if (!deductions.length && deductionsAmt > 0.004) {
      deductions.push({ name: 'DEDUCTIONS', amount: deductionsAmt });
    }

    // Reconcile the itemised rows with the stored totals.
    const earningGap = grossTotal - earnings.reduce((sum, item) => sum + item.amount, 0);
    if (earningGap > 0.009) earnings.push({ name: 'OTHER EARNINGS', amount: earningGap });
    const deductionGap = deductionsAmt - deductions.reduce((sum, item) => sum + item.amount, 0);
    if (deductionGap > 0.009) deductions.push({ name: 'OTHER DEDUCTIONS', amount: deductionGap });

    const totalEarnings = earnings.reduce((sum, item) => sum + item.amount, 0);
    const totalDeductions = deductions.reduce((sum, item) => sum + item.amount, 0);
    const rowCount = Math.max(earnings.length, deductions.length, 1);
    const rowHeight = rowCount > 8 ? 11 : 13;

    // Earnings / deductions table.
    doc.rect(pageLeft, y, pageWidth, 17).fill('#f3f4f6');
    doc.font('Helvetica-Bold').fontSize(6.9).fillColor('#111827');
    doc.text('EARNINGS', pageLeft + 8, y + 5);
    doc.fontSize(6).text(`AMOUNT (${curr})`, pageLeft + 108, y + 6, { width: 48, align: 'right' });
    doc.fontSize(6.9).text('DEDUCTIONS', pageLeft + 167, y + 5);
    doc.fontSize(6).text(`AMOUNT (${curr})`, pageRight - 64, y + 6, { width: 56, align: 'right' });
    y += 17;

    doc.font('Helvetica').fontSize(7.1).fillColor('#111827');
    for (let index = 0; index < rowCount; index++) {
      const rowY = y + index * rowHeight;
      const earning = earnings[index];
      const deduction = deductions[index];

      if (earning) {
        doc.font('Helvetica').fontSize(7.1).fillColor('#111827')
          .text(earning.name, pageLeft + 8, rowY + 3, { width: 104, ellipsis: true });
        doc.text(fmtNum(earning.amount), pageLeft + 112, rowY + 3, { width: 44, align: 'right' });
      }

      if (deduction) {
        doc.font('Helvetica').fontSize(7.1).fillColor('#111827')
          .text(deduction.name, pageLeft + 167, rowY + 3, { width: 100, ellipsis: true });
        doc.text(fmtNum(deduction.amount), pageRight - 60, rowY + 3, { width: 52, align: 'right' });
      }

      doc.moveTo(pageLeft, rowY + rowHeight).lineTo(pageRight, rowY + rowHeight)
        .strokeColor('#eef1f6').lineWidth(0.4).stroke();
    }
    y += rowCount * rowHeight;

    // Totals row.
    doc.rect(pageLeft, y, pageWidth, 16).fill('#f9fafb');
    doc.font('Helvetica-Bold').fontSize(7.1).fillColor('#111827');
    doc.text('GROSS EARNINGS', pageLeft + 8, y + 5);
    doc.text(fmtNum(totalEarnings), pageLeft + 112, y + 5, { width: 44, align: 'right' });
    doc.text('TOTAL DEDUCTIONS', pageLeft + 167, y + 5);
    doc.text(fmtNum(totalDeductions), pageRight - 60, y + 5, { width: 52, align: 'right' });
    y += 16;

    doc.moveTo(pageLeft, y).lineTo(pageRight, y).strokeColor('#111827').lineWidth(0.8).stroke();
    y += 8;

    // Net pay highlight
    doc.roundedRect(pageLeft, y, pageWidth, 28, 3).fill('#111827');
    doc.font('Helvetica-Bold').fontSize(9).fillColor('#ffffff')
      .text('NET PAY', pageLeft + 10, y + 9);
    doc.fontSize(11.5)
      .text(`${curr} ${fmtNum(netPayAmt)}`, pageLeft + 180, y + 8, { width: pageWidth - 190, align: 'right' });
    y += 28 + 9;

    doc.font('Helvetica').fontSize(6.8).fillColor('#4b5563');
    doc.text(
      `*This is a computer generated payslip and does not require signature.  Generated on ${new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}.`,
      pageLeft,
      y
    );
    y += 13;

    doc.moveTo(pageLeft, y).lineTo(pageRight, y).strokeColor('#e5e7eb').lineWidth(0.5).stroke();
    doc.font('Helvetica-Bold').fontSize(6.2).fillColor('#9ca3af')
      .text('BRANDORRA DIGITAL', pageLeft, y + 4);
    doc.font('Helvetica').fontSize(6.2).fillColor('#9ca3af')
      .text('Confidential - for the named employee only', pageLeft + 120, y + 4, { width: pageWidth - 120, align: 'right' });

    doc.end();
  };

  // Employee self-service payslip download.
  app.get('/api/payroll/payslips/:payslipId/download', ...ownPayslip, async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT pv.payslip_version_id, pv.payslip_number, pv.version_number,
                p.payroll_id, p.period_start::text AS period_start, p.period_end::text AS period_end,
                p.currency, p.gross_pay, p.deductions, p.bonus, p.net_pay,
                p.payment_status, p.payment_date::text AS payment_date,
                p.bank_account_holder_name, p.bank_name, p.bank_account_number,
                p.bank_ifsc_code, p.bank_branch, p.days_worked,
                e.employee_id, e.user_id, e.employee_code, e.full_name,
                e.job_title, e.work_email, e.phone,
                e.joining_date::text AS joining_date, e.gender, e.pan_number,
                e.esic_number, e.uan_number, e.work_location,
                e.leaving_date::text AS leaving_date
         FROM payslip_versions pv
         JOIN payroll_records p ON p.payroll_id = pv.payroll_id
         JOIN employees e ON e.employee_id = p.employee_id
         WHERE pv.payslip_version_id = $1 AND e.user_id = $2`,
        [req.params.payslipId, req.user.user_id]
      );
      if (!result.rowCount) return res.status(404).json({ error: 'Payslip not found' });

      await streamPayrollPdf(res, result.rows[0]);
    } catch (error) {
      if (!res.headersSent) sendError(res, error);
    }
  });

  // Payroll managers and owners can download a PDF for any payroll record,
  // including draft and unpaid records.
  app.get('/api/payroll/:id(\\d+)/payslip', ...view, async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT COALESCE(pv.payslip_number, 'PS-' || LPAD(p.payroll_id::text, 4, '0') || '-V1') AS payslip_number,
                pv.payslip_version_id, pv.version_number,
                p.payroll_id, p.period_start::text AS period_start, p.period_end::text AS period_end,
                p.currency, p.gross_pay, p.deductions, p.bonus, p.net_pay,
                p.payment_status, p.payment_date::text AS payment_date,
                p.bank_account_holder_name, p.bank_name, p.bank_account_number,
                p.bank_ifsc_code, p.bank_branch, p.days_worked,
                e.employee_id, e.user_id, e.employee_code, e.full_name,
                e.job_title, e.work_email, e.phone,
                e.joining_date::text AS joining_date, e.gender, e.pan_number,
                e.esic_number, e.uan_number, e.work_location,
                e.leaving_date::text AS leaving_date
         FROM payroll_records p
         JOIN employees e ON e.employee_id = p.employee_id
         LEFT JOIN LATERAL (
           SELECT payslip_version_id, payslip_number, version_number
           FROM payslip_versions
           WHERE payroll_id = p.payroll_id
           ORDER BY version_number DESC
           LIMIT 1
         ) pv ON TRUE
         WHERE p.payroll_id = $1`,
        [req.params.id]
      );
      if (!result.rowCount) return res.status(404).json({ error: 'Payroll record not found' });

      await streamPayrollPdf(res, result.rows[0]);
    } catch (error) {
      if (!res.headersSent) sendError(res, error);
    }
  });
}
