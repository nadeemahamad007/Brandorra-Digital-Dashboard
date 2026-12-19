import { encryptCredential, decryptCredential } from './credential-crypto.js';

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

// Tools & Subscriptions (owner-only, Type A company tool spend)
const TOOL_CATEGORIES = new Set([
  'Design', 'AI', 'Hosting', 'Domain', 'Marketing', 'HR', 'Communication', 'Other'
]);
const TOOL_STATUSES = new Set(['active', 'trial', 'paused', 'expired', 'cancelled']);
const TOOL_BILLING_CYCLES = new Set([
  'monthly', 'quarterly', 'half_yearly', 'yearly', 'one_time'
]);
const TOOL_USAGE_STATUSES = new Set(['active', 'rarely', 'unused']);
const TOOL_REMINDER_CHANNELS = new Set(['in_app', 'email', 'whatsapp']);
const TOOL_DATE_FIELDS = [
  'start_date', 'next_renewal_date', 'password_last_changed', 'last_used_date'
];
const TOOL_BOOL_FIELDS = [
  'auto_renew', 'auto_renew_confirmed', 'two_factor_enabled'
];
const TOOL_TEXT_LIMITS = {
  name: 180,
  vendor: 180,
  plan_name: 180,
  login_id: 255,
  login_url: 2000,
  account_email: 254,
  recovery_phone: 40,
  recovery_code_location: 255,
  renewal_owner: 150,
  cancellation_notes: 4000,
  cancellation_steps: 4000,
  team: 150,
  purpose: 500,
  cancel_decision_note: 2000,
  cheaper_alternative: 300,
  notes: 4000
};
const TOOL_FIELDS = [
  'name', 'category', 'vendor', 'plan_name', 'status', 'start_date',
  'next_renewal_date', 'billing_cycle', 'amount', 'currency', 'auto_renew',
  'auto_renew_confirmed', 'login_id', 'password', 'login_url', 'account_email',
  'recovery_phone', 'two_factor_enabled', 'recovery_code_location',
  'password_last_changed', 'reminder_days', 'reminder_channels', 'renewal_owner',
  'cancellation_notes', 'cancellation_steps', 'team', 'seats', 'last_used_date',
  'usage_status', 'purpose', 'cancel_decision_note', 'cheaper_alternative', 'notes'
];

const isValidIsoDate = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

const addBillingCycle = (dateStr, cycle, today = new Date()) => {
  if (cycle === 'one_time') return dateStr || null;
  const base = dateStr && isValidIsoDate(dateStr)
    ? new Date(`${dateStr}T00:00:00.000Z`)
    : new Date(`${today.toISOString().slice(0, 10)}T00:00:00.000Z`);
  const next = new Date(base.getTime());
  if (cycle === 'quarterly') next.setUTCMonth(next.getUTCMonth() + 3);
  else if (cycle === 'half_yearly') next.setUTCMonth(next.getUTCMonth() + 6);
  else if (cycle === 'yearly') next.setUTCFullYear(next.getUTCFullYear() + 1);
  else next.setUTCMonth(next.getUTCMonth() + 1);
  return next.toISOString().slice(0, 10);
};

const toolMonthlyEquivalent = (amount, cycle) => {
  const value = Number(amount) || 0;
  if (cycle === 'quarterly') return value / 3;
  if (cycle === 'half_yearly') return value / 6;
  if (cycle === 'yearly') return value / 12;
  if (cycle === 'one_time') return 0;
  return value;
};

const validateToolBody = (body, partial = false) => {
  const unsupported = unsupportedFields(body, TOOL_FIELDS);
  if (unsupported) return { error: unsupported };

  const supplied = Object.keys(body);
  if (partial && supplied.length === 0) {
    return { error: 'Provide at least one field to update.' };
  }

  const value = {};

  for (const field of supplied) {
    const raw = body[field];

    if (field === 'name') {
      const text = cleanText(raw, TOOL_TEXT_LIMITS.name);
      if (!text) return { error: 'Tool name is required.' };
      value.name = text;
    } else if (field === 'category') {
      const category = cleanText(raw, 40);
      if (!TOOL_CATEGORIES.has(category)) return { error: 'Invalid category.' };
      value.category = category;
    } else if (field === 'status') {
      if (!TOOL_STATUSES.has(raw)) return { error: 'Invalid status.' };
      value.status = raw;
    } else if (field === 'billing_cycle') {
      if (!TOOL_BILLING_CYCLES.has(raw)) return { error: 'Invalid billing cycle.' };
      value.billing_cycle = raw;
    } else if (field === 'usage_status') {
      if (!TOOL_USAGE_STATUSES.has(raw)) return { error: 'Invalid usage status.' };
      value.usage_status = raw;
    } else if (field === 'currency') {
      if (typeof raw !== 'string' || !/^[A-Za-z]{3}$/.test(raw)) {
        return { error: 'Currency must be a three-letter code.' };
      }
      value.currency = raw.toUpperCase();
    } else if (field === 'amount') {
      const amount = cleanNumber(raw);
      if (amount === null || amount < 0) {
        return { error: 'Amount must be a non-negative number.' };
      }
      value.amount = amount;
    } else if (field === 'seats') {
      if (raw === null || raw === undefined || raw === '') {
        value.seats = null;
      } else {
        const seats = cleanNumber(raw);
        if (!Number.isInteger(seats) || seats < 0) {
          return { error: 'Seats must be a non-negative whole number.' };
        }
        value.seats = seats;
      }
    } else if (field === 'reminder_days') {
      const days = Number(raw);
      if (![3, 5, 7].includes(days)) {
        return { error: 'Reminder lead time must be 3, 5 or 7 days.' };
      }
      value.reminder_days = days;
    } else if (field === 'reminder_channels') {
      if (!Array.isArray(raw)) {
        return { error: 'reminder_channels must be an array.' };
      }
      const channels = [...new Set(raw.map((item) => String(item)))];
      if (!channels.length || channels.some((item) => !TOOL_REMINDER_CHANNELS.has(item))) {
        return { error: 'Invalid reminder channel.' };
      }
      value.reminder_channels = channels;
    } else if (field === 'password') {
      if (raw === null) {
        if (partial) value.password_encrypted = null;
      } else if (raw !== undefined && raw !== '') {
        if (typeof raw !== 'string' || raw.length > 1000) {
          return { error: 'Password must be text up to 1000 characters.' };
        }
        if (raw.trim()) value.password_encrypted = encryptCredential(raw);
      }
    } else if (TOOL_DATE_FIELDS.includes(field)) {
      if (raw === null || raw === undefined || raw === '') {
        value[field] = null;
      } else if (!isValidIsoDate(String(raw))) {
        return { error: `${field} must be a valid YYYY-MM-DD date.` };
      } else {
        value[field] = String(raw);
      }
    } else if (TOOL_BOOL_FIELDS.includes(field)) {
      if (typeof raw !== 'boolean') {
        return { error: `${field} must be true or false.` };
      }
      value[field] = raw;
    } else if (TOOL_TEXT_LIMITS[field]) {
      if (raw === null || raw === undefined) {
        value[field] = null;
      } else if (typeof raw !== 'string') {
        return { error: `${field} must be text.` };
      } else {
        value[field] = cleanText(raw, TOOL_TEXT_LIMITS[field]);
      }
    }
  }

  if (!partial && !value.name) {
    return { error: 'Tool name is required.' };
  }

  return { value };
};

const TOOL_PUBLIC_SELECT = `
  SELECT t.tool_id, t.name, t.category, t.vendor, t.plan_name, t.status,
         t.start_date::text AS start_date,
         t.next_renewal_date::text AS next_renewal_date,
         t.billing_cycle, t.amount, t.currency, t.auto_renew, t.auto_renew_confirmed,
         t.login_id, t.login_url, t.account_email, t.recovery_phone,
         t.two_factor_enabled, t.recovery_code_location,
         t.password_last_changed::text AS password_last_changed,
         (t.password_encrypted IS NOT NULL) AS has_password,
         t.reminder_days, t.reminder_channels, t.renewal_owner,
         t.cancellation_notes, t.cancellation_steps,
         t.team, t.seats, t.last_used_date::text AS last_used_date,
         t.usage_status, t.purpose, t.cancel_decision_note, t.cheaper_alternative,
         t.notes, t.archived_at, t.created_at, t.updated_at,
         COALESCE((
           SELECT json_agg(json_build_object(
             'access_id', a.access_id,
             'employee_id', a.employee_id,
             'person_name', a.person_name,
             'person_email', a.person_email,
             'role_or_team', a.role_or_team
           ) ORDER BY a.created_at)
           FROM owner_tool_subscription_access a
           WHERE a.tool_id = t.tool_id
         ), '[]'::json) AS access_users
  FROM owner_tool_subscriptions t`;

const summarizeTools = (records) => {
  const todayStr = new Date().toISOString().slice(0, 10);
  const today = new Date(`${todayStr}T00:00:00.000Z`);
  const active = records.filter((row) => !row.archived_at);
  const billable = active.filter((row) => ['active', 'trial'].includes(row.status));

  const daysUntil = (dateStr) => {
    if (!dateStr) return null;
    const date = new Date(`${String(dateStr).slice(0, 10)}T00:00:00.000Z`);
    return Math.ceil((date.getTime() - today.getTime()) / 86400000);
  };

  let monthlySpend = 0;
  let unusedSpend = 0;
  const categoryMap = new Map();

  for (const row of billable) {
    const monthly = toolMonthlyEquivalent(row.amount, row.billing_cycle);
    monthlySpend += monthly;
    if (['rarely', 'unused'].includes(row.usage_status)) unusedSpend += monthly;

    const current = categoryMap.get(row.category) || {
      category: row.category, count: 0, monthly: 0, yearly: 0
    };
    current.count += 1;
    current.monthly += monthly;
    current.yearly += monthly * 12;
    categoryMap.set(row.category, current);
  }

  const dueIn = (limit) => active.filter((row) => {
    if (!['active', 'trial', 'paused'].includes(row.status)) return false;
    const days = daysUntil(row.next_renewal_date);
    return days !== null && days >= 0 && days <= limit;
  }).length;

  const overdueOrExpired = active.filter((row) => {
    if (row.status === 'expired') return true;
    if (!['active', 'trial'].includes(row.status)) return false;
    const days = daysUntil(row.next_renewal_date);
    return days !== null && days < 0;
  });

  const trialEndingSoon = active.filter((row) => {
    if (row.status !== 'trial') return false;
    const days = daysUntil(row.next_renewal_date);
    const lead = Number(row.reminder_days) || 7;
    return days !== null && days >= 0 && days <= Math.max(lead, 7);
  });

  return {
    totalCount: active.length,
    activeCount: active.filter((row) => row.status === 'active').length,
    trialCount: active.filter((row) => row.status === 'trial').length,
    pausedCount: active.filter((row) => row.status === 'paused').length,
    archivedCount: records.length - active.length,
    monthlySpend,
    yearlySpend: monthlySpend * 12,
    unusedSpend,
    unusedCount: billable.filter((row) => ['rarely', 'unused'].includes(row.usage_status)).length,
    seatsTotal: active.reduce((sum, row) => sum + (Number(row.seats) || 0), 0),
    dueIn30: dueIn(30),
    dueIn60: dueIn(60),
    dueIn90: dueIn(90),
    expiredCount: overdueOrExpired.length,
    overdueOrExpiredIds: overdueOrExpired.map((row) => row.tool_id),
    trialEndingSoonCount: trialEndingSoon.length,
    trialEndingSoonIds: trialEndingSoon.map((row) => row.tool_id),
    renewalUnconfirmedCount: active.filter(
      (row) => ['active', 'trial'].includes(row.status) && !row.auto_renew_confirmed
    ).length,
    categoryBreakdown: [...categoryMap.values()].sort((a, b) => b.monthly - a.monthly)
  };
};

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

  // ---------------------------------------------------------------------------
  // Tools & Subscriptions tracker (owner-only, company-paid tools)
  // ---------------------------------------------------------------------------

  const toolDefaults = {
    category: 'Other',
    vendor: null,
    plan_name: null,
    status: 'active',
    start_date: null,
    next_renewal_date: null,
    billing_cycle: 'monthly',
    amount: 0,
    currency: 'INR',
    auto_renew: true,
    auto_renew_confirmed: false,
    login_id: null,
    password_encrypted: null,
    login_url: null,
    account_email: null,
    recovery_phone: null,
    two_factor_enabled: false,
    recovery_code_location: null,
    password_last_changed: null,
    reminder_days: 7,
    reminder_channels: ['in_app'],
    renewal_owner: null,
    cancellation_notes: null,
    cancellation_steps: null,
    team: null,
    seats: null,
    last_used_date: null,
    usage_status: 'active',
    purpose: null,
    cancel_decision_note: null,
    cheaper_alternative: null,
    notes: null
  };

  const toolColumns = [
    'name', 'category', 'vendor', 'plan_name', 'status', 'start_date',
    'next_renewal_date', 'billing_cycle', 'amount', 'currency', 'auto_renew',
    'auto_renew_confirmed', 'login_id', 'password_encrypted', 'login_url',
    'account_email', 'recovery_phone', 'two_factor_enabled',
    'recovery_code_location', 'password_last_changed', 'reminder_days',
    'reminder_channels', 'renewal_owner', 'cancellation_notes',
    'cancellation_steps', 'team', 'seats', 'last_used_date', 'usage_status',
    'purpose', 'cancel_decision_note', 'cheaper_alternative', 'notes'
  ];

  const getTool = async (id) => {
    const result = await pool.query(
      `${TOOL_PUBLIC_SELECT} WHERE t.tool_id = $1`,
      [id]
    );
    return result.rows[0] || null;
  };

  const insertTool = async (value, userId) => {
    const params = toolColumns.map((column) =>
      has(value, column) ? value[column] : toolDefaults[column]
    );
    const columns = [...toolColumns, 'created_by'];
    params.push(userId);
    const placeholders = columns.map((_, index) => `$${index + 1}`);
    const inserted = await pool.query(
      `INSERT INTO owner_tool_subscriptions (${columns.join(', ')})
       VALUES (${placeholders.join(', ')})
       RETURNING tool_id`,
      params
    );
    return getTool(inserted.rows[0].tool_id);
  };

  const updateToolColumns = async (id, value) => {
    const fields = Object.keys(value);
    const params = fields.map((field) => value[field]);
    const assignments = fields.map((field, index) => `${field} = $${index + 1}`);
    assignments.push('updated_at = NOW()');
    params.push(id);
    await pool.query(
      `UPDATE owner_tool_subscriptions
       SET ${assignments.join(', ')}
       WHERE tool_id = $${params.length}`,
      params
    );
    return getTool(id);
  };

  const addToolHistory = async (toolId, eventType, oldRow, newRow, note, userId) => {
    await pool.query(
      `INSERT INTO owner_tool_renewal_history
         (tool_id, event_type, old_amount, new_amount, old_renewal_date,
          new_renewal_date, old_status, new_status, note, performed_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [
        toolId,
        eventType,
        oldRow?.amount !== undefined && oldRow?.amount !== null ? Number(oldRow.amount) : null,
        newRow?.amount !== undefined && newRow?.amount !== null ? Number(newRow.amount) : null,
        oldRow?.next_renewal_date ? String(oldRow.next_renewal_date).slice(0, 10) : null,
        newRow?.next_renewal_date ? String(newRow.next_renewal_date).slice(0, 10) : null,
        oldRow?.status || null,
        newRow?.status || null,
        note || null,
        userId
      ]
    );
  };

  const toolHistoryEntry = (oldRow, newRow) => {
    const amountChanged = Number(oldRow?.amount || 0) !== Number(newRow?.amount || 0);
    const dateChanged =
      (oldRow?.next_renewal_date || null) !== (newRow?.next_renewal_date || null);
    const statusChanged = (oldRow?.status || null) !== (newRow?.status || null);
    if (!amountChanged && !dateChanged && !statusChanged) return null;
    if (statusChanged && newRow?.status === 'cancelled') return 'cancelled';
    if (statusChanged && newRow?.status === 'expired') return 'expired';
    if (statusChanged) return 'status_changed';
    return 'updated';
  };

  app.get('/api/owner/tool-subscriptions/employees', ...owner, async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT employee_id, full_name, work_email, job_title,
                employment_status
         FROM employees
         ORDER BY full_name ASC
         LIMIT 500`
      );
      return res.json({ employees: result.rows });
    } catch (error) {
      console.error('Tool employees lookup failed:', error.message);
      return res.status(500).json({ error: 'Unable to load employees.' });
    }
  });

  app.get('/api/owner/tool-subscriptions', ...owner, async (req, res) => {
    try {
      const includeArchived = ['1', 'true'].includes(String(req.query.includeArchived || ''));
      const result = await pool.query(
        `${TOOL_PUBLIC_SELECT}
         ${includeArchived ? '' : 'WHERE t.archived_at IS NULL'}
         ORDER BY
           CASE t.status
             WHEN 'active' THEN 0
             WHEN 'trial' THEN 1
             WHEN 'paused' THEN 2
             WHEN 'expired' THEN 3
             ELSE 4
           END,
           t.next_renewal_date NULLS LAST,
           t.name ASC`
      );
      const records = result.rows;
      return res.json({ records, summary: summarizeTools(records) });
    } catch (error) {
      console.error('Tool subscriptions load failed:', error.message);
      return res.status(500).json({ error: 'Unable to load tool subscriptions.' });
    }
  });

  app.post('/api/owner/tool-subscriptions', ...owner, async (req, res) => {
    const validation = validateToolBody(req.body ?? {}, false);
    if (validation.error) return res.status(400).json({ error: validation.error });

    try {
      const record = await insertTool(validation.value, req.user.user_id);
      await addToolHistory(
        record.tool_id,
        'created',
        null,
        record,
        cleanText(validation.value.notes, 4000) || null,
        req.user.user_id
      );
      return res.status(201).json({ record });
    } catch (error) {
      console.error('Tool subscription create failed:', error.message);
      return res.status(500).json({ error: 'Unable to create tool subscription.' });
    }
  });

  app.patch('/api/owner/tool-subscriptions/:id', ...owner, async (req, res) => {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid tool ID.' });
    }

    const validation = validateToolBody(req.body ?? {}, true);
    if (validation.error) return res.status(400).json({ error: validation.error });
    if (!Object.keys(validation.value).length) {
      return res.status(400).json({ error: 'Nothing to update.' });
    }

    try {
      const existing = await getTool(req.params.id);
      if (!existing) return res.status(404).json({ error: 'Tool subscription not found.' });
      if (existing.archived_at) {
        return res.status(400).json({ error: 'Restore the archived tool before editing it.' });
      }

      const updated = await updateToolColumns(req.params.id, validation.value);
      const eventType = toolHistoryEntry(existing, updated);
      if (eventType) {
        await addToolHistory(
          req.params.id,
          eventType,
          existing,
          updated,
          cleanText(req.body?.notes, 4000) || null,
          req.user.user_id
        );
      }
      return res.json({ record: updated });
    } catch (error) {
      console.error('Tool subscription update failed:', error.message);
      return res.status(500).json({ error: 'Unable to update tool subscription.' });
    }
  });

  // Archive instead of delete.
  app.delete('/api/owner/tool-subscriptions/:id', ...owner, async (req, res) => {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid tool ID.' });
    }

    try {
      const existing = await getTool(req.params.id);
      if (!existing) return res.status(404).json({ error: 'Tool subscription not found.' });
      if (existing.archived_at) {
        return res.json({ archived: true, record: existing });
      }

      const updated = await updateToolColumns(req.params.id, {
        archived_at: new Date().toISOString(),
        archived_by: req.user.user_id
      });
      await addToolHistory(
        req.params.id,
        'archived',
        existing,
        existing,
        null,
        req.user.user_id
      );
      return res.json({ archived: true, record: updated });
    } catch (error) {
      console.error('Tool subscription archive failed:', error.message);
      return res.status(500).json({ error: 'Unable to archive tool subscription.' });
    }
  });

  app.post('/api/owner/tool-subscriptions/:id/restore', ...owner, async (req, res) => {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid tool ID.' });
    }

    try {
      const existing = await getTool(req.params.id);
      if (!existing) return res.status(404).json({ error: 'Tool subscription not found.' });
      if (!existing.archived_at) return res.json({ record: existing });

      const updated = await updateToolColumns(req.params.id, {
        archived_at: null,
        archived_by: null
      });
      await addToolHistory(
        req.params.id,
        'restored',
        existing,
        existing,
        null,
        req.user.user_id
      );
      return res.json({ record: updated });
    } catch (error) {
      console.error('Tool subscription restore failed:', error.message);
      return res.status(500).json({ error: 'Unable to restore tool subscription.' });
    }
  });

  // Password reveal/copy. Owner-only guard already protects this route; every
  // reveal/copy is written to the credential audit table. Passwords are never
  // returned by list, history, import or export endpoints.
  app.post('/api/owner/tool-subscriptions/:id/credentials/reveal', ...owner, async (req, res) => {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid tool ID.' });
    }

    const action = req.body?.action === undefined ? 'reveal' : req.body.action;
    if (!['reveal', 'copy'].includes(action)) {
      return res.status(400).json({ error: 'Action must be reveal or copy.' });
    }

    try {
      const result = await pool.query(
        `SELECT name, password_encrypted
         FROM owner_tool_subscriptions
         WHERE tool_id = $1`,
        [req.params.id]
      );
      if (!result.rowCount) {
        return res.status(404).json({ error: 'Tool subscription not found.' });
      }

      const row = result.rows[0];
      if (!row.password_encrypted) {
        return res.status(400).json({ error: 'No password is stored for this tool.' });
      }

      let password;
      try {
        password = decryptCredential(row.password_encrypted);
      } catch (error) {
        console.error('Tool credential decrypt failed:', error.message);
        return res.status(500).json({
          error: 'Unable to decrypt the stored password. Check the OWNER_CREDENTIALS_KEY setting.'
        });
      }

      const actorName =
        cleanText(req.user?.full_name, 180) ||
        cleanText(req.user?.email, 180) ||
        'Owner';

      await pool.query(
        `INSERT INTO owner_tool_credential_audit
           (tool_id, actor_user_id, actor_name, action, ip_address)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          req.params.id,
          req.user.user_id,
          actorName,
          action,
          cleanText(req.ip, 100)
        ]
      );

      res.set('Cache-Control', 'no-store');
      return res.json({
        password,
        action,
        tool_id: Number(req.params.id),
        tool_name: row.name
      });
    } catch (error) {
      console.error('Tool credential reveal failed:', error.message);
      return res.status(500).json({ error: 'Unable to reveal stored password.' });
    }
  });

  app.post('/api/owner/tool-subscriptions/:id/renew', ...owner, async (req, res) => {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid tool ID.' });
    }

    const body = req.body ?? {};
    const unsupported = unsupportedFields(body, [
      'new_amount', 'new_renewal_date', 'note', 'auto_renew_confirmed'
    ]);
    if (unsupported) return res.status(400).json({ error: unsupported });

    let newAmount = null;
    if (has(body, 'new_amount') && body.new_amount !== null && body.new_amount !== '') {
      newAmount = cleanNumber(body.new_amount);
      if (newAmount === null || newAmount < 0) {
        return res.status(400).json({ error: 'Renewal amount must be a non-negative number.' });
      }
    }

    if (
      has(body, 'new_renewal_date') &&
      body.new_renewal_date !== null &&
      body.new_renewal_date !== '' &&
      !isValidIsoDate(String(body.new_renewal_date))
    ) {
      return res.status(400).json({ error: 'new_renewal_date must be a valid YYYY-MM-DD date.' });
    }

    try {
      const existing = await getTool(req.params.id);
      if (!existing) return res.status(404).json({ error: 'Tool subscription not found.' });
      if (existing.archived_at) {
        return res.status(400).json({ error: 'Restore the archived tool before renewing it.' });
      }

      const todayStr = new Date().toISOString().slice(0, 10);
      let nextDate = body.new_renewal_date ? String(body.new_renewal_date) : null;

      if (!nextDate) {
        let candidate = addBillingCycle(
          existing.next_renewal_date || todayStr,
          existing.billing_cycle
        );
        let guard = 0;
        while (candidate && candidate < todayStr && guard < 24) {
          candidate = addBillingCycle(candidate, existing.billing_cycle);
          guard += 1;
        }
        nextDate = candidate || null;
      }

      const updated = await updateToolColumns(req.params.id, {
        amount: newAmount !== null ? newAmount : Number(existing.amount || 0),
        next_renewal_date: nextDate,
        status: 'active',
        auto_renew_confirmed: has(body, 'auto_renew_confirmed')
          ? Boolean(body.auto_renew_confirmed)
          : true
      });

      await addToolHistory(
        req.params.id,
        'renewed',
        existing,
        updated,
        cleanText(body.note, 2000) || null,
        req.user.user_id
      );

      return res.json({ record: updated });
    } catch (error) {
      console.error('Tool subscription renew failed:', error.message);
      return res.status(500).json({ error: 'Unable to renew tool subscription.' });
    }
  });

  app.post('/api/owner/tool-subscriptions/:id/cancel', ...owner, async (req, res) => {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid tool ID.' });
    }

    const body = req.body ?? {};
    const unsupported = unsupportedFields(body, [
      'note', 'cancellation_notes', 'cancellation_steps',
      'cancel_decision_note', 'archive'
    ]);
    if (unsupported) return res.status(400).json({ error: unsupported });
    if (has(body, 'archive') && typeof body.archive !== 'boolean') {
      return res.status(400).json({ error: 'archive must be true or false.' });
    }

    try {
      const existing = await getTool(req.params.id);
      if (!existing) return res.status(404).json({ error: 'Tool subscription not found.' });
      if (existing.archived_at) {
        return res.status(400).json({ error: 'Tool subscription is already archived.' });
      }

      const note = cleanText(body.note, 4000);
      const cancellationNotes = has(body, 'cancellation_notes')
        ? cleanText(body.cancellation_notes, 4000)
        : (note || existing.cancellation_notes);
      const cancellationSteps = has(body, 'cancellation_steps')
        ? cleanText(body.cancellation_steps, 4000)
        : existing.cancellation_steps;
      const cancelDecisionNote = has(body, 'cancel_decision_note')
        ? cleanText(body.cancel_decision_note, 2000)
        : existing.cancel_decision_note;

      const updates = {
        status: 'cancelled',
        auto_renew: false,
        cancellation_notes: cancellationNotes,
        cancellation_steps: cancellationSteps,
        cancel_decision_note: cancelDecisionNote
      };
      if (body.archive === true) {
        updates.archived_at = new Date().toISOString();
        updates.archived_by = req.user.user_id;
      }

      const updated = await updateToolColumns(req.params.id, updates);
      await addToolHistory(
        req.params.id,
        'cancelled',
        existing,
        updated,
        note,
        req.user.user_id
      );

      return res.json({ record: updated });
    } catch (error) {
      console.error('Tool subscription cancel failed:', error.message);
      return res.status(500).json({ error: 'Unable to cancel tool subscription.' });
    }
  });

  app.get('/api/owner/tool-subscriptions/:id/history', ...owner, async (req, res) => {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid tool ID.' });
    }

    try {
      const existing = await getTool(req.params.id);
      if (!existing) return res.status(404).json({ error: 'Tool subscription not found.' });

      const [history, audit] = await Promise.all([
        pool.query(
          `SELECT h.history_id, h.event_type, h.old_amount, h.new_amount,
                  h.old_renewal_date::text AS old_renewal_date,
                  h.new_renewal_date::text AS new_renewal_date,
                  h.old_status, h.new_status, h.note, h.created_at,
                  u.full_name AS performed_by_name
           FROM owner_tool_renewal_history h
           LEFT JOIN app_users u ON u.user_id = h.performed_by
           WHERE h.tool_id = $1
           ORDER BY h.created_at DESC, h.history_id DESC
           LIMIT 100`,
          [req.params.id]
        ),
        pool.query(
          `SELECT audit_id, action, actor_name, ip_address, created_at
           FROM owner_tool_credential_audit
           WHERE tool_id = $1
           ORDER BY created_at DESC, audit_id DESC
           LIMIT 100`,
          [req.params.id]
        )
      ]);

      return res.json({
        history: history.rows,
        credentialAudit: audit.rows
      });
    } catch (error) {
      console.error('Tool subscription history failed:', error.message);
      return res.status(500).json({ error: 'Unable to load tool history.' });
    }
  });

  app.post('/api/owner/tool-subscriptions/:id/access', ...owner, async (req, res) => {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid tool ID.' });
    }

    const body = req.body ?? {};
    const unsupported = unsupportedFields(body, [
      'employee_id', 'person_name', 'person_email', 'role_or_team'
    ]);
    if (unsupported) return res.status(400).json({ error: unsupported });

    try {
      const existing = await getTool(req.params.id);
      if (!existing) return res.status(404).json({ error: 'Tool subscription not found.' });

      let employee = null;
      let employeeId = null;

      if (body.employee_id !== undefined && body.employee_id !== null && body.employee_id !== '') {
        if (!isValidId(String(body.employee_id))) {
          return res.status(400).json({ error: 'Invalid employee ID.' });
        }
        const employeeResult = await pool.query(
          `SELECT employee_id, full_name, work_email, job_title
           FROM employees
           WHERE employee_id = $1`,
          [String(body.employee_id)]
        );
        if (!employeeResult.rowCount) {
          return res.status(404).json({ error: 'Employee not found.' });
        }
        employee = employeeResult.rows[0];
        employeeId = employee.employee_id;
      }

      const personName = cleanText(body.person_name, 180) || cleanText(employee?.full_name, 180);
      if (!personName) {
        return res.status(400).json({ error: 'Select an employee or enter a person name.' });
      }

      const personEmail =
        cleanText(body.person_email, 254) || cleanText(employee?.work_email, 254);
      const roleOrTeam =
        cleanText(body.role_or_team, 150) || cleanText(employee?.job_title, 150);

      const inserted = await pool.query(
        `INSERT INTO owner_tool_subscription_access
           (tool_id, employee_id, person_name, person_email, role_or_team, created_by)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING access_id, employee_id, person_name, person_email, role_or_team, created_at`,
        [req.params.id, employeeId, personName, personEmail, roleOrTeam, req.user.user_id]
      );

      const record = await getTool(req.params.id);
      return res.status(201).json({ access: inserted.rows[0], record });
    } catch (error) {
      console.error('Tool access add failed:', error.message);
      return res.status(500).json({ error: 'Unable to add tool access.' });
    }
  });

  app.delete('/api/owner/tool-subscriptions/:id/access/:accessId', ...owner, async (req, res) => {
    if (!isValidId(req.params.id) || !isValidId(req.params.accessId)) {
      return res.status(400).json({ error: 'Invalid tool or access ID.' });
    }

    try {
      const removed = await pool.query(
        `DELETE FROM owner_tool_subscription_access
         WHERE tool_id = $1 AND access_id = $2
         RETURNING access_id`,
        [req.params.id, req.params.accessId]
      );
      if (!removed.rowCount) {
        return res.status(404).json({ error: 'Access entry not found.' });
      }
      const record = await getTool(req.params.id);
      return res.json({ removed: true, record });
    } catch (error) {
      console.error('Tool access remove failed:', error.message);
      return res.status(500).json({ error: 'Unable to remove tool access.' });
    }
  });

  app.post('/api/owner/tool-subscriptions/import', ...owner, async (req, res) => {
    const body = req.body ?? {};
    const unsupported = unsupportedFields(body, ['records']);
    if (unsupported) return res.status(400).json({ error: unsupported });
    if (!Array.isArray(body.records)) {
      return res.status(400).json({ error: 'records must be an array.' });
    }
    if (body.records.length > 500) {
      return res.status(400).json({ error: 'Import at most 500 rows at a time.' });
    }

    const errors = [];
    let created = 0;
    let updated = 0;

    for (let index = 0; index < body.records.length; index += 1) {
      const row = body.records[index];
      const validation = validateToolBody(row, false);
      if (validation.error) {
        errors.push({ row: index + 1, error: validation.error });
        continue;
      }

      try {
        const value = validation.value;
        const existingResult = await pool.query(
          `SELECT tool_id
           FROM owner_tool_subscriptions
           WHERE LOWER(name) = LOWER($1)
             AND archived_at IS NULL
           ORDER BY tool_id
           LIMIT 1`,
          [value.name]
        );

        if (existingResult.rowCount) {
          const toolId = existingResult.rows[0].tool_id;
          const existing = await getTool(toolId);
          const updatedRow = await updateToolColumns(toolId, value);
          const eventType = toolHistoryEntry(existing, updatedRow);
          if (eventType) {
            await addToolHistory(toolId, eventType, existing, updatedRow, 'CSV import', req.user.user_id);
          }
          updated += 1;
        } else {
          const record = await insertTool(value, req.user.user_id);
          await addToolHistory(record.tool_id, 'created', null, record, 'CSV import', req.user.user_id);
          created += 1;
        }
      } catch (error) {
        console.error('Tool import row failed:', error.message);
        errors.push({ row: index + 1, error: 'Unable to save this row.' });
      }
    }

    return res.json({ created, updated, failed: errors.length, errors });
  });
}
