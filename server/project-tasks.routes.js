export function registerProjectTaskRoutes({
  app, pool, requireDatabase, requireAuth, requirePermission, writeAudit
}) {
  const stages = new Set(['backlog', 'to_do', 'in_progress', 'client_review', 'completed']);
  const priorities = new Set(['low', 'medium', 'high', 'urgent']);
  const fields = ['title', 'description', 'workstream', 'stage', 'priority', 'assigned_to', 'due_date'];

  const validId = value => typeof value === 'string' && /^[1-9]\d*$/.test(value);

  const validDate = value => {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  };

  function validate(body, partial = false) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return { error: 'Request body must be an object' };
    }

    const supplied = Object.keys(body);

    if (supplied.some(field => !fields.includes(field))) {
      return { error: 'Request contains unsupported fields' };
    }

    if (partial && supplied.length === 0) {
      return { error: 'Provide at least one field to update' };
    }

    const data = {};

    for (const field of supplied) {
      const value = body[field];

      if (field === 'title') {
        if (typeof value !== 'string' || !value.trim() || value.trim().length > 200) {
          return { error: 'title must contain 1-200 characters' };
        }
        data.title = value.trim();
      } else if (['description', 'workstream'].includes(field)) {
        const max = field === 'description' ? 10000 : 100;
        if (value !== null && (typeof value !== 'string' || value.length > max)) {
          return { error: `Invalid ${field}` };
        }
        data[field] = value?.trim() || null;
      } else if (field === 'stage') {
        if (!stages.has(value)) return { error: 'Invalid task stage' };
        data.stage = value;
      } else if (field === 'priority') {
        if (!priorities.has(value)) return { error: 'Invalid task priority' };
        data.priority = value;
      } else if (field === 'assigned_to') {
        if (value === null || value === '') data.assigned_to = null;
        else if (!validId(String(value))) return { error: 'Invalid assigned_to user ID' };
        else data.assigned_to = String(value);
      } else if (field === 'due_date') {
        if (value === null || value === '') data.due_date = null;
        else if (!validDate(value)) return { error: 'due_date must be a valid YYYY-MM-DD date' };
        else data.due_date = value;
      }
    }

    if (!partial && !data.title) return { error: 'title is required' };
    return { value: data };
  }

  const columns = `
    t.task_id, t.project_id, p.project_name, p.client_id,
    c.client_name, t.title, t.description, t.workstream,
    t.stage, t.priority, t.assigned_to,
    u.full_name AS assignee_name,
    t.due_date::text AS due_date, t.created_at, t.updated_at
  `;

  app.get('/api/tasks', requireDatabase, requireAuth, requirePermission('tasks.view'), async (req, res, next) => {
    try {
      const page = Number(req.query.page ?? 1);
      const limit = Number(req.query.limit ?? 50);

      if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
        return res.status(400).json({ error: 'Invalid pagination values' });
      }

      const conditions = [];
      const values = [];

      if (req.query.project_id !== undefined) {
        if (!validId(req.query.project_id)) return res.status(400).json({ error: 'Invalid project_id' });
        values.push(req.query.project_id);
        conditions.push(`t.project_id = $${values.length}`);
      }

      if (req.query.stage !== undefined) {
        if (!stages.has(req.query.stage)) return res.status(400).json({ error: 'Invalid task stage filter' });
        values.push(req.query.stage);
        conditions.push(`t.stage = $${values.length}`);
      }

      if (req.query.priority !== undefined) {
        if (!priorities.has(req.query.priority)) return res.status(400).json({ error: 'Invalid priority filter' });
        values.push(req.query.priority);
        conditions.push(`t.priority = $${values.length}`);
      }

      if (req.query.search !== undefined) {
        if (typeof req.query.search !== 'string' || !req.query.search.trim() || req.query.search.length > 100) {
          return res.status(400).json({ error: 'Invalid search value' });
        }
        values.push(`%${req.query.search.trim()}%`);
        conditions.push(`(t.title ILIKE $${values.length} OR t.workstream ILIKE $${values.length} OR p.project_name ILIKE $${values.length})`);
      }

      const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

      const count = await pool.query(
        `SELECT COUNT(*)::int AS total
         FROM project_tasks t
         JOIN projects p ON p.project_id = t.project_id
         ${where}`,
        values
      );

      const listValues = [...values, limit, (page - 1) * limit];

      const result = await pool.query(
        `SELECT ${columns}
         FROM project_tasks t
         JOIN projects p ON p.project_id = t.project_id
         LEFT JOIN clients c ON c.client_id = p.client_id
         LEFT JOIN app_users u ON u.user_id = t.assigned_to
         ${where}
         ORDER BY t.created_at DESC, t.task_id DESC
         LIMIT $${listValues.length - 1} OFFSET $${listValues.length}`,
        listValues
      );

      return res.json({
        tasks: result.rows,
        pagination: {
          page,
          limit,
          total: count.rows[0].total,
          totalPages: Math.ceil(count.rows[0].total / limit)
        }
      });
    } catch (error) {
      return next(error);
    }
  });

  app.get('/api/tasks/:id', requireDatabase, requireAuth, requirePermission('tasks.view'), async (req, res, next) => {
    try {
      if (!validId(req.params.id)) return res.status(400).json({ error: 'Invalid task ID' });

      const result = await pool.query(
        `SELECT ${columns}
         FROM project_tasks t
         JOIN projects p ON p.project_id = t.project_id
         LEFT JOIN clients c ON c.client_id = p.client_id
         LEFT JOIN app_users u ON u.user_id = t.assigned_to
         WHERE t.task_id = $1`,
        [req.params.id]
      );

      if (!result.rowCount) return res.status(404).json({ error: 'Task not found' });
      return res.json({ task: result.rows[0] });
    } catch (error) {
      return next(error);
    }
  });

  app.post('/api/projects/:projectId/tasks', requireDatabase, requireAuth, requirePermission('tasks.create'), async (req, res, next) => {
    try {
      if (!validId(req.params.projectId)) return res.status(400).json({ error: 'Invalid project ID' });

      const validation = validate(req.body ?? {});
      if (validation.error) return res.status(400).json({ error: validation.error });

      const data = {
        stage: 'backlog',
        priority: 'medium',
        ...validation.value
      };

      const project = await pool.query(
        'SELECT project_id FROM projects WHERE project_id = $1',
        [req.params.projectId]
      );

      if (!project.rowCount) return res.status(404).json({ error: 'Project not found' });

      const result = await pool.query(
        `INSERT INTO project_tasks
           (project_id, title, description, workstream, stage, priority, assigned_to, due_date)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`,
        [
          req.params.projectId,
          data.title,
          data.description ?? null,
          data.workstream ?? null,
          data.stage,
          data.priority,
          data.assigned_to ?? null,
          data.due_date ?? null
        ]
      );

      const task = result.rows[0];

      await writeAudit({
        actorUserId: req.user.user_id,
        action: 'project_task_created',
        entityType: 'project_task',
        entityId: String(task.task_id),
        details: { project_id: String(task.project_id), title: task.title },
        ipAddress: req.ip,
        requestId: req.requestId
      });

      return res.status(201).json({ task });
    } catch (error) {
      if (error.code === '23503') return res.status(400).json({ error: 'Invalid project or assigned user reference' });
      return next(error);
    }
  });

  app.patch('/api/tasks/:id', requireDatabase, requireAuth, requirePermission('tasks.edit'), async (req, res, next) => {
    try {
      if (!validId(req.params.id)) return res.status(400).json({ error: 'Invalid task ID' });

      const validation = validate(req.body ?? {}, true);
      if (validation.error) return res.status(400).json({ error: validation.error });

      const data = validation.value;
      const supplied = Object.keys(data);
      const assignments = supplied.map((field, index) => `${field} = $${index + 1}`);
      assignments.push('updated_at = NOW()');

      const values = supplied.map(field => data[field]);
      values.push(req.params.id);

      const result = await pool.query(
        `UPDATE project_tasks
         SET ${assignments.join(', ')}
         WHERE task_id = $${values.length}
         RETURNING *`,
        values
      );

      if (!result.rowCount) return res.status(404).json({ error: 'Task not found' });

      const task = result.rows[0];

      await writeAudit({
        actorUserId: req.user.user_id,
        action: 'project_task_updated',
        entityType: 'project_task',
        entityId: String(task.task_id),
        details: { updated_fields: supplied, stage: task.stage },
        ipAddress: req.ip,
        requestId: req.requestId
      });

      return res.json({ task });
    } catch (error) {
      if (error.code === '23503') return res.status(400).json({ error: 'Invalid assigned user reference' });
      return next(error);
    }
  });

  app.delete('/api/tasks/:id', requireDatabase, requireAuth, requirePermission('tasks.delete'), async (req, res, next) => {
    try {
      if (!validId(req.params.id)) return res.status(400).json({ error: 'Invalid task ID' });

      const result = await pool.query(
        'DELETE FROM project_tasks WHERE task_id = $1 RETURNING task_id, project_id, title',
        [req.params.id]
      );

      if (!result.rowCount) return res.status(404).json({ error: 'Task not found' });

      const task = result.rows[0];

      await writeAudit({
        actorUserId: req.user.user_id,
        action: 'project_task_deleted',
        entityType: 'project_task',
        entityId: String(task.task_id),
        details: { project_id: String(task.project_id), title: task.title },
        ipAddress: req.ip,
        requestId: req.requestId
      });

      return res.json({ message: 'Task deleted successfully', task });
    } catch (error) {
      return next(error);
    }
  });
}