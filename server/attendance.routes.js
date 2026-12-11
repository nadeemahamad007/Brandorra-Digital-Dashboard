import { notifyRoles, notifyEmployee } from './notifications.js';

const VALID_STATUSES = new Set([
  'present',
  'absent',
  'half_day',
  'holiday',
  'on_leave',
]);

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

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

function parseTimestamp(value) {
  if (value === null) return null;

  if (typeof value !== 'string' || value.trim() === '') {
    return undefined;
  }

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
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

const formatAttendanceTime = (value) => {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Kolkata'
      });
};

const formatAttendanceDate = (value) => {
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

function validateDateFilters(req, res) {
  const { from, to } = req.query;

  if (from && !isValidDate(from)) {
    res.status(400).json({ error: 'Invalid from date. Use YYYY-MM-DD.' });
    return false;
  }

  if (to && !isValidDate(to)) {
    res.status(400).json({ error: 'Invalid to date. Use YYYY-MM-DD.' });
    return false;
  }

  if (from && to && from > to) {
    res.status(400).json({ error: 'From date cannot be after to date.' });
    return false;
  }

  return true;
}

export function registerAttendanceRoutes({
  app,
  pool,
  requireDatabase,
  requireAuth,
  requirePermission,
  requireOwner,
  getUserRoles,
  getManagerDepartmentId,
  writeAuditTransaction,
}) {
  // Employee check-in.
    // Employee check-in.
  app.post(
    '/api/attendance/check-in',
    requireDatabase,
    requireAuth,
    requirePermission('attendance.self_manage'),
    async (req, res) => {
      const client = await pool.connect();

      try {
        const employee = await getEmployeeForUser(pool, req.user.user_id);

        if (!employee || employee.employment_status !== 'active') {
          return res.status(403).json({
            error: 'An active employee account is required.',
            requestId: req.requestId,
          });
        }

        await client.query('BEGIN');

        const result = await client.query(
          `INSERT INTO attendance
             (employee_id, attendance_date, check_in, attendance_status)
           VALUES (
             $1,
             (NOW() AT TIME ZONE 'Asia/Kolkata')::date,
             NOW(),
             'present'
           )
           ON CONFLICT (employee_id, attendance_date) DO NOTHING
           RETURNING attendance_id, employee_id, attendance_date,
                     check_in, check_out, attendance_status`,
          [employee.employee_id]
        );

        if (result.rowCount === 0) {
          await client.query('ROLLBACK');

          return res.status(409).json({
            error: 'Attendance already exists for today. Contact HR or the Owner if correction is required.',
            requestId: req.requestId,
          });
        }

        await writeAuditTransaction(client, {
          actorUserId: req.user.user_id,
          action: 'attendance_checked_in',
          entityType: 'attendance',
          entityId: result.rows[0].attendance_id,
          details: {
            employee_id: employee.employee_id,
            attendance_date: result.rows[0].attendance_date,
            check_in: result.rows[0].check_in,
          },
          ipAddress: req.ip || null,
          requestId: req.requestId,
        });

        await client.query('COMMIT');

        await notifyRoles(pool, ['owner', 'hr'], {
          category: 'attendance',
          title: `${employee.full_name || `Employee #${employee.employee_id}`} checked in`,
          body: `${formatAttendanceTime(result.rows[0].check_in) || 'Today'} · ${formatAttendanceDate(result.rows[0].attendance_date)}`,
          tab: 'Attendance & Leave'
        }, { excludeUserId: req.user.user_id });

        return res.status(201).json({
          message: 'Check-in recorded successfully.',
          attendance: result.rows[0],
        });
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});

        console.error('Attendance check-in failed:', error.message);

        return res.status(500).json({
          error: 'Unable to record check-in.',
          requestId: req.requestId,
        });
      } finally {
        client.release();
      }
    }
  );

  // Employee check-out. Supports an overnight shift by closing
  // the latest open attendance record rather than creating a new one.
  app.post(
    '/api/attendance/check-out',
    requireDatabase,
    requireAuth,
    requirePermission('attendance.self_manage'),
    async (req, res) => {
      const client = await pool.connect();

      try {
        const employee = await getEmployeeForUser(pool, req.user.user_id);

        if (!employee || employee.employment_status !== 'active') {
          return res.status(403).json({
            error: 'An active employee account is required.',
            requestId: req.requestId,
          });
        }

        await client.query('BEGIN');

        const openRecord = await client.query(
          `SELECT attendance_id
           FROM attendance
           WHERE employee_id = $1
             AND check_in IS NOT NULL
             AND check_out IS NULL
           ORDER BY attendance_date DESC, check_in DESC
           LIMIT 1
           FOR UPDATE`,
          [employee.employee_id]
        );

        if (openRecord.rowCount === 0) {
          await client.query('ROLLBACK');

          return res.status(409).json({
            error: 'No open check-in record was found.',
            requestId: req.requestId,
          });
        }

                const result = await client.query(
          `UPDATE attendance
           SET check_out = NOW()
           WHERE attendance_id = $1
             AND check_out IS NULL
           RETURNING attendance_id, employee_id, attendance_date,
                     check_in, check_out, attendance_status`,
          [openRecord.rows[0].attendance_id]
        );

        if (result.rowCount === 0) {
          await client.query('ROLLBACK');

          return res.status(409).json({
            error: 'Attendance check-out could not be completed.',
            requestId: req.requestId,
          });
        }

        await writeAuditTransaction(client, {
          actorUserId: req.user.user_id,
          action: 'attendance_checked_out',
          entityType: 'attendance',
          entityId: result.rows[0].attendance_id,
          details: {
            employee_id: employee.employee_id,
            attendance_date: result.rows[0].attendance_date,
            check_in: result.rows[0].check_in,
            check_out: result.rows[0].check_out,
          },
          ipAddress: req.ip || null,
          requestId: req.requestId,
        });

        await client.query('COMMIT');

        await notifyRoles(pool, ['owner', 'hr'], {
          category: 'attendance',
          title: `${employee.full_name || `Employee #${employee.employee_id}`} checked out`,
          body: `${formatAttendanceTime(result.rows[0].check_out) || 'Today'} · ${formatAttendanceDate(result.rows[0].attendance_date)}`,
          tab: 'Attendance & Leave'
        }, { excludeUserId: req.user.user_id });

        return res.status(200).json({
          message: 'Check-out recorded successfully.',
          attendance: result.rows[0],
        });
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});

        console.error('Attendance check-out failed:', error.message);

        return res.status(500).json({
          error: 'Unable to record check-out.',
          requestId: req.requestId,
        });
      } finally {
        client.release();
      }
    }
  );

  // Employee's own attendance history.
  app.get(
    '/api/attendance/my',
    requireDatabase,
    requireAuth,
    requirePermission('attendance.view'),
    async (req, res) => {
      try {
        if (!validateDateFilters(req, res)) return;

        const employee = await getEmployeeForUser(pool, req.user.user_id);

        if (!employee) {
          return res.status(404).json({
            error: 'Employee profile not found.',
            requestId: req.requestId,
          });
        }

        const result = await pool.query(
          `SELECT attendance_id, employee_id, attendance_date,
                  check_in, check_out, attendance_status, notes, created_at
           FROM attendance
           WHERE employee_id = $1
             AND ($2::date IS NULL OR attendance_date >= $2::date)
             AND ($3::date IS NULL OR attendance_date <= $3::date)
           ORDER BY attendance_date DESC`,
          [employee.employee_id, req.query.from || null, req.query.to || null]
        );

        return res.json({ attendance: result.rows });
      } catch (error) {
        console.error('Personal attendance retrieval failed:', error.message);

        return res.status(500).json({
          error: 'Unable to retrieve attendance.',
          requestId: req.requestId,
        });
      }
    }
  );

  // Role-based attendance listing.
  app.get(
    '/api/attendance',
    requireDatabase,
    requireAuth,
    requirePermission('attendance.view'),
    async (req, res) => {
      try {
        if (!validateDateFilters(req, res)) return;

        const roles = await getUserRoles(req.user.user_id);

        const hasAllEmployeeAccess =
          roles.includes('owner') ||
          roles.includes('hr') ||
          roles.includes('payroll');

        const isManager =
          roles.includes('manager') && !hasAllEmployeeAccess;

        const values = [];
        const conditions = [];

        if (!hasAllEmployeeAccess && isManager) {
          const departmentId = await getManagerDepartmentId(
            req.user.user_id
          );

          if (departmentId === null) {
            return res.status(403).json({
              error: 'Manager department assignment required.',
              requestId: req.requestId,
            });
          }

          values.push(departmentId);
          conditions.push(`e.department_id = $${values.length}`);
        } else if (!hasAllEmployeeAccess) {
          const employee = await getEmployeeForUser(pool, req.user.user_id);

          if (!employee) {
            return res.status(404).json({
              error: 'Employee profile not found.',
              requestId: req.requestId,
            });
          }

          values.push(employee.employee_id);
          conditions.push(`a.employee_id = $${values.length}`);
        }

        if (req.query.employee_id) {
          if (!/^[1-9]\d*$/.test(req.query.employee_id)) {
            return res.status(400).json({
              error: 'Invalid employee_id.',
              requestId: req.requestId,
            });
          }

          values.push(req.query.employee_id);
          conditions.push(`a.employee_id = $${values.length}`);
        }

        if (req.query.from) {
          values.push(req.query.from);
          conditions.push(`a.attendance_date >= $${values.length}::date`);
        }

        if (req.query.to) {
          values.push(req.query.to);
          conditions.push(`a.attendance_date <= $${values.length}::date`);
        }

        const whereClause = conditions.length
          ? `WHERE ${conditions.join(' AND ')}`
          : '';

        const result = await pool.query(
          `SELECT
             a.attendance_id,
             a.employee_id,
             e.employee_code,
             e.full_name,
             e.department_id,
             a.attendance_date::text AS attendance_date,
             a.check_in,
             a.check_out,
             a.attendance_status,
             a.notes,
             a.created_at
           FROM attendance a
           JOIN employees e ON e.employee_id = a.employee_id
           ${whereClause}
           ORDER BY a.attendance_date DESC, e.full_name ASC`,
          values
        );

        return res.json({ attendance: result.rows });
      } catch (error) {
        console.error('Attendance listing failed:', error.message);

        return res.status(500).json({
          error: 'Unable to retrieve attendance records.',
          requestId: req.requestId,
        });
      }
    }
  );

  // Owner manually creates an attendance status record.
  app.post(
    '/api/attendance/mark',
    requireDatabase,
    requireAuth,
    requireOwner,
    async (req, res) => {
      const { employee_id, attendance_date, attendance_status, notes } =
        req.body || {};

      if (!/^[1-9]\d*$/.test(String(employee_id || ''))) {
        return res.status(400).json({ error: 'Valid employee_id is required.' });
      }

      if (!isValidDate(attendance_date)) {
        return res.status(400).json({
          error: 'Valid attendance_date in YYYY-MM-DD format is required.',
        });
      }

      if (!VALID_STATUSES.has(attendance_status)) {
        return res.status(400).json({ error: 'Invalid attendance_status.' });
      }

      if (notes !== undefined && notes !== null && typeof notes !== 'string') {
        return res.status(400).json({ error: 'Notes must be text.' });
      }

      const client = await pool.connect();

      try {
        await client.query('BEGIN');

        const employeeResult = await client.query(
          `SELECT employee_id
           FROM employees
           WHERE employee_id = $1`,
          [employee_id]
        );

        if (employeeResult.rowCount === 0) {
          await client.query('ROLLBACK');
          return res.status(404).json({ error: 'Employee not found.' });
        }

        const result = await client.query(
          `INSERT INTO attendance
             (employee_id, attendance_date, attendance_status, notes)
           VALUES ($1, $2::date, $3, $4)
           ON CONFLICT (employee_id, attendance_date) DO NOTHING
           RETURNING *`,
          [
            employee_id,
            attendance_date,
            attendance_status,
            notes || null,
          ]
        );

        if (result.rowCount === 0) {
          await client.query('ROLLBACK');

          return res.status(409).json({
            error: 'Attendance already exists for this employee and date. Use the correction endpoint if a change is required.',
          });
        }

        await writeAuditTransaction(client, {
          actorUserId: req.user.user_id,
          action: 'attendance_manually_marked',
          entityType: 'attendance',
          entityId: result.rows[0].attendance_id,
          details: {
            employee_id,
            attendance_date,
            attendance_status,
            notes: notes || null,
          },
          ipAddress: req.ip || null,
          requestId: req.requestId,
        });

        await client.query('COMMIT');

        await notifyEmployee(pool, employee_id, {
          category: 'attendance',
          title: `Attendance marked as ${String(attendance_status).replace('_', ' ')}`,
          body: formatAttendanceDate(attendance_date),
          tab: 'Attendance & Leave'
        });

        return res.status(201).json({
          message: 'Attendance marked successfully.',
          attendance: result.rows[0],
        });
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});

        console.error('Manual attendance marking failed:', error.message);

        return res.status(500).json({
          error: 'Unable to mark attendance.',
          requestId: req.requestId,
        });
      } finally {
        client.release();
      }
    }
  );

  // Owner-only correction. A reason is mandatory.
  app.patch(
    '/api/attendance/:id',
    requireDatabase,
    requireAuth,
    requireOwner,
    async (req, res) => {
      const attendanceId = req.params.id;
      const body = req.body || {};
      const reason =
        typeof body.reason === 'string' ? body.reason.trim() : '';

      if (!/^[1-9]\d*$/.test(attendanceId)) {
        return res.status(400).json({ error: 'Invalid attendance ID.' });
      }

      if (!reason) {
        return res.status(400).json({
          error: 'A correction reason is mandatory.',
        });
      }

      const allowedFields = [
        'attendance_status',
        'check_in',
        'check_out',
        'notes',
      ];

      const suppliedFields = allowedFields.filter((field) =>
        Object.prototype.hasOwnProperty.call(body, field)
      );

      if (suppliedFields.length === 0) {
        return res.status(400).json({
          error: 'Provide at least one attendance field to correct.',
        });
      }

      if (
        body.attendance_status !== undefined &&
        !VALID_STATUSES.has(body.attendance_status)
      ) {
        return res.status(400).json({ error: 'Invalid attendance_status.' });
      }

      if (
        body.notes !== undefined &&
        body.notes !== null &&
        typeof body.notes !== 'string'
      ) {
        return res.status(400).json({ error: 'Notes must be text or null.' });
      }

      const parsedTimestamps = {};

      for (const field of ['check_in', 'check_out']) {
        if (Object.prototype.hasOwnProperty.call(body, field)) {
          const parsed = parseTimestamp(body[field]);

          if (parsed === undefined) {
            return res.status(400).json({
              error: `${field} must be a valid timestamp or null.`,
            });
          }

          parsedTimestamps[field] = parsed;
        }
      }

      const client = await pool.connect();

      try {
        await client.query('BEGIN');

        const existing = await client.query(
          `SELECT *
           FROM attendance
           WHERE attendance_id = $1
           FOR UPDATE`,
          [attendanceId]
        );

        if (existing.rowCount === 0) {
          await client.query('ROLLBACK');

          return res.status(404).json({
            error: 'Attendance record not found.',
          });
        }

        const before = existing.rows[0];
        const values = [];
        const updates = [];

        for (const field of suppliedFields) {
          const value =
            field === 'check_in' || field === 'check_out'
              ? parsedTimestamps[field]
              : body[field];

          values.push(value === undefined ? null : value);
          const column = field;

          updates.push(`${column} = $${values.length}`);
        }

        values.push(attendanceId);

        const updated = await client.query(
          `UPDATE attendance
           SET ${updates.join(', ')}
           WHERE attendance_id = $${values.length}
           RETURNING *`,
          values
        );

        await writeAuditTransaction(client, {
          actorUserId: req.user.user_id,
          action: 'attendance_corrected',
          entityType: 'attendance',
          entityId: attendanceId,
          details: {
            reason,
            before,
            after: updated.rows[0],
          },
          ipAddress: req.ip || null,
          requestId: req.requestId,
        });

        await client.query('COMMIT');

        await notifyEmployee(pool, updated.rows[0].employee_id, {
          category: 'attendance',
          title: 'Attendance record updated',
          body: `${formatAttendanceDate(updated.rows[0].attendance_date)} · by ${req.user.full_name || 'Owner'}`,
          tab: 'Attendance & Leave'
        });

        return res.json({
          message: 'Attendance corrected successfully.',
          attendance: updated.rows[0],
        });
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});

        console.error('Attendance correction failed:', error.message);

        if (error.code === '23514') {
          return res.status(400).json({
            error: 'Invalid attendance values. Check that check-out is not earlier than check-in.',
            requestId: req.requestId,
          });
        }

        return res.status(500).json({
          error: 'Unable to correct attendance.',
          requestId: req.requestId,
        });
      } finally {
        client.release();
      }
    }
  );
}