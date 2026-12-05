export function registerProjectRoutes({
  app, pool, requireDatabase, requireAuth, requirePermission, writeAudit
}) {
  const statuses = new Set(['planning', 'in_progress', 'on_hold', 'completed', 'cancelled']);
  const priorities = new Set(['low', 'medium', 'high', 'urgent']);
  const fields = ['client_id', 'department_id', 'project_name', 'description', 'project_manager_id', 'start_date', 'due_date', 'status', 'priority'];

  const validId = value => typeof value === 'string' && /^[1-9]\d*$/.test(value);

  const validDate = value => {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  };

  function validate(body, partial = false) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) return { error: 'Request body must be an object' };

    const supplied = Object.keys(body);
    if (supplied.some(field => !fields.includes(field))) return { error: 'Request contains unsupported fields' };
    if (partial && !supplied.length) return { error: 'Provide at least one field to update' };

    const data = {};

    for (const field of supplied) {
      const value = body[field];

      if (['client_id', 'department_id', 'project_manager_id'].includes(field)) {
        if (value === null || value === '') data[field] = null;
        else if (!validId(String(value))) return { error: `Invalid ${field}` };
        else data[field] = String(value);
      } else if (['start_date', 'due_date'].includes(field)) {
        if (value === null || value === '') data[field] = null;
        else if (!validDate(value)) return { error: `${field} must be a valid YYYY-MM-DD date` };
        else data[field] = value;
      } else if (field === 'project_name') {
        if (typeof value !== 'string' || !value.trim() || value.trim().length > 200) return { error: 'project_name must contain 1-200 characters' };
        data[field] = value.trim();
      } else if (field === 'description') {
        if (value !== null && (typeof value !== 'string' || value.length > 10000)) return { error: 'Invalid description' };
        data[field] = value?.trim() || null;
      } else if (field === 'status') {
        if (!statuses.has(value)) return { error: 'Invalid project status' };
        data[field] = value;
      } else if (field === 'priority') {
        if (!priorities.has(value)) return { error: 'Invalid project priority' };
        data[field] = value;
      }
    }

    if (!partial && !data.project_name) return { error: 'project_name is required' };
    if (data.start_date && data.due_date && data.due_date < data.start_date) return { error: 'due_date cannot be earlier than start_date' };

    return { value: data };
  }

  const columns = `
    p.project_id, p.client_id, c.client_name, p.department_id,
    p.project_name, p.description, p.project_manager_id,
    u.full_name AS project_manager_name,
    p.start_date::text AS start_date, p.due_date::text AS due_date,
    p.status, p.priority, p.created_at, p.updated_at
  `;

  app.get('/api/projects', requireDatabase, requireAuth, requirePermission('projects.view'), async (req, res, next) => {
    try {
      const page = Number(req.query.page ?? 1);
      const limit = Number(req.query.limit ?? 20);

      if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
        return res.status(400).json({ error: 'Invalid pagination values' });
      }

      const conditions = [];
      const values = [];

      if (req.query.status !== undefined) {
        if (!statuses.has(req.query.status)) return res.status(400).json({ error: 'Invalid status filter' });
        values.push(req.query.status);
        conditions.push(`p.status = $${values.length}`);
      }

      if (req.query.client_id !== undefined) {
        if (!validId(req.query.client_id)) return res.status(400).json({ error: 'Invalid client_id' });
        values.push(req.query.client_id);
        conditions.push(`p.client_id = $${values.length}`);
      }

      if (req.query.search !== undefined) {
        if (typeof req.query.search !== 'string' || !req.query.search.trim() || req.query.search.length > 100) {
          return res.status(400).json({ error: 'Invalid search value' });
        }
        values.push(`%${req.query.search.trim()}%`);
        conditions.push(`(p.project_name ILIKE $${values.length} OR p.description ILIKE $${values.length} OR c.client_name ILIKE $${values.length})`);
      }

      const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
      const count = await pool.query(
        `SELECT COUNT(*)::int AS total FROM projects p LEFT JOIN clients c ON c.client_id = p.client_id ${where}`,
        values
      );

      const listValues = [...values, limit, (page - 1) * limit];
      const result = await pool.query(
        `SELECT ${columns}
         FROM projects p
         LEFT JOIN clients c ON c.client_id = p.client_id
         LEFT JOIN app_users u ON u.user_id = p.project_manager_id
         ${where}
         ORDER BY p.created_at DESC, p.project_id DESC
         LIMIT $${listValues.length - 1} OFFSET $${listValues.length}`,
        listValues
      );

      return res.json({
        projects: result.rows,
        pagination: { page, limit, total: count.rows[0].total, totalPages: Math.ceil(count.rows[0].total / limit) }
      });
    } catch (error) {
      return next(error);
    }
  });

  app.get('/api/projects/:id', requireDatabase, requireAuth, requirePermission('projects.view'), async (req, res, next) => {
    try {
      if (!validId(req.params.id)) return res.status(400).json({ error: 'Invalid project ID' });

      const result = await pool.query(
        `SELECT ${columns}
         FROM projects p
         LEFT JOIN clients c ON c.client_id = p.client_id
         LEFT JOIN app_users u ON u.user_id = p.project_manager_id
         WHERE p.project_id = $1`,
        [req.params.id]
      );

      if (!result.rowCount) return res.status(404).json({ error: 'Project not found' });
      return res.json({ project: result.rows[0] });
    } catch (error) {
      return next(error);
    }
  });

  app.post('/api/projects', requireDatabase, requireAuth, requirePermission('projects.create'), async (req, res, next) => {
    try {
      const validation = validate(req.body ?? {});
      if (validation.error) return res.status(400).json({ error: validation.error });

      const data = { status: 'planning', priority: 'medium', ...validation.value };
      const result = await pool.query(
        `INSERT INTO projects (${fields.join(', ')})
         VALUES (${fields.map((field, index) => `$${index + 1}`).join(', ')})
         RETURNING *`,
        fields.map(field => data[field] ?? null)
      );

      const project = result.rows[0];
      await writeAudit({
        actorUserId: req.user.user_id,
        action: 'project_created',
        entityType: 'project',
        entityId: String(project.project_id),
        details: { project_name: project.project_name },
        ipAddress: req.ip,
        requestId: req.requestId
      });

      return res.status(201).json({ project });
    } catch (error) {
      if (error.code === '23503') return res.status(400).json({ error: 'Invalid client, department or project manager reference' });
      return next(error);
    }
  });

  app.patch('/api/projects/:id', requireDatabase, requireAuth, requirePermission('projects.edit'), async (req, res, next) => {
    try {
      if (!validId(req.params.id)) return res.status(400).json({ error: 'Invalid project ID' });

      const validation = validate(req.body ?? {}, true);
      if (validation.error) return res.status(400).json({ error: validation.error });

      const data = validation.value;
      const supplied = Object.keys(data);

      const existing = await pool.query(
        'SELECT start_date::text AS start_date, due_date::text AS due_date FROM projects WHERE project_id = $1',
        [req.params.id]
      );
      if (!existing.rowCount) return res.status(404).json({ error: 'Project not found' });

      const merged = { ...existing.rows[0], ...data };
      if (merged.start_date && merged.due_date && merged.due_date < merged.start_date) {
        return res.status(400).json({ error: 'due_date cannot be earlier than start_date' });
      }

      const values = supplied.map(field => data[field]);
      const assignments = supplied.map((field, index) => `${field} = $${index + 1}`);
      assignments.push('updated_at = NOW()');
      values.push(req.params.id);

      const result = await pool.query(
        `UPDATE projects SET ${assignments.join(', ')}
         WHERE project_id = $${values.length} RETURNING *`,
        values
      );

      const project = result.rows[0];
      await writeAudit({
        actorUserId: req.user.user_id,
        action: 'project_updated',
        entityType: 'project',
        entityId: String(project.project_id),
        details: { updated_fields: supplied },
        ipAddress: req.ip,
        requestId: req.requestId
      });

      return res.json({ project });
    } catch (error) {
      if (error.code === '23503') return res.status(400).json({ error: 'Invalid client, department or project manager reference' });
      return next(error);
    }
  });

  app.delete('/api/projects/:id', requireDatabase, requireAuth, requirePermission('projects.delete'), async (req, res, next) => {
    const db = await pool.connect();
    let transactionStarted = false;

    try {
      if (!validId(req.params.id)) {
        db.release();
        return res.status(400).json({ error: 'Invalid project ID' });
      }

      await db.query('BEGIN');
      transactionStarted = true;

      const projectResult = await db.query(
        'SELECT project_id, project_name FROM projects WHERE project_id = $1 FOR UPDATE',
        [req.params.id]
      );

      if (!projectResult.rowCount) {
        await db.query('ROLLBACK');
        transactionStarted = false;
        db.release();
        return res.status(404).json({ error: 'Project not found' });
      }

      const taskResult = await db.query(
        'SELECT COUNT(*)::int AS count FROM project_tasks WHERE project_id = $1',
        [req.params.id]
      );

      if (taskResult.rows[0].count > 0) {
        await db.query('ROLLBACK');
        transactionStarted = false;
        db.release();
        return res.status(409).json({
          error: 'Project cannot be deleted because it has linked tasks',
          linked_tasks: taskResult.rows[0].count
        });
      }

      const campaignResult = await db.query(
        'SELECT COUNT(*)::int AS count FROM campaigns WHERE project_id = $1',
        [req.params.id]
      );

      if (campaignResult.rows[0].count > 0) {
        await db.query('ROLLBACK');
        transactionStarted = false;
        db.release();
        return res.status(409).json({
          error: 'Project cannot be deleted because it has linked campaigns',
          linked_campaigns: campaignResult.rows[0].count
        });
      }

      const project = projectResult.rows[0];

      await db.query('DELETE FROM projects WHERE project_id = $1', [req.params.id]);

      await db.query('COMMIT');
      transactionStarted = false;
      db.release();

      await writeAudit({
        actorUserId: req.user.user_id,
        action: 'project_deleted',
        entityType: 'project',
        entityId: String(project.project_id),
        details: { project_name: project.project_name },
        ipAddress: req.ip,
        requestId: req.requestId
      });

      return res.json({ message: 'Project deleted successfully', project });
    } catch (error) {
      if (transactionStarted) {
        await db.query('ROLLBACK').catch(() => {});
      }
      db.release();

      if (error.code === '23503') {
        return res.status(409).json({ error: 'Project has linked records and cannot be deleted' });
      }

      return next(error);
    }
  });
}