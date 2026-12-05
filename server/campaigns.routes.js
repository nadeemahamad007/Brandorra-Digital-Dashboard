export function registerCampaignRoutes({
  app, pool, requireDatabase, requireAuth, requirePermission, writeAudit
}) {
  const statuses = new Set(['planning', 'active', 'paused', 'completed', 'cancelled']);
  const fields = [
    'project_id', 'client_id', 'campaign_name', 'campaign_type',
    'description', 'budget_amount', 'currency', 'start_date',
    'end_date', 'status'
  ];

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

      if (['project_id', 'client_id'].includes(field)) {
        if (value === null || value === '') data[field] = null;
        else if (!validId(String(value))) return { error: `Invalid ${field}` };
        else data[field] = String(value);
      } else if (['campaign_name', 'campaign_type', 'description'].includes(field)) {
        const max = field === 'campaign_name' ? 200 : field === 'campaign_type' ? 100 : 10000;

        if (field === 'campaign_name') {
          if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
            return { error: 'campaign_name must contain 1-200 characters' };
          }
          data[field] = value.trim();
        } else if (value === null) {
          data[field] = null;
        } else if (typeof value !== 'string' || value.length > max) {
          return { error: `Invalid ${field}` };
        } else {
          data[field] = value.trim() || null;
        }
      } else if (field === 'budget_amount') {
        if (value === null || value === '') data[field] = null;
        else if (
          !['string', 'number'].includes(typeof value) ||
          !Number.isFinite(Number(value)) ||
          Number(value) < 0
        ) {
          return { error: 'budget_amount must be a non-negative number or null' };
        } else {
          data[field] = String(value);
        }
      } else if (field === 'currency') {
        if (typeof value !== 'string' || !/^[A-Za-z]{3}$/.test(value)) {
          return { error: 'currency must be a three-letter currency code' };
        }
        data.currency = value.toUpperCase();
      } else if (['start_date', 'end_date'].includes(field)) {
        if (value === null || value === '') data[field] = null;
        else if (!validDate(value)) return { error: `${field} must be a valid YYYY-MM-DD date` };
        else data[field] = value;
      } else if (field === 'status') {
        if (!statuses.has(value)) return { error: 'Invalid campaign status' };
        data.status = value;
      }
    }

    if (!partial && !data.campaign_name) return { error: 'campaign_name is required' };
    if (!partial && !data.currency) return { error: 'currency is required' };

    if (data.start_date && data.end_date && data.end_date < data.start_date) {
      return { error: 'end_date cannot be earlier than start_date' };
    }

    return { value: data };
  }

  const columns = `
    ca.campaign_id, ca.project_id, p.project_name,
    ca.client_id, c.client_name, ca.campaign_name,
    ca.campaign_type, ca.description, ca.budget_amount,
    ca.currency, ca.start_date::text AS start_date,
    ca.end_date::text AS end_date, ca.status,
    ca.created_at, ca.updated_at
  `;

  app.get('/api/campaigns', requireDatabase, requireAuth, requirePermission('campaigns.view'), async (req, res, next) => {
    try {
      const page = Number(req.query.page ?? 1);
      const limit = Number(req.query.limit ?? 20);

      if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
        return res.status(400).json({ error: 'Invalid pagination values' });
      }

      const conditions = [];
      const values = [];

      if (req.query.status !== undefined) {
        if (!statuses.has(req.query.status)) return res.status(400).json({ error: 'Invalid campaign status filter' });
        values.push(req.query.status);
        conditions.push(`ca.status = $${values.length}`);
      }

      if (req.query.project_id !== undefined) {
        if (!validId(req.query.project_id)) return res.status(400).json({ error: 'Invalid project_id' });
        values.push(req.query.project_id);
        conditions.push(`ca.project_id = $${values.length}`);
      }

      if (req.query.client_id !== undefined) {
        if (!validId(req.query.client_id)) return res.status(400).json({ error: 'Invalid client_id' });
        values.push(req.query.client_id);
        conditions.push(`ca.client_id = $${values.length}`);
      }

      if (req.query.search !== undefined) {
        if (typeof req.query.search !== 'string' || !req.query.search.trim() || req.query.search.length > 100) {
          return res.status(400).json({ error: 'Invalid search value' });
        }
        values.push(`%${req.query.search.trim()}%`);
        conditions.push(`(ca.campaign_name ILIKE $${values.length} OR ca.campaign_type ILIKE $${values.length} OR c.client_name ILIKE $${values.length})`);
      }

      const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

      const count = await pool.query(
        `SELECT COUNT(*)::int AS total
         FROM campaigns ca
         LEFT JOIN clients c ON c.client_id = ca.client_id
         ${where}`,
        values
      );

      const listValues = [...values, limit, (page - 1) * limit];

      const result = await pool.query(
        `SELECT ${columns}
         FROM campaigns ca
         LEFT JOIN projects p ON p.project_id = ca.project_id
         LEFT JOIN clients c ON c.client_id = ca.client_id
         ${where}
         ORDER BY ca.created_at DESC, ca.campaign_id DESC
         LIMIT $${listValues.length - 1} OFFSET $${listValues.length}`,
        listValues
      );

      return res.json({
        campaigns: result.rows,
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

  app.get('/api/campaigns/:id', requireDatabase, requireAuth, requirePermission('campaigns.view'), async (req, res, next) => {
    try {
      if (!validId(req.params.id)) return res.status(400).json({ error: 'Invalid campaign ID' });

      const result = await pool.query(
        `SELECT ${columns}
         FROM campaigns ca
         LEFT JOIN projects p ON p.project_id = ca.project_id
         LEFT JOIN clients c ON c.client_id = ca.client_id
         WHERE ca.campaign_id = $1`,
        [req.params.id]
      );

      if (!result.rowCount) return res.status(404).json({ error: 'Campaign not found' });
      return res.json({ campaign: result.rows[0] });
    } catch (error) {
      return next(error);
    }
  });

  app.post('/api/campaigns', requireDatabase, requireAuth, requirePermission('campaigns.create'), async (req, res, next) => {
    try {
      const validation = validate(req.body ?? {});
      if (validation.error) return res.status(400).json({ error: validation.error });

      const data = {
        status: 'planning',
        currency: 'INR',
        ...validation.value
      };

      if (data.start_date && data.end_date && data.end_date < data.start_date) {
        return res.status(400).json({ error: 'end_date cannot be earlier than start_date' });
      }

      const result = await pool.query(
        `INSERT INTO campaigns (${fields.join(', ')})
         VALUES (${fields.map((field, index) => `$${index + 1}`).join(', ')})
         RETURNING *`,
        fields.map(field => data[field] ?? null)
      );

      const campaign = result.rows[0];

      await writeAudit({
        actorUserId: req.user.user_id,
        action: 'campaign_created',
        entityType: 'campaign',
        entityId: String(campaign.campaign_id),
        details: { campaign_name: campaign.campaign_name },
        ipAddress: req.ip,
        requestId: req.requestId
      });

      return res.status(201).json({ campaign });
    } catch (error) {
      if (error.code === '23503') return res.status(400).json({ error: 'Invalid project or client reference' });
      return next(error);
    }
  });

  app.patch('/api/campaigns/:id', requireDatabase, requireAuth, requirePermission('campaigns.edit'), async (req, res, next) => {
    try {
      if (!validId(req.params.id)) return res.status(400).json({ error: 'Invalid campaign ID' });

      const validation = validate(req.body ?? {}, true);
      if (validation.error) return res.status(400).json({ error: validation.error });

      const data = validation.value;
      const existing = await pool.query(
        `SELECT start_date::text AS start_date, end_date::text AS end_date
         FROM campaigns WHERE campaign_id = $1`,
        [req.params.id]
      );

      if (!existing.rowCount) return res.status(404).json({ error: 'Campaign not found' });

      const merged = { ...existing.rows[0], ...data };
      if (merged.start_date && merged.end_date && merged.end_date < merged.start_date) {
        return res.status(400).json({ error: 'end_date cannot be earlier than start_date' });
      }

      const supplied = Object.keys(data);
      const assignments = supplied.map((field, index) => `${field} = $${index + 1}`);
      assignments.push('updated_at = NOW()');

      const values = supplied.map(field => data[field]);
      values.push(req.params.id);

      const result = await pool.query(
        `UPDATE campaigns
         SET ${assignments.join(', ')}
         WHERE campaign_id = $${values.length}
         RETURNING *`,
        values
      );

      const campaign = result.rows[0];

      await writeAudit({
        actorUserId: req.user.user_id,
        action: 'campaign_updated',
        entityType: 'campaign',
        entityId: String(campaign.campaign_id),
        details: { updated_fields: supplied },
        ipAddress: req.ip,
        requestId: req.requestId
      });

      return res.json({ campaign });
    } catch (error) {
      if (error.code === '23503') return res.status(400).json({ error: 'Invalid project or client reference' });
      return next(error);
    }
  });

  app.delete('/api/campaigns/:id', requireDatabase, requireAuth, requirePermission('campaigns.delete'), async (req, res, next) => {
    const db = await pool.connect();
    let transactionStarted = false;

    try {
      if (!validId(req.params.id)) {
        return res.status(400).json({ error: 'Invalid campaign ID' });
      }

      await db.query('BEGIN');
      transactionStarted = true;

      const campaignResult = await db.query(
        `SELECT campaign_id, campaign_name
         FROM campaigns
         WHERE campaign_id = $1
         FOR UPDATE`,
        [req.params.id]
      );

      if (!campaignResult.rowCount) {
        await db.query('ROLLBACK');
        transactionStarted = false;
        return res.status(404).json({ error: 'Campaign not found' });
      }

      const campaign = campaignResult.rows[0];

      const linkedResult = await db.query(
        `SELECT COUNT(*)::int AS count
         FROM influencer_campaigns
         WHERE campaign_id = $1`,
        [req.params.id]
      );

      const linkedAssignments = linkedResult.rows[0].count;

      if (linkedAssignments > 0) {
        await db.query('ROLLBACK');
        transactionStarted = false;
        return res.status(409).json({
          error: 'Campaign cannot be deleted because it has linked influencer assignments.',
          linked_influencer_assignments: linkedAssignments
        });
      }

      await db.query(
        'DELETE FROM campaigns WHERE campaign_id = $1',
        [req.params.id]
      );

      await db.query('COMMIT');
      transactionStarted = false;

      await writeAudit({
        actorUserId: req.user.user_id,
        action: 'campaign_deleted',
        entityType: 'campaign',
        entityId: String(campaign.campaign_id),
        details: { campaign_name: campaign.campaign_name },
        ipAddress: req.ip,
        requestId: req.requestId
      });

      return res.json({ message: 'Campaign deleted successfully', campaign });
    } catch (error) {
      if (transactionStarted) {
        await db.query('ROLLBACK').catch(() => {});
      }

      if (error.code === '23503') {
        return res.status(409).json({
          error: 'Campaign has linked records and cannot be deleted.'
        });
      }

      return next(error);
    } finally {
      db.release();
    }
  });
}