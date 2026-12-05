export function registerInfluencerRoutes({
  app,
  pool,
  requireDatabase,
  requireAuth,
  requirePermission,
  writeAudit
}) {
  const influencerStatuses = new Set([
    'prospect',
    'contacted',
    'negotiating',
    'active',
    'inactive',
    'archived'
  ]);

  const editableFields = [
    'full_name',
    'email',
    'contact_phone',
    'primary_platform',
    'profile_url',
    'niche',
    'audience_size',
    'engagement_rate',
    'location',
    'status',
    'notes'
  ];

  const influencerColumns = `
    influencer_id, full_name, email, contact_phone,
    primary_platform, profile_url, niche, audience_size,
    engagement_rate, location, status, notes,
    created_at, updated_at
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
      'contact_phone',
      'primary_platform',
      'profile_url',
      'niche',
      'location',
      'status',
      'notes'
    ]) {
      if (
        body[field] !== undefined &&
        body[field] !== null &&
        typeof body[field] !== 'string'
      ) {
        return `${field} must be a string or null`;
      }
    }

    if (
      body.full_name !== undefined &&
      (typeof body.full_name !== 'string' || !body.full_name.trim())
    ) {
      return 'full_name must not be empty';
    }

    if (
      body.email &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim())
    ) {
      return 'email must be a valid email address';
    }

    if (body.profile_url) {
      try {
        const url = new URL(body.profile_url.trim());
        if (!['http:', 'https:'].includes(url.protocol)) {
          return 'profile_url must use HTTP or HTTPS';
        }
      } catch {
        return 'profile_url must be a valid URL';
      }
    }

    if (body.audience_size !== undefined && body.audience_size !== null) {
      const value = body.audience_size;
      const validNumber =
        (typeof value === 'number' &&
          Number.isSafeInteger(value) &&
          value >= 0) ||
        (typeof value === 'string' && /^\d+$/.test(value));

      if (!validNumber) {
        return 'audience_size must be a non-negative integer or null';
      }
    }

    if (body.engagement_rate !== undefined && body.engagement_rate !== null) {
      if (
        typeof body.engagement_rate !== 'number' ||
        !Number.isFinite(body.engagement_rate) ||
        body.engagement_rate < 0 ||
        body.engagement_rate > 100
      ) {
        return 'engagement_rate must be a number between 0 and 100 or null';
      }
    }

    if (
      body.status !== undefined &&
      !influencerStatuses.has(body.status)
    ) {
      return 'Invalid influencer status';
    }

    return null;
  }

  app.get(
    '/api/influencers',
    requireDatabase,
    requireAuth,
    requirePermission('influencers.view'),
    async (req, res, next) => {
      try {
        const rawLimit = req.query.limit ?? '50';
        const rawOffset = req.query.offset ?? '0';

        if (
          !/^\d+$/.test(String(rawLimit)) ||
          !/^\d+$/.test(String(rawOffset))
        ) {
          return res.status(400).json({
            error: 'limit and offset must be non-negative integers'
          });
        }

        const limit = Number(rawLimit);
        const offset = Number(rawOffset);

        if (
          !Number.isSafeInteger(limit) ||
          limit < 1 ||
          limit > 100 ||
          !Number.isSafeInteger(offset)
        ) {
          return res.status(400).json({
            error: 'limit must be 1-100 and offset must be valid'
          });
        }

        const conditions = [];
        const values = [];

        function addFilter(sql, value) {
          values.push(value);
          conditions.push(sql.replace('?', `$${values.length}`));
        }

        if (req.query.status !== undefined) {
          if (!influencerStatuses.has(req.query.status)) {
            return res.status(400).json({
              error: 'Invalid status filter'
            });
          }

          addFilter('status = ?', req.query.status);
        }

        if (req.query.primary_platform !== undefined) {
          const platform = String(req.query.primary_platform).trim();

          if (!platform || platform.length > 100) {
            return res.status(400).json({
              error: 'Invalid primary_platform filter'
            });
          }

          addFilter('primary_platform = ?', platform);
        }

        if (req.query.search !== undefined) {
          const search = String(req.query.search).trim();

          if (!search || search.length > 100) {
            return res.status(400).json({
              error: 'search must contain 1-100 characters'
            });
          }

          const pattern = `%${search}%`;

          values.push(pattern, pattern, pattern, pattern);
          const start = values.length - 3;

          conditions.push(
            `(full_name ILIKE $${start} OR email ILIKE $${start + 1} OR primary_platform ILIKE $${start + 2} OR niche ILIKE $${start + 3})`
          );
        }

        const where = conditions.length
          ? `WHERE ${conditions.join(' AND ')}`
          : '';

        const result = await pool.query(
          `SELECT ${influencerColumns}
           FROM influencers
           ${where}
           ORDER BY created_at DESC, influencer_id DESC
           LIMIT $${values.length + 1}
           OFFSET $${values.length + 2}`,
          [...values, limit, offset]
        );

        return res.json({
          influencers: result.rows,
          count: result.rows.length,
          limit,
          offset
        });
      } catch (error) {
        return next(error);
      }
    }
  );

  app.get(
    '/api/influencers/:id',
    requireDatabase,
    requireAuth,
    requirePermission('influencers.view'),
    async (req, res, next) => {
      try {
        if (!validId(req.params.id)) {
          return res.status(400).json({
            error: 'Invalid influencer ID'
          });
        }

        const result = await pool.query(
          `SELECT ${influencerColumns}
           FROM influencers
           WHERE influencer_id = $1`,
          [req.params.id]
        );

        if (!result.rows.length) {
          return res.status(404).json({
            error: 'Influencer not found'
          });
        }

        return res.json({ influencer: result.rows[0] });
      } catch (error) {
        return next(error);
      }
    }
  );

  app.post(
    '/api/influencers',
    requireDatabase,
    requireAuth,
    requirePermission('influencers.create'),
    async (req, res, next) => {
      try {
        const body = req.body;
        const validationError = validateFields(body, true);

        if (validationError) {
          return res.status(400).json({ error: validationError });
        }

        const fields = Object.keys(body);
        const values = fields.map(field => {
          const value = body[field];

          if (typeof value === 'string') {
            return field === 'full_name' ? value.trim() : value.trim() || null;
          }

          return value;
        });

        const result = await pool.query(
          `INSERT INTO influencers (${fields.join(', ')})
           VALUES (${fields.map((_, i) => `$${i + 1}`).join(', ')})
           RETURNING ${influencerColumns}`,
          values
        );

        const influencer = result.rows[0];

        await writeAudit({
          actorUserId: req.user.user_id,
          action: 'influencer_created',
          entityType: 'influencer',
          entityId: String(influencer.influencer_id),
          details: {
            full_name: influencer.full_name,
            status: influencer.status,
            primary_platform: influencer.primary_platform
          },
          requestId: req.requestId,
          ipAddress: req.ip
        });

        return res.status(201).json({ influencer });
      } catch (error) {
        return next(error);
      }
    }
  );

  app.patch(
    '/api/influencers/:id',
    requireDatabase,
    requireAuth,
    requirePermission('influencers.edit'),
    async (req, res, next) => {
      try {
        if (!validId(req.params.id)) {
          return res.status(400).json({
            error: 'Invalid influencer ID'
          });
        }

        const body = req.body;
        const validationError = validateFields(body, false);

        if (validationError) {
          return res.status(400).json({ error: validationError });
        }

        const fields = Object.keys(body);
        const values = fields.map(field => {
          const value = body[field];

          if (typeof value === 'string') {
            return field === 'full_name' ? value.trim() : value.trim() || null;
          }

          return value;
        });

        const assignments = fields.map(
          (field, index) => `${field} = $${index + 1}`
        );

        assignments.push('updated_at = NOW()');
        values.push(req.params.id);

        const result = await pool.query(
          `UPDATE influencers
           SET ${assignments.join(', ')}
           WHERE influencer_id = $${values.length}
           RETURNING ${influencerColumns}`,
          values
        );

        if (!result.rows.length) {
          return res.status(404).json({
            error: 'Influencer not found'
          });
        }

        const influencer = result.rows[0];

        await writeAudit({
          actorUserId: req.user.user_id,
          action: 'influencer_updated',
          entityType: 'influencer',
          entityId: String(influencer.influencer_id),
          details: { updated_fields: fields },
          requestId: req.requestId,
          ipAddress: req.ip
        });

        return res.json({ influencer });
      } catch (error) {
        return next(error);
      }
    }
  );

  app.delete(
    '/api/influencers/:id',
    requireDatabase,
    requireAuth,
    requirePermission('influencers.delete'),
    async (req, res, next) => {
      try {
        if (!validId(req.params.id)) {
          return res.status(400).json({
            error: 'Invalid influencer ID'
          });
        }

        const result = await pool.query(
          `DELETE FROM influencers
           WHERE influencer_id = $1
           RETURNING influencer_id, full_name`,
          [req.params.id]
        );

        if (!result.rows.length) {
          return res.status(404).json({
            error: 'Influencer not found'
          });
        }

        const influencer = result.rows[0];

        await writeAudit({
          actorUserId: req.user.user_id,
          action: 'influencer_deleted',
          entityType: 'influencer',
          entityId: String(influencer.influencer_id),
          details: { full_name: influencer.full_name },
          requestId: req.requestId,
          ipAddress: req.ip
        });

        return res.json({
          message: 'Influencer deleted successfully',
          influencer
        });
      } catch (error) {
        if (error.code === '23503') {
          return res.status(409).json({
            error: 'This influencer is linked to a campaign and cannot be deleted.'
          });
        }

        return next(error);
      }
    }
  );
}
