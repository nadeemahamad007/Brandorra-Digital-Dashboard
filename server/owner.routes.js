const PROVIDERS = new Set([
  'workindia',
  'whatsapp',
  'instagram',
  'facebook',
  'google_sheets'
]);

const PRIORITIES = new Set(['low', 'medium', 'high', 'urgent']);
const REQUISITION_STATUSES = new Set(['draft', 'open', 'paused', 'closed', 'filled']);
const EMPLOYMENT_TYPES = new Set(['full_time', 'part_time', 'contract', 'intern']);
const TEMPLATE_STATUSES = new Set(['draft', 'pending', 'approved', 'rejected', 'paused']);
const BROADCAST_STATUSES = new Set(['draft', 'scheduled', 'sending', 'sent', 'failed', 'cancelled']);
const ASSIGNMENT_STATUSES = new Set(['assigned', 'in_progress', 'submitted', 'approved', 'paid', 'cancelled']);
const LEAD_STATUSES = new Set(['new', 'contacted', 'qualified', 'converted', 'lost']);
const SHEET_STATUSES = new Set(['active', 'paused', 'error']);
const SYNC_FREQUENCIES = new Set(['manual', 'hourly', 'daily', 'weekly']);
const TARGET_ENTITIES = new Set(['candidates', 'employees', 'clients', 'leads']);

const cleanText = (value, maxLength) => {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  return text ? text.slice(0, maxLength) : null;
};

const cleanNumber = (value) => {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

const has = (object, key) =>
  Object.prototype.hasOwnProperty.call(object, key);

const isValidId = (value) => typeof value === 'string' && /^[1-9]\d*$/.test(value);

const unsupportedFields = (body, allowed) => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return 'Request body must be a JSON object';
  }
  const extra = Object.keys(body).filter((key) => !allowed.includes(key));
  return extra.length ? `Unsupported fields: ${extra.join(', ')}` : null;
};

export function registerOwnerConsoleRoutes({
  app,
  pool,
  requireDatabase,
  requireAuth
}) {
  const requireOwner = async (req, res, next) => {
    try {
      const result = await pool.query(
        `SELECT 1
         FROM user_roles ur
         JOIN roles r ON r.role_id = ur.role_id
         WHERE ur.user_id = $1 AND r.role_name = 'owner'
         LIMIT 1`,
        [req.user.user_id]
      );

      if (!result.rowCount) {
        return res.status(403).json({ error: 'Owner access is required.' });
      }

      return next();
    } catch (error) {
      console.error('Owner guard failed:', error.message);
      return res.status(500).json({ error: 'Unable to verify owner access.' });
    }
  };

  const owner = [requireDatabase, requireAuth, requireOwner];

  app.get('/api/owner/overview', ...owner, async (req, res) => {
    try {
      const [
        requisitions,
        candidates,
        templates,
        broadcasts,
        leads,
        sheets,
        integrations
      ] = await Promise.all([
        pool.query(
          `SELECT
             COUNT(*) FILTER (WHERE status = 'open')::int AS open_roles,
             COALESCE(SUM(openings) FILTER (WHERE status = 'open'), 0)::int AS open_seats,
             COALESCE(SUM(spend_amount), 0)::numeric AS total_spend,
             COALESCE(SUM(hires_count), 0)::int AS total_hires
           FROM owner_requisitions`
        ),
        pool.query(
          `SELECT hiring_status, COUNT(*)::int AS count
           FROM candidates
           WHERE archived_at IS NULL
           GROUP BY hiring_status`
        ),
        pool.query(
          `SELECT status, COUNT(*)::int AS count
           FROM owner_whatsapp_templates
           GROUP BY status`
        ),
        pool.query(
          `SELECT status, COUNT(*)::int AS count,
                  COALESCE(SUM(sent_count), 0)::int AS sent
           FROM owner_whatsapp_broadcasts
           GROUP BY status`
        ),
        pool.query(
          `SELECT status, COUNT(*)::int AS count
           FROM owner_facebook_leads
           GROUP BY status`
        ),
        pool.query(
          `SELECT
             COUNT(*)::int AS total,
             COUNT(*) FILTER (WHERE status = 'active')::int AS active,
             MAX(last_synced_at) AS last_synced_at
           FROM owner_sheet_connections`
        ),
        pool.query(`SELECT * FROM owner_integrations ORDER BY integration_id`)
      ]);

      const countMap = (rows, key = 'status') =>
        rows.reduce((result, row) => {
          result[row[key]] = Number(row.count) || 0;
          return result;
        }, {});

      return res.json({
        overview: {
          requisitions: requisitions.rows[0],
          candidates: {
            total: candidates.rows.reduce((sum, row) => sum + Number(row.count), 0),
            by_status: countMap(candidates.rows, 'hiring_status')
          },
          templates: {
            total: templates.rows.reduce((sum, row) => sum + Number(row.count), 0),
            by_status: countMap(templates.rows)
          },
          broadcasts: {
            total: broadcasts.rows.reduce((sum, row) => sum + Number(row.count), 0),
            sent: broadcasts.rows.reduce((sum, row) => sum + Number(row.sent), 0),
            by_status: countMap(broadcasts.rows)
          },
          leads: {
            total: leads.rows.reduce((sum, row) => sum + Number(row.count), 0),
            by_status: countMap(leads.rows)
          },
          sheets: sheets.rows[0],
          integrations: integrations.rows
        }
      });
    } catch (error) {
      console.error('Owner overview failed:', error.message);
      return res.status(500).json({ error: 'Unable to load owner overview.' });
    }
  });

  // Integrations / connected accounts
  app.get('/api/owner/integrations', ...owner, async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT integration_id, provider, account_name, external_id,
                status, config, connected_at, updated_at
         FROM owner_integrations ORDER BY integration_id`
      );
      return res.json({ integrations: result.rows });
    } catch (error) {
      console.error('Owner integrations failed:', error.message);
      return res.status(500).json({ error: 'Unable to load integrations.' });
    }
  });

  app.put('/api/owner/integrations/:provider', ...owner, async (req, res) => {
    const provider = String(req.params.provider || '').toLowerCase();

    if (!PROVIDERS.has(provider)) {
      return res.status(400).json({ error: 'Unknown integration provider.' });
    }

    const body = req.body ?? {};
    const allowed = ['account_name', 'external_id', 'status', 'config'];
    const invalid = unsupportedFields(body, allowed);

    if (invalid) {
      return res.status(400).json({ error: invalid });
    }

    const status = cleanText(body.status, 30) || 'not_connected';

    if (!['connected', 'pending', 'not_connected', 'error'].includes(status)) {
      return res.status(400).json({ error: 'Invalid integration status.' });
    }

    const config = body.config && typeof body.config === 'object' && !Array.isArray(body.config)
      ? body.config
      : {};

    try {
      const existing = await pool.query(
        `SELECT * FROM owner_integrations WHERE provider = $1`,
        [provider]
      );

      const current = existing.rows[0] || {};
      const mergedConfig = { ...(current.config || {}), ...config };
      const accountName = cleanText(body.account_name, 180);
      const externalId = cleanText(body.external_id, 180);

      const saved = await pool.query(
        `INSERT INTO owner_integrations
           (provider, account_name, external_id, status, config, connected_by, connected_at, updated_at)
         VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, NOW())
         ON CONFLICT (provider) DO UPDATE SET
           account_name = EXCLUDED.account_name,
           external_id = EXCLUDED.external_id,
           status = EXCLUDED.status,
           config = EXCLUDED.config,
           connected_by = EXCLUDED.connected_by,
           connected_at = EXCLUDED.connected_at,
           updated_at = NOW()
         RETURNING *`,
        [
          provider,
          accountName,
          externalId,
          status,
          JSON.stringify(mergedConfig),
          req.user.user_id,
          status === 'connected' ? (current.connected_at || new Date()) : null
        ]
      );

      return res.json({ integration: saved.rows[0] });
    } catch (error) {
      console.error('Owner integration save failed:', error.message);
      return res.status(500).json({ error: 'Unable to save integration.' });
    }
  });

  app.delete('/api/owner/integrations/:provider', ...owner, async (req, res) => {
    const provider = String(req.params.provider || '').toLowerCase();

    if (!PROVIDERS.has(provider)) {
      return res.status(400).json({ error: 'Unknown integration provider.' });
    }

    try {
      const result = await pool.query(
        `UPDATE owner_integrations
         SET account_name = NULL, external_id = NULL, status = 'not_connected',
             config = '{}'::jsonb, connected_by = NULL, connected_at = NULL,
             updated_at = NOW()
         WHERE provider = $1
         RETURNING *`,
        [provider]
      );

      return res.json({ integration: result.rows[0] || null });
    } catch (error) {
      console.error('Owner integration disconnect failed:', error.message);
      return res.status(500).json({ error: 'Unable to disconnect integration.' });
    }
  });

  // Requisitions / jobs
  app.get('/api/owner/requisitions', ...owner, async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT r.*, u.full_name AS created_by_name
         FROM owner_requisitions r
         LEFT JOIN app_users u ON u.user_id = r.created_by
         ORDER BY
           CASE r.status WHEN 'open' THEN 0 WHEN 'paused' THEN 1 ELSE 2 END,
           r.created_at DESC`
      );
      return res.json({ records: result.rows });
    } catch (error) {
      console.error('Owner requisitions failed:', error.message);
      return res.status(500).json({ error: 'Unable to load requisitions.' });
    }
  });

  app.post('/api/owner/requisitions', ...owner, async (req, res) => {
    const body = req.body ?? {};
    const allowed = [
      'title', 'department', 'location', 'employment_type', 'openings',
      'budget_min', 'budget_max', 'spend_amount', 'hires_count', 'priority',
      'status', 'source', 'job_link', 'description'
    ];
    const invalid = unsupportedFields(body, allowed);
    if (invalid) return res.status(400).json({ error: invalid });

    const title = cleanText(body.title, 180);
    if (!title) return res.status(400).json({ error: 'Role title is required.' });

    const priority = cleanText(body.priority, 20) || 'medium';
    const status = cleanText(body.status, 30) || 'open';
    const employmentType = cleanText(body.employment_type, 40) || 'full_time';
    const openings = cleanNumber(body.openings);

    if (!PRIORITIES.has(priority)) return res.status(400).json({ error: 'Invalid priority.' });
    if (!REQUISITION_STATUSES.has(status)) return res.status(400).json({ error: 'Invalid status.' });
    if (!EMPLOYMENT_TYPES.has(employmentType)) return res.status(400).json({ error: 'Invalid employment type.' });
    if (openings !== null && (!Number.isInteger(openings) || openings < 1)) {
      return res.status(400).json({ error: 'Openings must be a positive whole number.' });
    }

    try {
      const result = await pool.query(
        `INSERT INTO owner_requisitions
           (title, department, location, employment_type, openings,
            budget_min, budget_max, spend_amount, hires_count, priority,
            status, source, job_link, description, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
         RETURNING *`,
        [
          title,
          cleanText(body.department, 120),
          cleanText(body.location, 150),
          employmentType,
          openings || 1,
          cleanNumber(body.budget_min),
          cleanNumber(body.budget_max),
          cleanNumber(body.spend_amount) || 0,
          Math.max(0, cleanNumber(body.hires_count) || 0),
          priority,
          status,
          cleanText(body.source, 60) || 'WorkIndia',
          cleanText(body.job_link, 2000),
          cleanText(body.description, 4000),
          req.user.user_id
        ]
      );

      return res.status(201).json({ record: result.rows[0] });
    } catch (error) {
      console.error('Owner requisition create failed:', error.message);
      return res.status(500).json({ error: 'Unable to create requisition.' });
    }
  });

  app.patch('/api/owner/requisitions/:id', ...owner, async (req, res) => {
    if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid requisition ID.' });

    const body = req.body ?? {};
    const allowed = [
      'title', 'department', 'location', 'employment_type', 'openings',
      'budget_min', 'budget_max', 'spend_amount', 'hires_count', 'priority',
      'status', 'source', 'job_link', 'description'
    ];
    const invalid = unsupportedFields(body, allowed);
    if (invalid) return res.status(400).json({ error: invalid });

    try {
      const existing = await pool.query(
        `SELECT * FROM owner_requisitions WHERE requisition_id = $1`,
        [req.params.id]
      );

      if (!existing.rowCount) return res.status(404).json({ error: 'Requisition not found.' });

      const current = existing.rows[0];
      const title = has(body, 'title') ? cleanText(body.title, 180) : current.title;
      if (!title) return res.status(400).json({ error: 'Role title is required.' });

      const priority = has(body, 'priority') ? cleanText(body.priority, 20) : current.priority;
      const status = has(body, 'status') ? cleanText(body.status, 30) : current.status;
      const employmentType = has(body, 'employment_type')
        ? cleanText(body.employment_type, 40) : current.employment_type;

      if (!PRIORITIES.has(priority)) return res.status(400).json({ error: 'Invalid priority.' });
      if (!REQUISITION_STATUSES.has(status)) return res.status(400).json({ error: 'Invalid status.' });
      if (!EMPLOYMENT_TYPES.has(employmentType)) return res.status(400).json({ error: 'Invalid employment type.' });

      const openings = has(body, 'openings') ? cleanNumber(body.openings) : Number(current.openings);
      if (!Number.isInteger(openings) || openings < 1) {
        return res.status(400).json({ error: 'Openings must be a positive whole number.' });
      }

      const result = await pool.query(
        `UPDATE owner_requisitions SET
           title = $1, department = $2, location = $3, employment_type = $4,
           openings = $5, budget_min = $6, budget_max = $7, spend_amount = $8,
           hires_count = $9, priority = $10, status = $11, source = $12,
           job_link = $13, description = $14, updated_at = NOW()
         WHERE requisition_id = $15
         RETURNING *`,
        [
          title,
          has(body, 'department') ? cleanText(body.department, 120) : current.department,
          has(body, 'location') ? cleanText(body.location, 150) : current.location,
          employmentType,
          openings,
          has(body, 'budget_min') ? cleanNumber(body.budget_min) : current.budget_min,
          has(body, 'budget_max') ? cleanNumber(body.budget_max) : current.budget_max,
          has(body, 'spend_amount') ? (cleanNumber(body.spend_amount) || 0) : current.spend_amount,
          has(body, 'hires_count')
            ? Math.max(0, cleanNumber(body.hires_count) || 0)
            : current.hires_count,
          priority,
          status,
          has(body, 'source') ? (cleanText(body.source, 60) || 'WorkIndia') : current.source,
          has(body, 'job_link') ? cleanText(body.job_link, 2000) : current.job_link,
          has(body, 'description') ? cleanText(body.description, 4000) : current.description,
          req.params.id
        ]
      );

      return res.json({ record: result.rows[0] });
    } catch (error) {
      console.error('Owner requisition update failed:', error.message);
      return res.status(500).json({ error: 'Unable to update requisition.' });
    }
  });

  app.delete('/api/owner/requisitions/:id', ...owner, async (req, res) => {
    if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid requisition ID.' });

    try {
      const result = await pool.query(
        `DELETE FROM owner_requisitions WHERE requisition_id = $1 RETURNING requisition_id`,
        [req.params.id]
      );
      if (!result.rowCount) return res.status(404).json({ error: 'Requisition not found.' });
      return res.json({ deleted: true, requisition_id: Number(req.params.id) });
    } catch (error) {
      console.error('Owner requisition delete failed:', error.message);
      return res.status(500).json({ error: 'Unable to delete requisition.' });
    }
  });

  // WhatsApp templates
  app.get('/api/owner/whatsapp/templates', ...owner, async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT * FROM owner_whatsapp_templates
         ORDER BY updated_at DESC, template_id DESC`
      );
      return res.json({ records: result.rows });
    } catch (error) {
      console.error('WhatsApp templates failed:', error.message);
      return res.status(500).json({ error: 'Unable to load templates.' });
    }
  });

  app.post('/api/owner/whatsapp/templates', ...owner, async (req, res) => {
    const body = req.body ?? {};
    const allowed = [
      'name', 'category', 'language', 'header_text', 'body',
      'footer_text', 'variables', 'status'
    ];
    const invalid = unsupportedFields(body, allowed);
    if (invalid) return res.status(400).json({ error: invalid });

    const name = cleanText(body.name, 120);
    const templateBody = cleanText(body.body, 4000);
    const status = cleanText(body.status, 30) || 'draft';

    if (!name) return res.status(400).json({ error: 'Template name is required.' });
    if (!templateBody) return res.status(400).json({ error: 'Template body is required.' });
    if (!TEMPLATE_STATUSES.has(status)) return res.status(400).json({ error: 'Invalid template status.' });

    try {
      const result = await pool.query(
        `INSERT INTO owner_whatsapp_templates
           (name, category, language, header_text, body, footer_text,
            variables, status, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         RETURNING *`,
        [
          name,
          cleanText(body.category, 40) || 'utility',
          cleanText(body.language, 20) || 'en',
          cleanText(body.header_text, 180),
          templateBody,
          cleanText(body.footer_text, 180),
          cleanText(body.variables, 500),
          status,
          req.user.user_id
        ]
      );
      return res.status(201).json({ record: result.rows[0] });
    } catch (error) {
      console.error('WhatsApp template create failed:', error.message);
      return res.status(500).json({ error: 'Unable to create template.' });
    }
  });

  app.patch('/api/owner/whatsapp/templates/:id', ...owner, async (req, res) => {
    if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid template ID.' });

    const body = req.body ?? {};
    const allowed = [
      'name', 'category', 'language', 'header_text', 'body',
      'footer_text', 'variables', 'status'
    ];
    const invalid = unsupportedFields(body, allowed);
    if (invalid) return res.status(400).json({ error: invalid });

    try {
      const existing = await pool.query(
        `SELECT * FROM owner_whatsapp_templates WHERE template_id = $1`,
        [req.params.id]
      );
      if (!existing.rowCount) return res.status(404).json({ error: 'Template not found.' });

      const current = existing.rows[0];
      const name = has(body, 'name') ? cleanText(body.name, 120) : current.name;
      const templateBody = has(body, 'body') ? cleanText(body.body, 4000) : current.body;
      const status = has(body, 'status') ? cleanText(body.status, 30) : current.status;

      if (!name) return res.status(400).json({ error: 'Template name is required.' });
      if (!templateBody) return res.status(400).json({ error: 'Template body is required.' });
      if (!TEMPLATE_STATUSES.has(status)) return res.status(400).json({ error: 'Invalid template status.' });

      const result = await pool.query(
        `UPDATE owner_whatsapp_templates SET
           name = $1, category = $2, language = $3, header_text = $4,
           body = $5, footer_text = $6, variables = $7, status = $8,
           updated_at = NOW()
         WHERE template_id = $9
         RETURNING *`,
        [
          name,
          has(body, 'category') ? (cleanText(body.category, 40) || 'utility') : current.category,
          has(body, 'language') ? (cleanText(body.language, 20) || 'en') : current.language,
          has(body, 'header_text') ? cleanText(body.header_text, 180) : current.header_text,
          templateBody,
          has(body, 'footer_text') ? cleanText(body.footer_text, 180) : current.footer_text,
          has(body, 'variables') ? cleanText(body.variables, 500) : current.variables,
          status,
          req.params.id
        ]
      );
      return res.json({ record: result.rows[0] });
    } catch (error) {
      console.error('WhatsApp template update failed:', error.message);
      return res.status(500).json({ error: 'Unable to update template.' });
    }
  });

  app.delete('/api/owner/whatsapp/templates/:id', ...owner, async (req, res) => {
    if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid template ID.' });

    try {
      const result = await pool.query(
        `DELETE FROM owner_whatsapp_templates WHERE template_id = $1 RETURNING template_id`,
        [req.params.id]
      );
      if (!result.rowCount) return res.status(404).json({ error: 'Template not found.' });
      return res.json({ deleted: true, template_id: Number(req.params.id) });
    } catch (error) {
      console.error('WhatsApp template delete failed:', error.message);
      return res.status(500).json({ error: 'Unable to delete template.' });
    }
  });

  // WhatsApp broadcasts
  app.get('/api/owner/whatsapp/broadcasts', ...owner, async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT b.*, t.name AS template_name
         FROM owner_whatsapp_broadcasts b
         LEFT JOIN owner_whatsapp_templates t ON t.template_id = b.template_id
         ORDER BY b.created_at DESC`
      );
      return res.json({ records: result.rows });
    } catch (error) {
      console.error('WhatsApp broadcasts failed:', error.message);
      return res.status(500).json({ error: 'Unable to load broadcasts.' });
    }
  });

  app.post('/api/owner/whatsapp/broadcasts', ...owner, async (req, res) => {
    const body = req.body ?? {};
    const allowed = [
      'name', 'template_id', 'audience', 'audience_size',
      'scheduled_at', 'status', 'sent_count', 'failed_count'
    ];
    const invalid = unsupportedFields(body, allowed);
    if (invalid) return res.status(400).json({ error: invalid });

    const name = cleanText(body.name, 150);
    const status = cleanText(body.status, 30) || 'draft';
    const templateId = cleanNumber(body.template_id);

    if (!name) return res.status(400).json({ error: 'Broadcast name is required.' });
    if (!BROADCAST_STATUSES.has(status)) return res.status(400).json({ error: 'Invalid broadcast status.' });

    try {
      const result = await pool.query(
        `INSERT INTO owner_whatsapp_broadcasts
           (name, template_id, audience, audience_size, scheduled_at,
            status, sent_count, failed_count, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         RETURNING *`,
        [
          name,
          templateId,
          cleanText(body.audience, 150),
          Math.max(0, cleanNumber(body.audience_size) || 0),
          cleanText(body.scheduled_at, 40),
          status,
          Math.max(0, cleanNumber(body.sent_count) || 0),
          Math.max(0, cleanNumber(body.failed_count) || 0),
          req.user.user_id
        ]
      );
      return res.status(201).json({ record: result.rows[0] });
    } catch (error) {
      console.error('WhatsApp broadcast create failed:', error.message);
      return res.status(500).json({ error: 'Unable to create broadcast.' });
    }
  });

  app.patch('/api/owner/whatsapp/broadcasts/:id', ...owner, async (req, res) => {
    if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid broadcast ID.' });

    const body = req.body ?? {};
    const allowed = [
      'name', 'template_id', 'audience', 'audience_size',
      'scheduled_at', 'status', 'sent_count', 'failed_count'
    ];
    const invalid = unsupportedFields(body, allowed);
    if (invalid) return res.status(400).json({ error: invalid });

    try {
      const existing = await pool.query(
        `SELECT * FROM owner_whatsapp_broadcasts WHERE broadcast_id = $1`,
        [req.params.id]
      );
      if (!existing.rowCount) return res.status(404).json({ error: 'Broadcast not found.' });

      const current = existing.rows[0];
      const name = has(body, 'name') ? cleanText(body.name, 150) : current.name;
      const status = has(body, 'status') ? cleanText(body.status, 30) : current.status;

      if (!name) return res.status(400).json({ error: 'Broadcast name is required.' });
      if (!BROADCAST_STATUSES.has(status)) return res.status(400).json({ error: 'Invalid broadcast status.' });

      const result = await pool.query(
        `UPDATE owner_whatsapp_broadcasts SET
           name = $1, template_id = $2, audience = $3, audience_size = $4,
           scheduled_at = $5, status = $6, sent_count = $7, failed_count = $8,
           updated_at = NOW()
         WHERE broadcast_id = $9
         RETURNING *`,
        [
          name,
          has(body, 'template_id') ? cleanNumber(body.template_id) : current.template_id,
          has(body, 'audience') ? cleanText(body.audience, 150) : current.audience,
          has(body, 'audience_size')
            ? Math.max(0, cleanNumber(body.audience_size) || 0)
            : current.audience_size,
          has(body, 'scheduled_at') ? cleanText(body.scheduled_at, 40) : current.scheduled_at,
          status,
          has(body, 'sent_count')
            ? Math.max(0, cleanNumber(body.sent_count) || 0)
            : current.sent_count,
          has(body, 'failed_count')
            ? Math.max(0, cleanNumber(body.failed_count) || 0)
            : current.failed_count,
          req.params.id
        ]
      );
      return res.json({ record: result.rows[0] });
    } catch (error) {
      console.error('WhatsApp broadcast update failed:', error.message);
      return res.status(500).json({ error: 'Unable to update broadcast.' });
    }
  });

  app.delete('/api/owner/whatsapp/broadcasts/:id', ...owner, async (req, res) => {
    if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid broadcast ID.' });

    try {
      const result = await pool.query(
        `DELETE FROM owner_whatsapp_broadcasts WHERE broadcast_id = $1 RETURNING broadcast_id`,
        [req.params.id]
      );
      if (!result.rowCount) return res.status(404).json({ error: 'Broadcast not found.' });
      return res.json({ deleted: true, broadcast_id: Number(req.params.id) });
    } catch (error) {
      console.error('WhatsApp broadcast delete failed:', error.message);
      return res.status(500).json({ error: 'Unable to delete broadcast.' });
    }
  });

  // Instagram influencer assignments
  app.get('/api/owner/instagram/assignments', ...owner, async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT a.*, i.full_name AS influencer_name, i.profile_url,
                i.audience_size, i.niche, c.campaign_name
         FROM owner_instagram_assignments a
         JOIN influencers i ON i.influencer_id = a.influencer_id
         LEFT JOIN campaigns c ON c.campaign_id = a.campaign_id
         ORDER BY
           CASE a.status
             WHEN 'assigned' THEN 0
             WHEN 'in_progress' THEN 1
             WHEN 'submitted' THEN 2
             ELSE 3
           END,
           a.due_date NULLS LAST, a.created_at DESC`
      );
      return res.json({ records: result.rows });
    } catch (error) {
      console.error('Instagram assignments failed:', error.message);
      return res.status(500).json({ error: 'Unable to load assignments.' });
    }
  });

  app.post('/api/owner/instagram/assignments', ...owner, async (req, res) => {
    const body = req.body ?? {};
    const allowed = [
      'influencer_id', 'campaign_id', 'deliverable', 'due_date',
      'fee_amount', 'status', 'notes'
    ];
    const invalid = unsupportedFields(body, allowed);
    if (invalid) return res.status(400).json({ error: invalid });

    const influencerId = cleanNumber(body.influencer_id);
    const deliverable = cleanText(body.deliverable, 180);
    const status = cleanText(body.status, 30) || 'assigned';

    if (!influencerId) return res.status(400).json({ error: 'Select an influencer.' });
    if (!deliverable) return res.status(400).json({ error: 'Deliverable is required.' });
    if (!ASSIGNMENT_STATUSES.has(status)) return res.status(400).json({ error: 'Invalid assignment status.' });

    try {
      const result = await pool.query(
        `INSERT INTO owner_instagram_assignments
           (influencer_id, campaign_id, deliverable, due_date,
            fee_amount, status, notes, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         RETURNING *`,
        [
          influencerId,
          cleanNumber(body.campaign_id),
          deliverable,
          cleanText(body.due_date, 10),
          cleanNumber(body.fee_amount),
          status,
          cleanText(body.notes, 2000),
          req.user.user_id
        ]
      );
      return res.status(201).json({ record: result.rows[0] });
    } catch (error) {
      if (error.code === '23503') {
        return res.status(400).json({ error: 'Influencer or campaign not found.' });
      }
      console.error('Instagram assignment create failed:', error.message);
      return res.status(500).json({ error: 'Unable to create assignment.' });
    }
  });

  app.patch('/api/owner/instagram/assignments/:id', ...owner, async (req, res) => {
    if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid assignment ID.' });

    const body = req.body ?? {};
    const allowed = [
      'influencer_id', 'campaign_id', 'deliverable', 'due_date',
      'fee_amount', 'status', 'notes'
    ];
    const invalid = unsupportedFields(body, allowed);
    if (invalid) return res.status(400).json({ error: invalid });

    try {
      const existing = await pool.query(
        `SELECT * FROM owner_instagram_assignments WHERE assignment_id = $1`,
        [req.params.id]
      );
      if (!existing.rowCount) return res.status(404).json({ error: 'Assignment not found.' });

      const current = existing.rows[0];
      const deliverable = has(body, 'deliverable')
        ? cleanText(body.deliverable, 180) : current.deliverable;
      const status = has(body, 'status') ? cleanText(body.status, 30) : current.status;

      if (!deliverable) return res.status(400).json({ error: 'Deliverable is required.' });
      if (!ASSIGNMENT_STATUSES.has(status)) return res.status(400).json({ error: 'Invalid assignment status.' });

      const result = await pool.query(
        `UPDATE owner_instagram_assignments SET
           influencer_id = $1, campaign_id = $2, deliverable = $3,
           due_date = $4, fee_amount = $5, status = $6, notes = $7,
           updated_at = NOW()
         WHERE assignment_id = $8
         RETURNING *`,
        [
          has(body, 'influencer_id')
            ? cleanNumber(body.influencer_id) : current.influencer_id,
          has(body, 'campaign_id') ? cleanNumber(body.campaign_id) : current.campaign_id,
          deliverable,
          has(body, 'due_date') ? cleanText(body.due_date, 10) : current.due_date,
          has(body, 'fee_amount') ? cleanNumber(body.fee_amount) : current.fee_amount,
          status,
          has(body, 'notes') ? cleanText(body.notes, 2000) : current.notes,
          req.params.id
        ]
      );
      return res.json({ record: result.rows[0] });
    } catch (error) {
      console.error('Instagram assignment update failed:', error.message);
      return res.status(500).json({ error: 'Unable to update assignment.' });
    }
  });

  app.delete('/api/owner/instagram/assignments/:id', ...owner, async (req, res) => {
    if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid assignment ID.' });

    try {
      const result = await pool.query(
        `DELETE FROM owner_instagram_assignments WHERE assignment_id = $1 RETURNING assignment_id`,
        [req.params.id]
      );
      if (!result.rowCount) return res.status(404).json({ error: 'Assignment not found.' });
      return res.json({ deleted: true, assignment_id: Number(req.params.id) });
    } catch (error) {
      console.error('Instagram assignment delete failed:', error.message);
      return res.status(500).json({ error: 'Unable to delete assignment.' });
    }
  });

  // Facebook lead ads
  app.get('/api/owner/facebook/leads', ...owner, async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT * FROM owner_facebook_leads
         ORDER BY
           CASE status WHEN 'new' THEN 0 WHEN 'contacted' THEN 1
             WHEN 'qualified' THEN 2 ELSE 3 END,
           received_at DESC`
      );
      return res.json({ records: result.rows });
    } catch (error) {
      console.error('Facebook leads failed:', error.message);
      return res.status(500).json({ error: 'Unable to load leads.' });
    }
  });

  app.post('/api/owner/facebook/leads', ...owner, async (req, res) => {
    const body = req.body ?? {};
    const allowed = [
      'campaign_name', 'form_name', 'full_name', 'email', 'phone',
      'city', 'status', 'notes', 'received_at'
    ];
    const invalid = unsupportedFields(body, allowed);
    if (invalid) return res.status(400).json({ error: invalid });

    const fullName = cleanText(body.full_name, 150);
    const status = cleanText(body.status, 30) || 'new';

    if (!fullName) return res.status(400).json({ error: 'Lead name is required.' });
    if (!LEAD_STATUSES.has(status)) return res.status(400).json({ error: 'Invalid lead status.' });

    try {
      const result = await pool.query(
        `INSERT INTO owner_facebook_leads
           (campaign_name, form_name, full_name, email, phone, city,
            status, notes, received_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,COALESCE($9,NOW()))
         RETURNING *`,
        [
          cleanText(body.campaign_name, 180),
          cleanText(body.form_name, 150),
          fullName,
          cleanText(body.email, 254),
          cleanText(body.phone, 40),
          cleanText(body.city, 120),
          status,
          cleanText(body.notes, 2000),
          cleanText(body.received_at, 40)
        ]
      );
      return res.status(201).json({ record: result.rows[0] });
    } catch (error) {
      console.error('Facebook lead create failed:', error.message);
      return res.status(500).json({ error: 'Unable to create lead.' });
    }
  });

  app.patch('/api/owner/facebook/leads/:id', ...owner, async (req, res) => {
    if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid lead ID.' });

    const body = req.body ?? {};
    const allowed = [
      'campaign_name', 'form_name', 'full_name', 'email', 'phone',
      'city', 'status', 'notes'
    ];
    const invalid = unsupportedFields(body, allowed);
    if (invalid) return res.status(400).json({ error: invalid });

    try {
      const existing = await pool.query(
        `SELECT * FROM owner_facebook_leads WHERE lead_id = $1`,
        [req.params.id]
      );
      if (!existing.rowCount) return res.status(404).json({ error: 'Lead not found.' });

      const current = existing.rows[0];
      const fullName = has(body, 'full_name')
        ? cleanText(body.full_name, 150) : current.full_name;
      const status = has(body, 'status') ? cleanText(body.status, 30) : current.status;

      if (!fullName) return res.status(400).json({ error: 'Lead name is required.' });
      if (!LEAD_STATUSES.has(status)) return res.status(400).json({ error: 'Invalid lead status.' });

      const result = await pool.query(
        `UPDATE owner_facebook_leads SET
           campaign_name = $1, form_name = $2, full_name = $3, email = $4,
           phone = $5, city = $6, status = $7, notes = $8
         WHERE lead_id = $9
         RETURNING *`,
        [
          has(body, 'campaign_name') ? cleanText(body.campaign_name, 180) : current.campaign_name,
          has(body, 'form_name') ? cleanText(body.form_name, 150) : current.form_name,
          fullName,
          has(body, 'email') ? cleanText(body.email, 254) : current.email,
          has(body, 'phone') ? cleanText(body.phone, 40) : current.phone,
          has(body, 'city') ? cleanText(body.city, 120) : current.city,
          status,
          has(body, 'notes') ? cleanText(body.notes, 2000) : current.notes,
          req.params.id
        ]
      );
      return res.json({ record: result.rows[0] });
    } catch (error) {
      console.error('Facebook lead update failed:', error.message);
      return res.status(500).json({ error: 'Unable to update lead.' });
    }
  });

  app.delete('/api/owner/facebook/leads/:id', ...owner, async (req, res) => {
    if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid lead ID.' });

    try {
      const result = await pool.query(
        `DELETE FROM owner_facebook_leads WHERE lead_id = $1 RETURNING lead_id`,
        [req.params.id]
      );
      if (!result.rowCount) return res.status(404).json({ error: 'Lead not found.' });
      return res.json({ deleted: true, lead_id: Number(req.params.id) });
    } catch (error) {
      console.error('Facebook lead delete failed:', error.message);
      return res.status(500).json({ error: 'Unable to delete lead.' });
    }
  });

  // Google Sheets connections
  app.get('/api/owner/sheets', ...owner, async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT s.*, u.full_name AS created_by_name
         FROM owner_sheet_connections s
         LEFT JOIN app_users u ON u.user_id = s.created_by
         ORDER BY s.created_at DESC`
      );
      return res.json({ records: result.rows });
    } catch (error) {
      console.error('Owner sheets failed:', error.message);
      return res.status(500).json({ error: 'Unable to load sheet connections.' });
    }
  });

  app.post('/api/owner/sheets', ...owner, async (req, res) => {
    const body = req.body ?? {};
    const allowed = [
      'name', 'spreadsheet_id', 'sheet_name', 'target_entity',
      'mapping', 'sync_frequency', 'status'
    ];
    const invalid = unsupportedFields(body, allowed);
    if (invalid) return res.status(400).json({ error: invalid });

    const name = cleanText(body.name, 150);
    const spreadsheetId = cleanText(body.spreadsheet_id, 180);
    const targetEntity = cleanText(body.target_entity, 40) || 'candidates';
    const frequency = cleanText(body.sync_frequency, 30) || 'manual';
    const status = cleanText(body.status, 30) || 'paused';

    if (!name) return res.status(400).json({ error: 'Connection name is required.' });
    if (!spreadsheetId) return res.status(400).json({ error: 'Spreadsheet ID is required.' });
    if (!TARGET_ENTITIES.has(targetEntity)) return res.status(400).json({ error: 'Invalid target entity.' });
    if (!SYNC_FREQUENCIES.has(frequency)) return res.status(400).json({ error: 'Invalid sync frequency.' });
    if (!SHEET_STATUSES.has(status)) return res.status(400).json({ error: 'Invalid sheet status.' });

    const mapping = body.mapping && typeof body.mapping === 'object' && !Array.isArray(body.mapping)
      ? body.mapping
      : {};

    try {
      const result = await pool.query(
        `INSERT INTO owner_sheet_connections
           (name, spreadsheet_id, sheet_name, target_entity, mapping,
            sync_frequency, status, created_by)
         VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7,$8)
         RETURNING *`,
        [
          name,
          spreadsheetId,
          cleanText(body.sheet_name, 150) || 'Sheet1',
          targetEntity,
          JSON.stringify(mapping),
          frequency,
          status,
          req.user.user_id
        ]
      );
      return res.status(201).json({ record: result.rows[0] });
    } catch (error) {
      console.error('Sheet connection create failed:', error.message);
      return res.status(500).json({ error: 'Unable to create sheet connection.' });
    }
  });

  app.patch('/api/owner/sheets/:id', ...owner, async (req, res) => {
    if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid connection ID.' });

    const body = req.body ?? {};
    const allowed = [
      'name', 'spreadsheet_id', 'sheet_name', 'target_entity',
      'mapping', 'sync_frequency', 'status'
    ];
    const invalid = unsupportedFields(body, allowed);
    if (invalid) return res.status(400).json({ error: invalid });

    try {
      const existing = await pool.query(
        `SELECT * FROM owner_sheet_connections WHERE sheet_connection_id = $1`,
        [req.params.id]
      );
      if (!existing.rowCount) return res.status(404).json({ error: 'Sheet connection not found.' });

      const current = existing.rows[0];
      const name = has(body, 'name') ? cleanText(body.name, 150) : current.name;
      const spreadsheetId = has(body, 'spreadsheet_id')
        ? cleanText(body.spreadsheet_id, 180) : current.spreadsheet_id;
      const targetEntity = has(body, 'target_entity')
        ? cleanText(body.target_entity, 40) : current.target_entity;
      const frequency = has(body, 'sync_frequency')
        ? cleanText(body.sync_frequency, 30) : current.sync_frequency;
      const status = has(body, 'status') ? cleanText(body.status, 30) : current.status;

      if (!name) return res.status(400).json({ error: 'Connection name is required.' });
      if (!spreadsheetId) return res.status(400).json({ error: 'Spreadsheet ID is required.' });
      if (!TARGET_ENTITIES.has(targetEntity)) return res.status(400).json({ error: 'Invalid target entity.' });
      if (!SYNC_FREQUENCIES.has(frequency)) return res.status(400).json({ error: 'Invalid sync frequency.' });
      if (!SHEET_STATUSES.has(status)) return res.status(400).json({ error: 'Invalid sheet status.' });

      const mapping = has(body, 'mapping')
        ? (body.mapping && typeof body.mapping === 'object' && !Array.isArray(body.mapping) ? body.mapping : {})
        : current.mapping;

      const result = await pool.query(
        `UPDATE owner_sheet_connections SET
           name = $1, spreadsheet_id = $2, sheet_name = $3, target_entity = $4,
           mapping = $5::jsonb, sync_frequency = $6, status = $7,
           updated_at = NOW()
         WHERE sheet_connection_id = $8
         RETURNING *`,
        [
          name,
          spreadsheetId,
          has(body, 'sheet_name') ? (cleanText(body.sheet_name, 150) || 'Sheet1') : current.sheet_name,
          targetEntity,
          JSON.stringify(mapping || {}),
          frequency,
          status,
          req.params.id
        ]
      );
      return res.json({ record: result.rows[0] });
    } catch (error) {
      console.error('Sheet connection update failed:', error.message);
      return res.status(500).json({ error: 'Unable to update sheet connection.' });
    }
  });

  app.delete('/api/owner/sheets/:id', ...owner, async (req, res) => {
    if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid connection ID.' });

    try {
      const result = await pool.query(
        `DELETE FROM owner_sheet_connections
         WHERE sheet_connection_id = $1 RETURNING sheet_connection_id`,
        [req.params.id]
      );
      if (!result.rowCount) return res.status(404).json({ error: 'Sheet connection not found.' });
      return res.json({ deleted: true, sheet_connection_id: Number(req.params.id) });
    } catch (error) {
      console.error('Sheet connection delete failed:', error.message);
      return res.status(500).json({ error: 'Unable to delete sheet connection.' });
    }
  });

  app.post('/api/owner/sheets/:id/sync', ...owner, async (req, res) => {
    if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid connection ID.' });

    const rowsSynced = Math.max(0, cleanNumber(req.body?.rows_synced) || 0);
    const message = cleanText(req.body?.message, 500)
      || 'Manual sync recorded. Add Google service account credentials for live row sync.';

    try {
      const existing = await pool.query(
        `SELECT * FROM owner_sheet_connections WHERE sheet_connection_id = $1`,
        [req.params.id]
      );
      if (!existing.rowCount) return res.status(404).json({ error: 'Sheet connection not found.' });

      const log = await pool.query(
        `INSERT INTO owner_sheet_sync_logs
           (sheet_connection_id, status, rows_synced, message, finished_at)
         VALUES ($1, 'completed', $2, $3, NOW())
         RETURNING *`,
        [req.params.id, rowsSynced, message]
      );

      const connection = await pool.query(
        `UPDATE owner_sheet_connections
         SET last_synced_at = NOW(), last_sync_rows = $1, status = 'active',
             updated_at = NOW()
         WHERE sheet_connection_id = $2
         RETURNING *`,
        [rowsSynced, req.params.id]
      );

      return res.json({ log: log.rows[0], connection: connection.rows[0] });
    } catch (error) {
      console.error('Sheet sync failed:', error.message);
      return res.status(500).json({ error: 'Unable to record sheet sync.' });
    }
  });

  app.get('/api/owner/sheets/:id/logs', ...owner, async (req, res) => {
    if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid connection ID.' });

    try {
      const result = await pool.query(
        `SELECT * FROM owner_sheet_sync_logs
         WHERE sheet_connection_id = $1
         ORDER BY started_at DESC LIMIT 50`,
        [req.params.id]
      );
      return res.json({ records: result.rows });
    } catch (error) {
      console.error('Sheet logs failed:', error.message);
      return res.status(500).json({ error: 'Unable to load sync history.' });
    }
  });

  app.get('/api/owner/sheet-sync-logs', ...owner, async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT l.*, s.name AS connection_name
         FROM owner_sheet_sync_logs l
         JOIN owner_sheet_connections s
           ON s.sheet_connection_id = l.sheet_connection_id
         ORDER BY l.started_at DESC LIMIT 50`
      );
      return res.json({ records: result.rows });
    } catch (error) {
      console.error('Sheet sync history failed:', error.message);
      return res.status(500).json({ error: 'Unable to load sync history.' });
    }
  });
}
