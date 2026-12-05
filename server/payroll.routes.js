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
        `SELECT p.*, e.full_name, e.employee_code,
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

  app.get('/api/payroll/:id', ...view, async (req, res, next) => {
    if (!/^\d+$/.test(req.params.id)) return next();
    try {
      const result = await pool.query(
        `SELECT p.*, e.full_name, e.employee_code,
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
    const { employee_id, period_start, period_end, gross_pay, deductions = 0, bonus = 0, currency = 'INR' } = req.body;
    const gross = Number(gross_pay);
    const deduct = Number(deductions);
    const extra = Number(bonus);
    if (!employee_id || !period_start || !period_end ||
        !Number.isFinite(gross) || !Number.isFinite(deduct) ||
        !Number.isFinite(extra) || gross < 0 || deduct < 0 || extra < 0 ||
        gross + extra < deduct) {
      return res.status(400).json({ error: 'Valid employee, period and payroll amounts are required' });
    }

    try {
      const record = await withTransaction(res, async (client) => {
        const employee = await client.query(
          `SELECT employee_id FROM employees
           WHERE employee_id = $1 AND employment_status = 'active'`,
          [employee_id]
        );
        if (!employee.rowCount) {
          const error = new Error('Active employee not found');
          error.status = 404;
          throw error;
        }

        const inserted = await client.query(
          `INSERT INTO payroll_records
           (employee_id, period_start, period_end, currency, gross_pay, deductions, bonus, net_pay, payment_status)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'draft')
           RETURNING *`,
          [employee_id, period_start, period_end, currency, gross, deduct, extra, gross + extra - deduct]
        );

        await client.query(
          `INSERT INTO payroll_approvals (payroll_id, workflow_status)
           VALUES ($1, 'draft')`,
          [inserted.rows[0].payroll_id]
        );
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
    const { gross_pay, deductions, bonus, currency } = req.body;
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

        const updated = await client.query(
          `UPDATE payroll_records
           SET gross_pay=$1, deductions=$2, bonus=$3, net_pay=$4,
               currency=COALESCE($5,currency), updated_at=NOW()
           WHERE payroll_id=$6 RETURNING *`,
          [gross, deduct, extra, gross + extra - deduct, currency || null, req.params.id]
        );
        await client.query(
          `UPDATE payroll_approvals
           SET workflow_status='draft', submitted_by=NULL, submitted_at=NULL,
               reviewed_by=NULL, reviewed_at=NULL, reviewer_comments=NULL, updated_at=NOW()
           WHERE payroll_id=$1`,
          [req.params.id]
        );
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
        return { payroll_id: Number(req.params.id), payment_status: 'paid' };
      });
      res.json(result);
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
        `SELECT s.*, e.full_name, e.employee_code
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
      res.json(result);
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
        `SELECT p.payroll_id, p.period_start, p.period_end, p.currency,
                p.gross_pay, p.deductions, p.bonus, p.net_pay,
                p.payment_status, p.payment_date,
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

  app.get('/api/payroll/payslips/:payslipId/download', ...ownPayslip, async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT pv.payslip_version_id, p.payroll_id, e.user_id
         FROM payslip_versions pv
         JOIN payroll_records p ON p.payroll_id=pv.payroll_id
         JOIN employees e ON e.employee_id=p.employee_id
         WHERE pv.payslip_version_id=$1 AND e.user_id=$2`,
        [req.params.payslipId, req.user.user_id]
      );
      if (!result.rowCount) return res.status(404).json({ error: 'Payslip not found' });
      return res.status(501).json({ error: 'PDF payslip generation is not enabled yet' });
    } catch (error) { sendError(res, error); }
  });
}
