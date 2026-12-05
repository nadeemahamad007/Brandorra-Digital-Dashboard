import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url));
const STORAGE_DIR = path.resolve(CURRENT_DIR, '..', 'private_uploads', 'resumes');

export function registerCandidateRoutes({
  app,
  pool,
  requireDatabase,
  requireAuth,
  requirePermission,
  writeAudit,
  writeAuditTransaction
}) {
  const hiringStatuses = new Set([
    'new_application',
    'screened',
    'shortlisted',
    'interview_scheduled',
    'trial_task_assigned',
    'offer_extended',
    'hired',
    'rejected'
  ]);

  const sourcePlatforms = new Set([
    'linkedin',
    'indeed',
    'workindia',
    'hirect',
    'referral',
    'website',
    'other'
  ]);

  const editableFields = [
    'full_name',
    'email',
    'phone',
    'current_job_title',
    'experience_years',
    'core_skills',
    'current_ctc',
    'expected_ctc',
    'currency',
    'source_platform',
    'applied_for',
    'hiring_status',
    'assigned_to',
    'notes'
  ];

  const candidateColumns = `
    candidate_id, full_name, email, phone, current_job_title,
    experience_years, core_skills, current_ctc, expected_ctc,
    currency, source_platform, applied_for, hiring_status,
    assigned_to, notes, created_at, updated_at
  `;

  function validId(value) {
    return typeof value === 'string' && /^[1-9]\d*$/.test(value);
  }

  function validateFields(body, isCreate = false) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return 'Request body must be a JSON object';
    }

    const keys = Object.keys(body);

    if (keys.some(key => !editableFields.includes(key))) {
      return 'Request contains unsupported fields';
    }

    if (isCreate && !keys.includes('full_name')) {
      return 'full_name is required';
    }

    if (!isCreate && keys.length === 0) {
      return 'Provide at least one valid field to update';
    }

    for (const field of [
      'full_name',
      'email',
      'phone',
      'current_job_title',
      'core_skills',
      'currency',
      'source_platform',
      'applied_for',
      'hiring_status',
      'notes'
    ]) {
      if (body[field] !== undefined &&
          body[field] !== null &&
          typeof body[field] !== 'string') {
        return `${field} must be a string or null`;
      }
    }

    if (body.full_name !== undefined &&
        (typeof body.full_name !== 'string' || !body.full_name.trim())) {
      return 'full_name must not be empty';
    }

    if (body.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim())) {
      return 'email must be a valid email address';
    }

    if (body.experience_years !== undefined && body.experience_years !== null) {
      if (typeof body.experience_years !== 'number' ||
          !Number.isFinite(body.experience_years) ||
          body.experience_years < 0) {
        return 'experience_years must be a non-negative number or null';
      }
    }

    for (const field of ['current_ctc', 'expected_ctc']) {
      if (body[field] !== undefined && body[field] !== null) {
        if (typeof body[field] !== 'number' ||
            !Number.isFinite(body[field]) ||
            body[field] < 0) {
          return `${field} must be a non-negative number or null`;
        }
      }
    }

    if (body.currency !== undefined &&
        body.currency !== null &&
        !/^[A-Za-z]{3}$/.test(body.currency.trim())) {
      return 'currency must be a three-letter currency code';
    }

    if (body.source_platform !== undefined &&
        !sourcePlatforms.has(body.source_platform)) {
      return 'Invalid source_platform';
    }

    if (body.hiring_status !== undefined &&
        !hiringStatuses.has(body.hiring_status)) {
      return 'Invalid hiring_status';
    }

    if (body.assigned_to !== undefined && body.assigned_to !== null) {
      if (!(typeof body.assigned_to === 'number' &&
            Number.isSafeInteger(body.assigned_to) &&
            body.assigned_to > 0) &&
          !(typeof body.assigned_to === 'string' &&
            /^[1-9]\d*$/.test(body.assigned_to))) {
        return 'assigned_to must be a positive user ID or null';
      }
    }

    return null;
  }

  async function validateAssignedUser(assignedTo) {
    if (assignedTo === undefined || assignedTo === null) return true;

    const result = await pool.query(
      'SELECT 1 FROM app_users WHERE user_id = $1 AND is_active = TRUE',
      [assignedTo]
    );

    return result.rowCount > 0;
  }

  app.get(
    '/api/candidates',
    requireDatabase,
    requireAuth,
    requirePermission('recruitment.view'),
    async (req, res, next) => {
      try {
        const rawLimit = req.query.limit ?? '50';
        const rawOffset = req.query.offset ?? '0';

        if (!/^\d+$/.test(String(rawLimit)) ||
            !/^\d+$/.test(String(rawOffset))) {
          return res.status(400).json({
            error: 'limit and offset must be non-negative integers'
          });
        }

        const limit = Number(rawLimit);
        const offset = Number(rawOffset);

        if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100 ||
            !Number.isSafeInteger(offset)) {
          return res.status(400).json({
            error: 'limit must be 1â€“100 and offset must be a valid integer'
          });
        }

        const conditions = ['archived_at IS NULL'];
        const values = [];

        function addFilter(sql, value) {
          values.push(value);
          conditions.push(sql.replace('?', `$${values.length}`));
        }

        if (req.query.hiring_status !== undefined) {
          if (!hiringStatuses.has(req.query.hiring_status)) {
            return res.status(400).json({ error: 'Invalid hiring_status filter' });
          }
          addFilter('hiring_status = ?', req.query.hiring_status);
        }

        if (req.query.source_platform !== undefined) {
          if (!sourcePlatforms.has(req.query.source_platform)) {
            return res.status(400).json({ error: 'Invalid source_platform filter' });
          }
          addFilter('source_platform = ?', req.query.source_platform);
        }

        if (req.query.search !== undefined) {
          const search = String(req.query.search).trim();
          if (!search || search.length > 100) {
            return res.status(400).json({
              error: 'search must contain 1â€“100 characters'
            });
          }
          addFilter(
            "(full_name ILIKE ? OR email ILIKE ? OR phone ILIKE ? OR applied_for ILIKE ?)",
            `%${search}%`
          );
          const placeholder = values.length;
          // Supply the same search term to the other three placeholders.
          values.push(`%${search}%`, `%${search}%`, `%${search}%`);
          conditions[conditions.length - 1] =
            `(full_name ILIKE $${placeholder} OR email ILIKE $${placeholder + 1} OR phone ILIKE $${placeholder + 2} OR applied_for ILIKE $${placeholder + 3})`;
        }

        const where = conditions.length
          ? `WHERE ${conditions.join(' AND ')}`
          : '';

        const result = await pool.query(
          `SELECT ${candidateColumns}
           FROM candidates
           ${where}
           ORDER BY created_at DESC, candidate_id DESC
           LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
          [...values, limit, offset]
        );

        return res.json({
          candidates: result.rows,
          count: result.rows.length,
          limit,
          offset
        });
      } catch (error) {
        return next(error);
      }
    }
  );
 

  // List archived candidates (Owner / HR only)
  app.get(
    '/api/candidates/archived',
    requireDatabase,
    requireAuth,
    requirePermission('recruitment.archive'),
    async (req, res, next) => {
      try {
        const result = await pool.query(
          `SELECT ${candidateColumns},
                  archived_at,
                  archived_by
           FROM candidates
           WHERE archived_at IS NOT NULL
           ORDER BY archived_at DESC, candidate_id DESC
           LIMIT 100`
        );

        return res.json({
          candidates: result.rows,
          count: result.rows.length
        });
      } catch (error) {
        return next(error);
      }
    }
  );

  app.get(
    '/api/candidates/:id',
    requireDatabase,
    requireAuth,
    requirePermission('recruitment.view'),
    async (req, res, next) => {
      try {
        if (!validId(req.params.id)) {
          return res.status(400).json({ error: 'Invalid candidate ID' });
        }

        const result = await pool.query(
          `SELECT ${candidateColumns}
           FROM candidates
           WHERE candidate_id = $1
           AND archived_at IS NULL`,
          [req.params.id]
        );

        if (!result.rows.length) {
          return res.status(404).json({ error: 'Candidate not found' });
        }

        return res.json({ candidate: result.rows[0] });
      } catch (error) {
        return next(error);
      }
    }
  );

  app.post(
    '/api/candidates',
    requireDatabase,
    requireAuth,
    requirePermission('recruitment.manage'),
    async (req, res, next) => {
      try {
        const body = req.body;
        const validationError = validateFields(body, true);

        if (validationError) {
          return res.status(400).json({ error: validationError });
        }

        if (!(await validateAssignedUser(body.assigned_to))) {
          return res.status(400).json({
            error: 'assigned_to must reference an active user'
          });
        }

        const fields = Object.keys(body);
        const values = fields.map(field => {
          const value = body[field];
          if (typeof value === 'string') return value.trim() || null;
          return value;
        });

        const result = await pool.query(
          `INSERT INTO candidates (${fields.join(', ')})
           VALUES (${fields.map((_, i) => `$${i + 1}`).join(', ')})
           RETURNING ${candidateColumns}`,
          values
        );

        const candidate = result.rows[0];

        await writeAudit({
          actorUserId: req.user.user_id,
          action: 'candidate_created',
          entityType: 'candidate',
          entityId: String(candidate.candidate_id),
          details: {
            full_name: candidate.full_name,
            hiring_status: candidate.hiring_status,
            source_platform: candidate.source_platform
          },
          requestId: req.requestId,
          ipAddress: req.ip
        });

        return res.status(201).json({ candidate });
      } catch (error) {
        return next(error);
      }
    }
  );

  app.patch(
    '/api/candidates/:id',
    requireDatabase,
    requireAuth,
    requirePermission('recruitment.manage'),
    async (req, res, next) => {
      try {
        if (!validId(req.params.id)) {
          return res.status(400).json({ error: 'Invalid candidate ID' });
        }

        const body = req.body;
        const validationError = validateFields(body, false);

        if (validationError) {
          return res.status(400).json({ error: validationError });
        }

        if (body.assigned_to !== undefined &&
            !(await validateAssignedUser(body.assigned_to))) {
          return res.status(400).json({
            error: 'assigned_to must reference an active user'
          });
        }

        const fields = Object.keys(body);
        const values = fields.map(field => {
          const value = body[field];
          if (typeof value === 'string') return value.trim() || null;
          return value;
        });

        const assignments = fields.map(
          (field, index) => `${field} = $${index + 1}`
        );

        assignments.push('updated_at = NOW()');
        values.push(req.params.id);

        const result = await pool.query(
          `UPDATE candidates
           SET ${assignments.join(', ')}
           WHERE candidate_id = $${values.length}
           AND archived_at IS NULL
           RETURNING ${candidateColumns}`,
          values
        );

        if (!result.rows.length) {
          return res.status(404).json({ error: 'Candidate not found' });
        }

        const candidate = result.rows[0];

        await writeAudit({
          actorUserId: req.user.user_id,
          action: 'candidate_updated',
          entityType: 'candidate',
          entityId: String(candidate.candidate_id),
          details: { updated_fields: fields },
          requestId: req.requestId,
          ipAddress: req.ip
        });

        return res.json({ candidate });
      } catch (error) {
        return next(error);
      }
    }
  );
    
  // Restore candidate and resumes moved to Trash with that candidate.
  app.post(
    '/api/candidates/:id/restore',
    requireDatabase,
    requireAuth,
    requirePermission('recruitment.archive'),
    async (req, res, next) => {
      if (!validId(req.params.id)) {
        return res.status(400).json({ error: 'Invalid candidate ID' });
      }

      const client = await pool.connect();
      let transactionStarted = false;

      try {
        await client.query('BEGIN');
        transactionStarted = true;

        const candidateResult = await client.query(
          `SELECT candidate_id, full_name
           FROM candidates
           WHERE candidate_id = $1
             AND archived_at IS NOT NULL
           FOR UPDATE`,
          [req.params.id]
        );

        if (!candidateResult.rowCount) {
          await client.query('ROLLBACK');
          transactionStarted = false;
          return res.status(404).json({
            error: 'Archived candidate not found'
          });
        }

        const candidate = candidateResult.rows[0];

        await client.query(
          `UPDATE candidates
           SET archived_at = NULL,
               archived_by = NULL,
               updated_at = NOW()
           WHERE candidate_id = $1`,
          [candidate.candidate_id]
        );

        const restoredResumes = await client.query(
          `UPDATE resumes
           SET deleted_at = NULL,
               deleted_by = NULL,
               deleted_with_candidate = FALSE,
               is_current = (
                 resume_id = (
                   SELECT resume_id
                   FROM resumes
                   WHERE candidate_id = $1
                     AND deleted_with_candidate = TRUE
                   ORDER BY uploaded_at DESC, resume_id DESC
                   LIMIT 1
                 )
               )
           WHERE candidate_id = $1
             AND deleted_with_candidate = TRUE
           RETURNING resume_id, original_filename`,
          [candidate.candidate_id]
        );

        await writeAuditTransaction(client, {
          actorUserId: req.user.user_id,
          action: 'candidate_restored',
          entityType: 'candidate',
          entityId: String(candidate.candidate_id),
          details: {
            full_name: candidate.full_name,
            restored_resume_count: restoredResumes.rowCount
          },
          ipAddress: req.ip,
          requestId: req.requestId
        });

        for (const resume of restoredResumes.rows) {
          await writeAuditTransaction(client, {
            actorUserId: req.user.user_id,
            action: 'resume_restored_with_candidate',
            entityType: 'resume',
            entityId: String(resume.resume_id),
            details: {
              candidateId: String(candidate.candidate_id),
              filename: resume.original_filename
            },
            ipAddress: req.ip,
            requestId: req.requestId
          });
        }

        await client.query('COMMIT');
        transactionStarted = false;

        return res.json({
          message: 'Candidate and associated resumes restored successfully',
          candidate,
          restoredResumeCount: restoredResumes.rowCount
        });
      } catch (error) {
        if (transactionStarted) {
          await client.query('ROLLBACK').catch(() => {});
        }
        return next(error);
      } finally {
        client.release();
      }
    }
  );

  // Permanently delete a candidate and all associated records and resume files.
  app.delete(
    '/api/candidates/:id',
    requireDatabase,
    requireAuth,
    requirePermission('recruitment.archive'),
    async (req, res, next) => {
      if (!validId(req.params.id)) {
        return res.status(400).json({ error: 'Invalid candidate ID' });
      }

      const client = await pool.connect();
      let transactionStarted = false;
      let storageKeys = [];

      try {
        await client.query('BEGIN');
        transactionStarted = true;

        const candidateResult = await client.query(
          `SELECT candidate_id
           FROM candidates
           WHERE candidate_id = $1
           FOR UPDATE`,
          [req.params.id]
        );

        if (!candidateResult.rowCount) {
          await client.query('ROLLBACK');
          transactionStarted = false;
          return res.status(404).json({ error: 'Candidate not found' });
        }

        const candidateId = candidateResult.rows[0].candidate_id;

        const resumeResult = await client.query(
          `SELECT storage_key
           FROM resumes
           WHERE candidate_id = $1
           FOR UPDATE`,
          [candidateId]
        );

        storageKeys = resumeResult.rows
          .map(row => row.storage_key)
          .filter(key => typeof key === 'string' && path.basename(key) === key);

        const interviews = await client.query(
          'DELETE FROM interviews WHERE candidate_id = $1',
          [candidateId]
        );

        const stageHistory = await client.query(
          'DELETE FROM candidate_stage_history WHERE candidate_id = $1',
          [candidateId]
        );

        const resumes = await client.query(
          'DELETE FROM resumes WHERE candidate_id = $1',
          [candidateId]
        );

        await writeAuditTransaction(client, {
          actorUserId: req.user.user_id,
          action: 'candidate_permanently_deleted',
          entityType: 'candidate',
          entityId: String(candidateId),
          details: {
            deleted_resume_count: resumes.rowCount,
            deleted_interview_count: interviews.rowCount,
            deleted_stage_history_count: stageHistory.rowCount
          },
          ipAddress: req.ip,
          requestId: req.requestId
        });

        await client.query(
          'DELETE FROM candidates WHERE candidate_id = $1',
          [candidateId]
        );

        await client.query('COMMIT');
        transactionStarted = false;

        const cleanupResults = await Promise.allSettled(
          storageKeys.map(key => fs.unlink(path.join(STORAGE_DIR, key)))
        );

        const failedFileCleanupCount = cleanupResults.filter(
          result => result.status === 'rejected' &&
            result.reason?.code !== 'ENOENT'
        ).length;

        return res.json({
          message: 'Candidate and all associated information permanently deleted',
          deletedResumeCount: resumes.rowCount,
          deletedInterviewCount: interviews.rowCount,
          deletedStageHistoryCount: stageHistory.rowCount,
          failedFileCleanupCount
        });
      } catch (error) {
        if (transactionStarted) {
          await client.query('ROLLBACK').catch(() => {});
        }
        return next(error);
      } finally {
        client.release();
      }
    }
  );

}


