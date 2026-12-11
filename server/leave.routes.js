import { notifyRoles, notifyUsers } from './notifications.js';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const formatNoticeDate = (value) => {
  if (!value) return '';
  let date;
  if (value instanceof Date) {
    date = value;
  } else {
    const text = String(value);
    date = /^\d{4}-\d{2}-\d{2}/.test(text)
      ? new Date(`${text.slice(0, 10)}T00:00:00`)
      : new Date(text);
  }
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const formatNoticeRange = (start, end) => {
  const from = formatNoticeDate(start);
  const to = formatNoticeDate(end);
  if (!from) return to;
  return from === to ? from : `${from} to ${to}`;
};

const VALID_REVIEW_DECISIONS = new Set(['approve', 'reject']);
const VALID_STATUSES = new Set([
  'pending',
  'approved',
  'rejected',
  'cancelled',
]);

function isValidDate(value) {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function isValidId(value) {
  return typeof value === 'string' && /^[1-9]\d*$/.test(value);
}

function parsePagination(value, fallback, maximum) {
  if (value === undefined) return fallback;

  if (typeof value !== 'string' || !/^\d+$/.test(value)) {
    return null;
  }

  const parsed = Number(value);

  if (!Number.isSafeInteger(parsed) || parsed < 0 || parsed > maximum) {
    return null;
  }

  return parsed;
}

async function getEmployeeForUser(pool, userId) {
  const result = await pool.query(
    `SELECT employee_id, department_id, employment_status, full_name
     FROM employees
     WHERE user_id = $1
     LIMIT 1`,
    [userId]
  );

  return result.rows[0] || null;
}

async function rollback(client) {
  await client.query('ROLLBACK').catch(() => {});
}

function sendServerError(res, error, message, requestId) {
  console.error(message, error.message);

  return res.status(500).json({
    error: 'Unable to process the leave request.',
    requestId,
  });
}

export function registerLeaveRoutes({
  app,
  pool,
  requireDatabase,
  requireAuth,
  requirePermission,
  getUserRoles,
  getManagerDepartmentId,
  writeAuditTransaction,
}) {
  // Submit a leave request for the authenticated employee.
  app.post(
    '/api/leave',
    requireDatabase,
    requireAuth,
    requirePermission('leave.request'),
    async (req, res) => {
      let client;

      try {
        const { leave_type, start_date, end_date, reason } = req.body || {};

        if (
          typeof leave_type !== 'string' ||
          leave_type.trim().length === 0 ||
          leave_type.trim().length > 100
        ) {
          return res.status(400).json({
            error: 'A valid leave_type is required.',
            requestId: req.requestId,
          });
        }

        if (!isValidDate(start_date) || !isValidDate(end_date)) {
          return res.status(400).json({
            error: 'Start and end dates must use YYYY-MM-DD.',
            requestId: req.requestId,
          });
        }

        if (end_date < start_date) {
          return res.status(400).json({
            error: 'End date cannot be before start date.',
            requestId: req.requestId,
          });
        }

        if (
          reason !== undefined &&
          reason !== null &&
          (typeof reason !== 'string' || reason.length > 2000)
        ) {
          return res.status(400).json({
            error: 'Reason must be text with a maximum of 2000 characters.',
            requestId: req.requestId,
          });
        }

        const employee = await getEmployeeForUser(
          pool,
          req.user.user_id
        );

        if (!employee || employee.employment_status !== 'active') {
          return res.status(403).json({
            error: 'An active employee profile is required.',
            requestId: req.requestId,
          });
        }

        client = await pool.connect();
        await client.query('BEGIN');

        // leave_request_id is GENERATED ALWAYS AS IDENTITY.
        const result = await client.query(
          `INSERT INTO leave_requests
             (employee_id, leave_type, start_date, end_date, reason)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING *`,
          [
            employee.employee_id,
            leave_type.trim(),
            start_date,
            end_date,
            reason?.trim() || null,
          ]
        );

        const request = result.rows[0];

        await writeAuditTransaction(client, {
          actorUserId: req.user.user_id,
          action: 'leave_request_created',
          entityType: 'leave_request',
          entityId: request.leave_request_id,
          details: {
            employee_id: employee.employee_id,
            leave_type: request.leave_type,
            start_date: request.start_date,
            end_date: request.end_date,
            request_status: request.request_status,
          },
          ipAddress: req.ip || null,
          requestId: req.requestId,
        });

        await client.query('COMMIT');

        await notifyRoles(pool, ['owner', 'hr'], {
          category: 'leave',
          title: `${employee.full_name || `Employee #${employee.employee_id}`} applied for ${request.leave_type}`,
          body: formatNoticeRange(request.start_date, request.end_date),
          tab: 'Attendance & Leave'
        }, { excludeUserId: req.user.user_id });

        return res.status(201).json({
          message: 'Leave request submitted successfully.',
          leave_request: request,
        });
      } catch (error) {
        if (client) await rollback(client);

        return sendServerError(
          res,
          error,
          'Leave request submission failed:',
          req.requestId
        );
      } finally {
        client?.release();
      }
    }
  );

  // View the authenticated employee's own leave history.
  app.get(
    '/api/leave/my',
    requireDatabase,
    requireAuth,
    requirePermission('leave.view'),
    async (req, res) => {
      try {
        const employee = await getEmployeeForUser(
          pool,
          req.user.user_id
        );

        if (!employee) {
          return res.status(404).json({
            error: 'Employee profile not found.',
            requestId: req.requestId,
          });
        }

        const result = await pool.query(
          `SELECT *
           FROM leave_requests
           WHERE employee_id = $1
           ORDER BY created_at DESC, leave_request_id DESC`,
          [employee.employee_id]
        );

        return res.json({
          count: result.rowCount,
          leave_requests: result.rows,
        });
      } catch (error) {
        return sendServerError(
          res,
          error,
          'Leave history retrieval failed:',
          req.requestId
        );
      }
    }
  );

  // Role-based leave listing.
  // Owner, HR and Payroll: all requests.
  // Manager: department requests.
  // Employee: own requests only.
  app.get(
    '/api/leave',
    requireDatabase,
    requireAuth,
    requirePermission('leave.view'),
    async (req, res) => {
      try {
        const limit = parsePagination(req.query.limit, 50, 100);
        const offset = parsePagination(req.query.offset, 0, 100000);

        if (limit === null || offset === null) {
          return res.status(400).json({
            error: 'Invalid pagination. Limit must be 0-100 and offset must be 0-100000.',
            requestId: req.requestId,
          });
        }

        const roles = await getUserRoles(req.user.user_id);

        const hasAllAccess =
          roles.includes('owner') ||
          roles.includes('hr') ||
          roles.includes('payroll');

        const isManager =
          roles.includes('manager') && !hasAllAccess;

        const conditions = [];
        const values = [];

        if (!hasAllAccess && isManager) {
          const departmentId = await getManagerDepartmentId(
            req.user.user_id
          );

          if (!departmentId) {
            return res.status(403).json({
              error: 'Manager department is not configured.',
              requestId: req.requestId,
            });
          }

          values.push(departmentId);
          conditions.push(`e.department_id = $${values.length}`);
        } else if (!hasAllAccess) {
          const employee = await getEmployeeForUser(
            pool,
            req.user.user_id
          );

          if (!employee) {
            return res.status(404).json({
              error: 'Employee profile not found.',
              requestId: req.requestId,
            });
          }

          values.push(employee.employee_id);
          conditions.push(`lr.employee_id = $${values.length}`);
        }

        if (req.query.status !== undefined) {
          if (
            typeof req.query.status !== 'string' ||
            !VALID_STATUSES.has(req.query.status)
          ) {
            return res.status(400).json({
              error: 'Invalid leave request status.',
              requestId: req.requestId,
            });
          }

          values.push(req.query.status);
          conditions.push(`lr.request_status = $${values.length}`);
        }

        const whereClause = conditions.length
          ? `WHERE ${conditions.join(' AND ')}`
          : '';

        values.push(limit);
        const limitPosition = values.length;

        values.push(offset);
        const offsetPosition = values.length;

        const result = await pool.query(
  `SELECT
      lr.*,
      e.department_id,
      e.full_name AS employee_name,
      e.employee_code
   FROM leave_requests lr
   JOIN employees e
     ON e.employee_id = lr.employee_id
   ${whereClause}
   ORDER BY lr.created_at DESC, lr.leave_request_id DESC
   LIMIT $${limitPosition}
   OFFSET $${offsetPosition}`,
  values
);

        return res.json({
          count: result.rowCount,
          limit,
          offset,
          leave_requests: result.rows,
        });
      } catch (error) {
        return sendServerError(
          res,
          error,
          'Leave listing failed:',
          req.requestId
        );
      }
    }
  );

  // View one request with role and ownership restrictions.
  app.get(
    '/api/leave/:id',
    requireDatabase,
    requireAuth,
    requirePermission('leave.view'),
    async (req, res) => {
      try {
        if (!isValidId(req.params.id)) {
          return res.status(400).json({
            error: 'Invalid leave request ID.',
            requestId: req.requestId,
          });
        }

        const result = await pool.query(
          `SELECT lr.*, e.department_id, e.user_id AS employee_user_id
           FROM leave_requests lr
           JOIN employees e
             ON e.employee_id = lr.employee_id
           WHERE lr.leave_request_id = $1`,
          [req.params.id]
        );

        if (result.rowCount === 0) {
          return res.status(404).json({
            error: 'Leave request not found.',
            requestId: req.requestId,
          });
        }

        const request = result.rows[0];
        const roles = await getUserRoles(req.user.user_id);

        const hasAllAccess =
          roles.includes('owner') ||
          roles.includes('hr') ||
          roles.includes('payroll');

        const isManager =
          roles.includes('manager') && !hasAllAccess;

        if (!hasAllAccess && isManager) {
          const departmentId = await getManagerDepartmentId(
            req.user.user_id
          );

          if (
            !departmentId ||
            Number(departmentId) !== Number(request.department_id)
          ) {
            return res.status(403).json({
              error: 'You cannot view requests outside your department.',
              requestId: req.requestId,
            });
          }
        } else if (
          !hasAllAccess &&
          Number(request.employee_user_id) !== Number(req.user.user_id)
        ) {
          return res.status(403).json({
            error: 'You can only view your own leave requests.',
            requestId: req.requestId,
          });
        }

        delete request.employee_user_id;

        return res.json({ leave_request: request });
      } catch (error) {
        return sendServerError(
          res,
          error,
          'Leave request retrieval failed:',
          req.requestId
        );
      }
    }
  );

  // Approve or reject a pending request.
  app.patch(
    '/api/leave/:id/review',
    requireDatabase,
    requireAuth,
    requirePermission('leave.manage'),
    async (req, res) => {
      let client;

      try {
        if (!isValidId(req.params.id)) {
          return res.status(400).json({
            error: 'Invalid leave request ID.',
            requestId: req.requestId,
          });
        }

        const { decision, reviewer_comments } = req.body || {};

        if (
          typeof decision !== 'string' ||
          !VALID_REVIEW_DECISIONS.has(decision)
        ) {
          return res.status(400).json({
            error: 'Decision must be approve or reject.',
            requestId: req.requestId,
          });
        }

        if (
          reviewer_comments !== undefined &&
          reviewer_comments !== null &&
          (typeof reviewer_comments !== 'string' ||
            reviewer_comments.length > 2000)
        ) {
          return res.status(400).json({
            error: 'Reviewer comments must be text with a maximum of 2000 characters.',
            requestId: req.requestId,
          });
        }

        const roles = await getUserRoles(req.user.user_id);

        const isOwnerOrHr =
          roles.includes('owner') || roles.includes('hr');

        const isManager =
          roles.includes('manager') && !isOwnerOrHr;

        const departmentId = isManager
          ? await getManagerDepartmentId(req.user.user_id)
          : null;

        if (isManager && !departmentId) {
          return res.status(403).json({
            error: 'Manager department is not configured.',
            requestId: req.requestId,
          });
        }

        client = await pool.connect();
        await client.query('BEGIN');

        const existing = await client.query(
          `SELECT lr.*, e.department_id, e.user_id AS employee_user_id
           FROM leave_requests lr
           JOIN employees e
             ON e.employee_id = lr.employee_id
           WHERE lr.leave_request_id = $1
           FOR UPDATE OF lr`,
          [req.params.id]
        );

        if (existing.rowCount === 0) {
          await rollback(client);

          return res.status(404).json({
            error: 'Leave request not found.',
            requestId: req.requestId,
          });
        }

        const current = existing.rows[0];

        if (
          isManager &&
          Number(current.department_id) !== Number(departmentId)
        ) {
          await rollback(client);

          return res.status(403).json({
            error: 'You cannot review requests outside your department.',
            requestId: req.requestId,
          });
        }

        if (
          Number(current.employee_user_id) === Number(req.user.user_id)
        ) {
          await rollback(client);

          return res.status(403).json({
            error: 'You cannot approve or reject your own leave request.',
            requestId: req.requestId,
          });
        }

        if (current.request_status !== 'pending') {
          await rollback(client);

          return res.status(409).json({
            error: 'Only pending leave requests can be reviewed.',
            requestId: req.requestId,
          });
        }

        const newStatus =
          decision === 'approve' ? 'approved' : 'rejected';

        const updated = await client.query(
          `UPDATE leave_requests
           SET request_status = $1,
               reviewed_by = $2,
               reviewed_at = NOW(),
               reviewer_comments = $3
           WHERE leave_request_id = $4
           RETURNING *`,
          [
            newStatus,
            req.user.user_id,
            reviewer_comments?.trim() || null,
            req.params.id,
          ]
        );

        const request = updated.rows[0];

        await writeAuditTransaction(client, {
          actorUserId: req.user.user_id,
          action: decision === 'approve'
            ? 'leave_request_approved'
            : 'leave_request_rejected',
          entityType: 'leave_request',
          entityId: request.leave_request_id,
          details: {
            previous_status: current.request_status,
            new_status: request.request_status,
            employee_id: request.employee_id,
            reviewer_comments: request.reviewer_comments,
          },
          ipAddress: req.ip || null,
          requestId: req.requestId,
        });

        await client.query('COMMIT');

        if (current.employee_user_id) {
          await notifyUsers(pool, [current.employee_user_id], {
            category: 'leave',
            title: `Leave request ${newStatus}`,
            body: `${request.leave_type} · ${formatNoticeRange(request.start_date, request.end_date)}`,
            tab: 'Attendance & Leave'
          });
        }

        return res.json({
          message: `Leave request ${newStatus} successfully.`,
          leave_request: request,
        });
      } catch (error) {
        if (client) await rollback(client);

        return sendServerError(
          res,
          error,
          'Leave review failed:',
          req.requestId
        );
      } finally {
        client?.release();
      }
    }
  );

  // An employee may cancel only their own pending request.
  app.patch(
    '/api/leave/:id/cancel',
    requireDatabase,
    requireAuth,
    requirePermission('leave.request'),
    async (req, res) => {
      let client;

      try {
        if (!isValidId(req.params.id)) {
          return res.status(400).json({
            error: 'Invalid leave request ID.',
            requestId: req.requestId,
          });
        }

        const employee = await getEmployeeForUser(
          pool,
          req.user.user_id
        );

        if (!employee) {
          return res.status(404).json({
            error: 'Employee profile not found.',
            requestId: req.requestId,
          });
        }

        client = await pool.connect();
        await client.query('BEGIN');

        const existing = await client.query(
          `SELECT *
           FROM leave_requests
           WHERE leave_request_id = $1
           FOR UPDATE`,
          [req.params.id]
        );

        if (
          existing.rowCount === 0 ||
          Number(existing.rows[0].employee_id) !==
            Number(employee.employee_id)
        ) {
          await rollback(client);

          return res.status(404).json({
            error: 'Leave request not found.',
            requestId: req.requestId,
          });
        }

        const current = existing.rows[0];

        if (current.request_status !== 'pending') {
          await rollback(client);

          return res.status(409).json({
            error: 'Only pending leave requests can be cancelled.',
            requestId: req.requestId,
          });
        }

        const updated = await client.query(
          `UPDATE leave_requests
           SET request_status = 'cancelled'
           WHERE leave_request_id = $1
           RETURNING *`,
          [req.params.id]
        );

        const request = updated.rows[0];

        await writeAuditTransaction(client, {
          actorUserId: req.user.user_id,
          action: 'leave_request_cancelled',
          entityType: 'leave_request',
          entityId: request.leave_request_id,
          details: {
            previous_status: current.request_status,
            new_status: request.request_status,
            employee_id: request.employee_id,
          },
          ipAddress: req.ip || null,
          requestId: req.requestId,
        });

        await client.query('COMMIT');

        return res.json({
          message: 'Leave request cancelled successfully.',
          leave_request: request,
        });
      } catch (error) {
        if (client) await rollback(client);

        return sendServerError(
          res,
          error,
          'Leave cancellation failed:',
          req.requestId
        );
      } finally {
        client?.release();
      }
    }
  );
}
