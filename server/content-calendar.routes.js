export function registerContentCalendarRoutes({
  app, pool, requireDatabase, requireAuth, requirePermission, writeAudit
}) {
  const statuses = new Set([
    'planned', 'in_progress', 'review', 'published', 'cancelled'
  ]);

  const fields = [
    'title', 'description', 'content_type', 'platform',
    'status', 'scheduled_at', 'location',
    'client_id', 'project_id', 'assigned_to'
  ];

  const validId = value =>
    (typeof value === 'string' || typeof value === 'number') &&
    /^[1-9]\d*$/.test(String(value));

  const validDateTime = value =>
    typeof value === 'string' &&
    value.length <= 40 &&
    !Number.isNaN(Date.parse(value));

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

      if (['client_id', 'project_id', 'assigned_to'].includes(field)) {
        if (value === null || value === '') {
          data[field] = null;
        } else if (!validId(value)) {
          return { error: `Invalid ${field}` };
        } else {
          data[field] = String(value);
        }
      } else if (field === 'title') {
        if (typeof value !== 'string' || !value.trim() || value.trim().length > 200) {
          return { error: 'title must contain 1-200 characters' };
        }
        data.title = value.trim();
      } else if (field === 'description') {
        if (value !== null && (typeof value !== 'string' || value.length > 10000)) {
          return { error: 'Invalid description' };
        }
        data.description = value?.trim() || null;
      } else if (field === 'content_type') {
        if (typeof value !== 'string' || !value.trim() || value.trim().length > 50) {
          return { error: 'Invalid content_type' };
        }
        data.content_type = value.trim();
      } else if (field === 'platform') {
        if (value !== null && (typeof value !== 'string' || value.length > 50)) {
          return { error: 'Invalid platform' };
        }
        data.platform = value?.trim() || null;
      } else if (field === 'location') {
        if (value !== null && (typeof value !== 'string' || value.length > 255)) {
          return { error: 'Invalid location' };
        }
        data.location = value?.trim() || null;
      } else if (field === 'status') {
        if (!statuses.has(value)) {
          return { error: 'Invalid content calendar status' };
        }
        data.status = value;
      } else if (field === 'scheduled_at') {
        if (!validDateTime(value)) {
          return { error: 'scheduled_at must be a valid date and time' };
        }
        data.scheduled_at = new Date(value).toISOString();
      }
    }

    if (!partial) {
      if (!data.title) return { error: 'title is required' };
      if (!data.scheduled_at) return { error: 'scheduled_at is required' };
    }

    return { value: data };
  }

  const columns = `
    e.event_id, e.title, e.description, e.content_type,
    e.platform, e.status, e.scheduled_at, e.location,
    e.client_id, c.client_name,
    e.project_id, p.project_name,
    e.assigned_to, e.created_by,
    e.created_at, e.updated_at
  `;

  app.get(
    '/api/content-calendar',
    requireDatabase,
    requireAuth,
    requirePermission('content_calendar.view'),
    async (req, res, next) => {
      try {
        const conditions = [];
        const values = [];

        if (req.query.status !== undefined) {
          if (!statuses.has(req.query.status)) {
            return res.status(400).json({ error: 'Invalid status filter' });
          }
          values.push(req.query.status);
          conditions.push(`e.status = $${values.length}`);
        }

        if (req.query.from !== undefined) {
          if (!validDateTime(req.query.from)) {
            return res.status(400).json({ error: 'Invalid from date' });
          }
          values.push(new Date(req.query.from).toISOString());
          conditions.push(`e.scheduled_at >= $${values.length}`);
        }

        if (req.query.to !== undefined) {
          if (!validDateTime(req.query.to)) {
            return res.status(400).json({ error: 'Invalid to date' });
          }
          values.push(new Date(req.query.to).toISOString());
          conditions.push(`e.scheduled_at <= $${values.length}`);
        }

        if (req.query.search !== undefined) {
          if (typeof req.query.search !== 'string' ||
              !req.query.search.trim() || req.query.search.length > 100) {
            return res.status(400).json({ error: 'Invalid search value' });
          }
          values.push(`%${req.query.search.trim()}%`);
          conditions.push(`(
            e.title ILIKE $${values.length}
            OR e.description ILIKE $${values.length}
            OR e.platform ILIKE $${values.length}
            OR c.client_name ILIKE $${values.length}
            OR p.project_name ILIKE $${values.length}
          )`);
        }

        const where = conditions.length
          ? `WHERE ${conditions.join(' AND ')}`
          : '';

        const result = await pool.query(
          `SELECT ${columns}
           FROM content_calendar_events e
           LEFT JOIN clients c ON c.client_id = e.client_id
           LEFT JOIN projects p ON p.project_id = e.project_id
           ${where}
           ORDER BY e.scheduled_at ASC, e.event_id ASC`,
          values
        );

        return res.json({ events: result.rows });
      } catch (error) {
        return next(error);
      }
    }
  );

  app.get(
    '/api/content-calendar/:id',
    requireDatabase,
    requireAuth,
    requirePermission('content_calendar.view'),
    async (req, res, next) => {
      try {
        if (!validId(req.params.id)) {
          return res.status(400).json({ error: 'Invalid event ID' });
        }

        const result = await pool.query(
          `SELECT ${columns}
           FROM content_calendar_events e
           LEFT JOIN clients c ON c.client_id = e.client_id
           LEFT JOIN projects p ON p.project_id = e.project_id
           WHERE e.event_id = $1`,
          [req.params.id]
        );

        if (!result.rowCount) {
          return res.status(404).json({ error: 'Calendar event not found' });
        }

        return res.json({ event: result.rows[0] });
      } catch (error) {
        return next(error);
      }
    }
  );

  app.post(
    '/api/content-calendar',
    requireDatabase,
    requireAuth,
    requirePermission('content_calendar.create'),
    async (req, res, next) => {
      try {
        const validation = validate(req.body ?? {});
        if (validation.error) {
          return res.status(400).json({ error: validation.error });
        }

        const data = {
          content_type: 'Post',
          status: 'planned',
          ...validation.value
        };

        const insertFields = [...Object.keys(data), 'created_by'];

        const result = await pool.query(
          `INSERT INTO content_calendar_events (${insertFields.join(', ')})
           VALUES (${insertFields.map((field, index) => `$${index + 1}`).join(', ')})
           RETURNING *`,
          [...Object.values(data), req.user.user_id]
        );

        const event = result.rows[0];

        await writeAudit({
          actorUserId: req.user.user_id,
          action: 'content_calendar_event_created',
          entityType: 'content_calendar_event',
          entityId: String(event.event_id),
          details: { title: event.title },
          ipAddress: req.ip,
          requestId: req.requestId
        });

        return res.status(201).json({ event });
      } catch (error) {
        if (error.code === '23503') {
          return res.status(400).json({
            error: 'Invalid client, project or assigned user reference'
          });
        }
        return next(error);
      }
    }
  );

  app.patch(
    '/api/content-calendar/:id',
    requireDatabase,
    requireAuth,
    requirePermission('content_calendar.edit'),
    async (req, res, next) => {
      try {
        if (!validId(req.params.id)) {
          return res.status(400).json({ error: 'Invalid event ID' });
        }

        const validation = validate(req.body ?? {}, true);
        if (validation.error) {
          return res.status(400).json({ error: validation.error });
        }

        const data = validation.value;
        const supplied = Object.keys(data);

        const assignments = supplied.map(
          (field, index) => `${field} = $${index + 1}`
        );
        assignments.push('updated_at = NOW()');

        const values = supplied.map(field => data[field]);
        values.push(req.params.id);

        const result = await pool.query(
          `UPDATE content_calendar_events
           SET ${assignments.join(', ')}
           WHERE event_id = $${values.length}
           RETURNING *`,
          values
        );

        if (!result.rowCount) {
          return res.status(404).json({ error: 'Calendar event not found' });
        }

        const event = result.rows[0];

        await writeAudit({
          actorUserId: req.user.user_id,
          action: 'content_calendar_event_updated',
          entityType: 'content_calendar_event',
          entityId: String(event.event_id),
          details: { updated_fields: supplied },
          ipAddress: req.ip,
          requestId: req.requestId
        });

        return res.json({ event });
      } catch (error) {
        if (error.code === '23503') {
          return res.status(400).json({
            error: 'Invalid client, project or assigned user reference'
          });
        }
        return next(error);
      }
    }
  );

  app.delete(
    '/api/content-calendar/:id',
    requireDatabase,
    requireAuth,
    requirePermission('content_calendar.delete'),
    async (req, res, next) => {
      try {
        if (!validId(req.params.id)) {
          return res.status(400).json({ error: 'Invalid event ID' });
        }

        const result = await pool.query(
          `DELETE FROM content_calendar_events
           WHERE event_id = $1
           RETURNING event_id, title`,
          [req.params.id]
        );

        if (!result.rowCount) {
          return res.status(404).json({ error: 'Calendar event not found' });
        }

        const event = result.rows[0];

        await writeAudit({
          actorUserId: req.user.user_id,
          action: 'content_calendar_event_deleted',
          entityType: 'content_calendar_event',
          entityId: String(event.event_id),
          details: { title: event.title },
          ipAddress: req.ip,
          requestId: req.requestId
        });

        return res.json({
          message: 'Calendar event deleted successfully',
          event
        });
      } catch (error) {
        return next(error);
      }
    }
  );
}
