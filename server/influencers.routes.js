import { parse as parseCsv } from 'csv-parse/sync';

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

  const managementModels = new Set([
    'none',
    'retainer',
    'commission',
    'hybrid',
    'per_service'
  ]);

  const billingCycles = new Set([
    'monthly',
    'quarterly',
    'half_yearly',
    'yearly',
    'one_time'
  ]);

  const paymentStatuses = new Set([
    'pending',
    'paid',
    'partial',
    'overdue',
    'waived'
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
    'notes',
    'management_model',
    'monthly_fee',
    'commission_rate',
    'setup_fee',
    'billing_cycle',
    'contract_start',
    'contract_end',
    'next_invoice_date',
    'auto_renew',
    'currency',
    'payment_status',
    'amount_received',
    'last_payment_date',
    'payment_mode',
    'invoice_number',
    'payer_name',
    'account_manager',
    'reliability_rating',
    'next_follow_up',
    'tags'
  ];

  const dateFields = new Set([
    'contract_start',
    'contract_end',
    'next_invoice_date',
    'last_payment_date',
    'next_follow_up'
  ]);

  const moneyFields = new Set([
    'monthly_fee',
    'setup_fee',
    'amount_received'
  ]);

  const notNullEnumFields = new Set([
    'status',
    'management_model',
    'billing_cycle',
    'payment_status',
    'currency',
    'auto_renew'
  ]);

  const influencerColumns = `
    influencer_id, full_name, email, contact_phone,
    primary_platform, profile_url, niche, audience_size,
    engagement_rate, location, status, notes,
    management_model, monthly_fee, commission_rate, setup_fee,
    billing_cycle,
    to_char(contract_start, 'YYYY-MM-DD') AS contract_start,
    to_char(contract_end, 'YYYY-MM-DD') AS contract_end,
    to_char(next_invoice_date, 'YYYY-MM-DD') AS next_invoice_date,
    auto_renew, currency, payment_status, amount_received,
    to_char(last_payment_date, 'YYYY-MM-DD') AS last_payment_date,
    payment_mode, invoice_number, payer_name,
    account_manager, reliability_rating,
    to_char(next_follow_up, 'YYYY-MM-DD') AS next_follow_up,
    tags, created_at, updated_at
  `;

  const MAX_IMPORT_ROWS = 2000;

  // ---------------------------------------------------------------------------
  // Field normalization / validation
  // ---------------------------------------------------------------------------

  function trimOrNull(value) {
    if (value === null || value === undefined) return null;
    const text = String(value).trim();
    return text ? text : null;
  }

  function normalizeEnumKey(raw) {
    return String(raw ?? '').trim().toLowerCase().replace(/[\s\-]+/g, '_');
  }

  function normalizeStatus(raw) {
    const key = normalizeEnumKey(raw);
    const aliases = {
      lead: 'prospect',
      new: 'prospect',
      new_lead: 'prospect',
      outreach: 'contacted',
      contacted_outreach: 'contacted',
      negotiation: 'negotiating',
      negotiation_in_progress: 'negotiating',
      in_talks: 'negotiating',
      live: 'active',
      onboarded: 'active',
      signed: 'active',
      paused: 'inactive',
      dormant: 'inactive',
      archive: 'archived'
    };
    const value = aliases[key] || key;
    return influencerStatuses.has(value) ? value : null;
  }

  function normalizeManagementModel(raw) {
    const key = normalizeEnumKey(raw);
    const aliases = {
      none: 'none',
      no: 'none',
      no_management: 'none',
      retainer: 'retainer',
      monthly_retainer: 'retainer',
      monthly: 'retainer',
      account_management: 'retainer',
      commission: 'commission',
      commission_only: 'commission',
      revenue_share: 'commission',
      revenue_share_percent: 'commission',
      rev_share: 'commission',
      hybrid: 'hybrid',
      per_service: 'per_service',
      one_time: 'per_service',
      one_time_service: 'per_service',
      project: 'per_service',
      per_service_fee: 'per_service'
    };
    const value = aliases[key] || key;
    return managementModels.has(value) ? value : null;
  }

  function normalizeBillingCycle(raw) {
    const key = normalizeEnumKey(raw);
    const aliases = {
      monthly: 'monthly',
      month: 'monthly',
      monthly_billing: 'monthly',
      quarterly: 'quarterly',
      quarter: 'quarterly',
      half_yearly: 'half_yearly',
      half_yearly_billing: 'half_yearly',
      semi_annual: 'half_yearly',
      semiannual: 'half_yearly',
      yearly: 'yearly',
      annual: 'yearly',
      annually: 'yearly',
      year: 'yearly',
      yearly_billing: 'yearly',
      one_time: 'one_time',
      onetime: 'one_time',
      once: 'one_time',
      single: 'one_time',
      one_time_fee: 'one_time'
    };
    const value = aliases[key] || key;
    return billingCycles.has(value) ? value : null;
  }

  function normalizePaymentStatus(raw) {
    const key = normalizeEnumKey(raw);
    const aliases = {
      pending: 'pending',
      unpaid: 'pending',
      due: 'pending',
      outstanding: 'pending',
      awaiting: 'pending',
      paid: 'paid',
      received: 'paid',
      complete: 'paid',
      completed: 'paid',
      partial: 'partial',
      partially_paid: 'partial',
      part_paid: 'partial',
      overdue: 'overdue',
      late: 'overdue',
      delayed: 'overdue',
      waived: 'waived',
      waived_off: 'waived',
      write_off: 'waived'
    };
    const value = aliases[key] || key;
    return paymentStatuses.has(value) ? value : null;
  }

  function normalizeCurrency(raw) {
    const key = String(raw ?? '').trim();
    if (!key) return null;
    const upper = key.toUpperCase();
    const symbols = {
      '₹': 'INR',
      'RS': 'INR',
      'RS.': 'INR',
      'RUPEE': 'INR',
      'RUPEES': 'INR',
      '$': 'USD',
      'US$': 'USD',
      '€': 'EUR',
      '£': 'GBP'
    };
    const value = symbols[upper] || upper;
    return /^[A-Z]{3}$/.test(value) ? value : null;
  }

  function parseNumberInput(raw) {
    if (raw === null || raw === undefined) return { value: null };
    let cleaned;
    if (typeof raw === 'number') {
      cleaned = raw;
    } else {
      const text = String(raw).trim().replace(/[₹$,\s]/g, '').replace(/%/g, '');
      if (!text) return { value: null };
      cleaned = Number(text);
    }
    if (!Number.isFinite(cleaned)) return { error: 'must be a valid number' };
    return { value: cleaned };
  }

  function parseDateInput(raw) {
    if (raw === null || raw === undefined) return { value: null };
    if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
      return { value: raw.toISOString().slice(0, 10) };
    }
    const text = String(raw).trim();
    if (!text) return { value: null };

    let year;
    let month;
    let day;
    let match;

    if ((match = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s].*)?$/))) {
      year = Number(match[1]);
      month = Number(match[2]);
      day = Number(match[3]);
    } else if ((match = text.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/))) {
      const first = Number(match[1]);
      const second = Number(match[2]);
      year = Number(match[3]);

      if (first > 12) {
        day = first;
        month = second;
      } else if (second > 12) {
        month = first;
        day = second;
      } else {
        // Default to DD/MM/YYYY (India), which matches Google Sheets India locale.
        day = first;
        month = second;
      }
    } else {
      const parsed = new Date(text);
      if (Number.isNaN(parsed.getTime())) {
        return { error: 'must be a valid date (YYYY-MM-DD)' };
      }
      year = parsed.getFullYear();
      month = parsed.getMonth() + 1;
      day = parsed.getDate();
    }

    const check = new Date(Date.UTC(year, month - 1, day));
    if (
      check.getUTCFullYear() !== year ||
      check.getUTCMonth() !== month - 1 ||
      check.getUTCDate() !== day
    ) {
      return { error: 'must be a valid date (YYYY-MM-DD)' };
    }

    return {
      value: `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    };
  }

  function parseBooleanInput(raw) {
    if (raw === null || raw === undefined) return { value: null };
    if (typeof raw === 'boolean') return { value: raw };
    const key = String(raw).trim().toLowerCase();
    if (!key) return { value: null };
    if (['true', 'yes', 'y', '1', 'enabled', 'on'].includes(key)) return { value: true };
    if (['false', 'no', 'n', '0', 'disabled', 'off'].includes(key)) return { value: false };
    return { error: 'must be yes/no or true/false' };
  }

  function normalizeField(field, rawValue) {
    switch (field) {
      case 'full_name': {
        const text = trimOrNull(rawValue);
        if (text === null) return { error: 'must not be empty' };
        if (text.length > 150) return { error: 'must be 150 characters or fewer' };
        return { value: text };
      }
      case 'email': {
        const text = trimOrNull(rawValue);
        if (text === null) return { value: null };
        if (text.length > 255) return { error: 'must be 255 characters or fewer' };
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) {
          return { error: 'must be a valid email address' };
        }
        return { value: text };
      }
      case 'contact_phone': {
        const text = trimOrNull(rawValue);
        if (text === null) return { value: null };
        if (text.length > 30) return { error: 'must be 30 characters or fewer' };
        return { value: text };
      }
      case 'primary_platform': {
        const text = trimOrNull(rawValue);
        if (text === null) return { value: null };
        if (text.length > 40) return { error: 'must be 40 characters or fewer' };
        return { value: text };
      }
      case 'profile_url': {
        const text = trimOrNull(rawValue);
        if (text === null) return { value: null };
        try {
          const url = new URL(text);
          if (!['http:', 'https:'].includes(url.protocol)) {
            return { error: 'must use HTTP or HTTPS' };
          }
        } catch {
          return { error: 'must be a valid URL' };
        }
        return { value: text };
      }
      case 'niche': {
        const text = trimOrNull(rawValue);
        if (text === null) return { value: null };
        if (text.length > 120) return { error: 'must be 120 characters or fewer' };
        return { value: text };
      }
      case 'location': {
        const text = trimOrNull(rawValue);
        if (text === null) return { value: null };
        if (text.length > 150) return { error: 'must be 150 characters or fewer' };
        return { value: text };
      }
      case 'notes': {
        const text = trimOrNull(rawValue);
        if (text === null) return { value: null };
        if (text.length > 5000) return { error: 'must be 5,000 characters or fewer' };
        return { value: text };
      }
      case 'tags': {
        let text;
        if (Array.isArray(rawValue)) {
          text = rawValue.map((item) => String(item).trim()).filter(Boolean).join(', ');
        } else if (rawValue === null || rawValue === undefined) {
          text = '';
        } else {
          text = String(rawValue).trim();
        }
        if (!text) return { value: null };
        if (text.length > 500) return { error: 'must be 500 characters or fewer' };
        return { value: text };
      }
      case 'payment_mode':
      case 'invoice_number':
      case 'payer_name':
      case 'account_manager': {
        const limits = {
          payment_mode: 30,
          invoice_number: 80,
          payer_name: 160,
          account_manager: 120
        };
        const text = trimOrNull(rawValue);
        if (text === null) return { value: null };
        if (text.length > limits[field]) {
          return { error: `must be ${limits[field]} characters or fewer` };
        }
        return { value: text };
      }
      case 'status': {
        const value = normalizeStatus(rawValue);
        if (value === null) return { error: 'must be a valid creator status' };
        return { value };
      }
      case 'management_model': {
        const value = normalizeManagementModel(rawValue);
        if (value === null) return { error: 'must be none, retainer, commission, hybrid or per_service' };
        return { value };
      }
      case 'billing_cycle': {
        const value = normalizeBillingCycle(rawValue);
        if (value === null) return { error: 'must be monthly, quarterly, half_yearly, yearly or one_time' };
        return { value };
      }
      case 'payment_status': {
        const value = normalizePaymentStatus(rawValue);
        if (value === null) return { error: 'must be pending, paid, partial, overdue or waived' };
        return { value };
      }
      case 'currency': {
        const value = normalizeCurrency(rawValue);
        if (value === null) return { error: 'must be a 3-letter currency code like INR' };
        return { value };
      }
      case 'audience_size': {
        const parsed = parseNumberInput(rawValue);
        if (parsed.error) return parsed;
        if (parsed.value === null) return { value: null };
        if (!Number.isSafeInteger(parsed.value) || parsed.value < 0) {
          return { error: 'must be a non-negative integer' };
        }
        return { value: parsed.value };
      }
      case 'engagement_rate':
      case 'commission_rate': {
        const parsed = parseNumberInput(rawValue);
        if (parsed.error) return parsed;
        if (parsed.value === null) return { value: null };
        if (parsed.value < 0 || parsed.value > 100) {
          return { error: 'must be a number between 0 and 100' };
        }
        return { value: Number(parsed.value.toFixed(2)) };
      }
      case 'monthly_fee':
      case 'setup_fee':
      case 'amount_received': {
        const parsed = parseNumberInput(rawValue);
        if (parsed.error) return parsed;
        if (parsed.value === null) return { value: null };
        if (parsed.value < 0) return { error: 'must be zero or greater' };
        if (parsed.value > 9999999999.99) return { error: 'is too large' };
        return { value: Number(parsed.value.toFixed(2)) };
      }
      case 'reliability_rating': {
        const parsed = parseNumberInput(rawValue);
        if (parsed.error) return parsed;
        if (parsed.value === null) return { value: null };
        if (!Number.isInteger(parsed.value) || parsed.value < 1 || parsed.value > 5) {
          return { error: 'must be a whole number between 1 and 5' };
        }
        return { value: parsed.value };
      }
      case 'auto_renew':
        return parseBooleanInput(rawValue);
      case 'contract_start':
      case 'contract_end':
      case 'next_invoice_date':
      case 'last_payment_date':
      case 'next_follow_up':
        return parseDateInput(rawValue);
      default:
        return { error: 'is not a supported field' };
    }
  }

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

    for (const field of keys) {
      const { error } = normalizeField(field, body[field]);
      if (error) return `${field} ${error}`;
    }

    return null;
  }

  function prepareFields(body) {
    const prepared = {};

    for (const field of Object.keys(body)) {
      const { value } = normalizeField(field, body[field]);

      // Never write NULL into NOT NULL columns that have defaults.
      if (value === null && notNullEnumFields.has(field)) continue;

      prepared[field] = value;
    }

    return prepared;
  }

  // ---------------------------------------------------------------------------
  // Money helpers
  // ---------------------------------------------------------------------------

  function round2(value) {
    return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
  }

  function monthlyEquivalent(record) {
    const fee = Number(record.monthly_fee);
    if (!Number.isFinite(fee) || fee <= 0) return 0;

    switch (record.billing_cycle) {
      case 'quarterly':
        return fee / 3;
      case 'half_yearly':
        return fee / 6;
      case 'yearly':
        return fee / 12;
      case 'one_time':
        return 0;
      case 'monthly':
      default:
        return fee;
    }
  }

  function outstandingFor(record) {
    if (record.status === 'archived') return 0;
    if (!['pending', 'partial', 'overdue'].includes(record.payment_status)) return 0;

    const fee = Number(record.monthly_fee) || 0;
    const received = Number(record.amount_received) || 0;
    return Math.max(0, fee - received);
  }

  function todayIso() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function dateOnlyValue(value) {
    if (!value) return null;
    if (value instanceof Date) {
      const year = value.getFullYear();
      const month = String(value.getMonth() + 1).padStart(2, '0');
      const day = String(value.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    }
    return String(value).slice(0, 10);
  }

  function daysBetween(fromIso, toIso) {
    const from = Date.parse(`${fromIso}T00:00:00Z`);
    const to = Date.parse(`${toIso}T00:00:00Z`);
    if (!Number.isFinite(from) || !Number.isFinite(to)) return null;
    return Math.round((to - from) / 86400000);
  }

  async function buildSummary() {
    const result = await pool.query(
      `SELECT influencer_id, status, management_model, monthly_fee, commission_rate,
              billing_cycle,
              to_char(contract_end, 'YYYY-MM-DD') AS contract_end,
              to_char(next_invoice_date, 'YYYY-MM-DD') AS next_invoice_date,
              payment_status, amount_received, engagement_rate
       FROM influencers`
    );

    const today = todayIso();
    const records = result.rows;

    let active = 0;
    let activeRetainers = 0;
    let mrr = 0;
    let outstanding = 0;
    let collected = 0;
    let overdueInvoices = 0;
    let renewalsDue30 = 0;
    let renewalsDue60 = 0;
    let renewalsDue90 = 0;

    const paymentCounts = {
      paid: 0,
      pending: 0,
      partial: 0,
      overdue: 0,
      waived: 0
    };

    const engagementValues = [];

    for (const record of records) {
      if (record.status === 'active') active += 1;
      if (record.status === 'active' && record.management_model !== 'none') {
        activeRetainers += 1;
      }

      if (record.status === 'active') {
        mrr += monthlyEquivalent(record);
      }

      if (record.status !== 'archived') {
        outstanding += outstandingFor(record);
        collected += Number(record.amount_received) || 0;
      }

      if (paymentCounts[record.payment_status] !== undefined) {
        paymentCounts[record.payment_status] += 1;
      }

      if (
        record.status !== 'archived' &&
        ['pending', 'partial', 'overdue'].includes(record.payment_status) &&
        record.next_invoice_date &&
        dateOnlyValue(record.next_invoice_date) < today
      ) {
        overdueInvoices += 1;
      }

      if (record.status !== 'archived' && record.contract_end) {
        const days = daysBetween(today, dateOnlyValue(record.contract_end));
        if (days !== null && days >= 0) {
          if (days <= 30) renewalsDue30 += 1;
          if (days <= 60) renewalsDue60 += 1;
          if (days <= 90) renewalsDue90 += 1;
        }
      }

      const engagement = Number(record.engagement_rate);
      if (Number.isFinite(engagement)) engagementValues.push(engagement);
    }

    const avgEngagement = engagementValues.length
      ? round2(
          engagementValues.reduce((total, value) => total + value, 0) /
            engagementValues.length
        )
      : null;

    return {
      today,
      total: records.length,
      active,
      activeRetainers,
      mrr: round2(mrr),
      outstanding: round2(outstanding),
      collected: round2(collected),
      overdueInvoices,
      paymentCounts,
      avgEngagement,
      renewalsDue30,
      renewalsDue60,
      renewalsDue90
    };
  }

  // ---------------------------------------------------------------------------
  // Google Sheet / CSV import helpers
  // ---------------------------------------------------------------------------

  const FIELD_ALIAS_GROUPS = {
    full_name: [
      'full_name', 'fullname', 'name', 'creator_name', 'creator', 'influencer_name',
      'influencer', 'creator_full_name', 'display_name'
    ],
    email: ['email', 'email_address', 'email_id', 'mail', 'e_mail'],
    contact_phone: [
      'contact_phone', 'phone', 'phone_number', 'contact', 'contact_number', 'contact_no',
      'mobile', 'mobile_number', 'whatsapp', 'whatsapp_number', 'phone_no'
    ],
    primary_platform: [
      'primary_platform', 'platform', 'main_platform', 'social_platform', 'channel'
    ],
    profile_url: [
      'profile_url', 'profile_link', 'profile', 'instagram_link', 'channel_link',
      'profile_url_link', 'social_link', 'url'
    ],
    niche: ['niche', 'category', 'content_niche', 'genre', 'vertical'],
    audience_size: [
      'audience_size', 'audience', 'followers', 'follower_count', 'followers_count',
      'audience_count', 'subscribers', 'subscriber_count'
    ],
    engagement_rate: [
      'engagement_rate', 'engagement', 'engagement_rate_percent', 'engagement_percent',
      'engagement_rate_pct', 'engagement_pct', 'er', 'engagement_percentage'
    ],
    location: ['location', 'city', 'city_state', 'state', 'base_location', 'place'],
    status: ['status', 'creator_status', 'influencer_status', 'account_status', 'creator_stage'],
    notes: ['notes', 'note', 'remarks', 'comments', 'comment', 'description'],
    management_model: [
      'management_model', 'model', 'management_type', 'service_type', 'deal_type',
      'engagement_model', 'plan_type', 'management_plan'
    ],
    monthly_fee: [
      'monthly_fee', 'monthly_management_fee', 'management_fee', 'fee', 'fee_amount',
      'retainer_fee', 'monthly_retainer', 'price', 'amount', 'retainer', 'mgmt_fee',
      'fee_per_cycle', 'monthly_management_fee_inr', 'monthly_fee_inr'
    ],
    commission_rate: [
      'commission_rate', 'commission', 'commission_percent', 'commission_percentage',
      'revenue_share', 'revenue_share_percent', 'rev_share', 'commission_pct'
    ],
    setup_fee: [
      'setup_fee', 'onboarding_fee', 'one_time_fee', 'onetime_fee', 'setup_charge',
      'joining_fee', 'onboarding_charge'
    ],
    billing_cycle: [
      'billing_cycle', 'billing', 'cycle', 'billing_frequency', 'billing_period', 'frequency'
    ],
    contract_start: [
      'contract_start', 'contract_start_date', 'start_date', 'agreement_start',
      'agreement_start_date', 'billing_start', 'billing_start_date', 'onboarded_on'
    ],
    contract_end: [
      'contract_end', 'contract_end_date', 'end_date', 'agreement_end', 'agreement_end_date',
      'contract_expiry', 'contract_renewal_date', 'renewal_date', 'contract_end_on'
    ],
    next_invoice_date: [
      'next_invoice_date', 'next_invoice', 'invoice_date', 'next_billing_date',
      'next_due_date', 'next_invoice_on'
    ],
    auto_renew: ['auto_renew', 'auto_renewal', 'auto_renew_enabled', 'autorenew', 'renewal_auto'],
    currency: ['currency', 'curr'],
    payment_status: [
      'payment_status', 'payment', 'paid_status', 'payment_state', 'invoice_status', 'paid'
    ],
    amount_received: [
      'amount_received', 'received', 'amount_paid', 'paid_amount', 'received_amount',
      'payment_received', 'collected', 'amount_collected'
    ],
    last_payment_date: [
      'last_payment_date', 'last_payment', 'last_paid_date', 'last_paid', 'paid_on',
      'payment_date'
    ],
    payment_mode: ['payment_mode', 'mode', 'paid_via', 'payment_method', 'payment_type'],
    invoice_number: [
      'invoice_number', 'invoice_no', 'invoice', 'invoice_id', 'receipt_no', 'receipt_number'
    ],
    payer_name: ['payer_name', 'payer', 'paid_by', 'billed_to', 'billing_name'],
    account_manager: [
      'account_manager', 'manager', 'account_owner', 'relationship_manager', 'assigned_to',
      'owner', 'managed_by', 'account_manager_name'
    ],
    reliability_rating: ['reliability_rating', 'reliability', 'rating', 'score', 'reliability_score'],
    next_follow_up: [
      'next_follow_up', 'follow_up', 'follow_up_date', 'next_followup', 'next_follow_up_date',
      'followup_date'
    ],
    tags: ['tags', 'tag', 'labels', 'label', 'keywords']
  };

  const FIELD_ALIASES = {};

  for (const [field, aliases] of Object.entries(FIELD_ALIAS_GROUPS)) {
    for (const alias of aliases) {
      const key = alias.replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
      if (key && !FIELD_ALIASES[key]) FIELD_ALIASES[key] = field;
    }
  }

  function normalizeHeader(header) {
    return String(header ?? '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
  }

  function resolveHeaderField(header) {
    const norm = normalizeHeader(header);
    if (!norm) return null;
    if (FIELD_ALIASES[norm]) return FIELD_ALIASES[norm];

    const strippedUnit = norm.replace(/_(inr|rs|rupees|usd|percent|pct|percentage)$/, '');
    if (strippedUnit !== norm && FIELD_ALIASES[strippedUnit]) {
      return FIELD_ALIASES[strippedUnit];
    }

    const strippedAmount = norm.replace(/_amount$/, '');
    if (strippedAmount !== norm && FIELD_ALIASES[strippedAmount]) {
      return FIELD_ALIASES[strippedAmount];
    }

    return null;
  }

  function badInput(message) {
    const error = new Error(message);
    error.statusCode = 400;
    return error;
  }

  function resolveSheetCsvUrl(rawUrl) {
    let url;
    try {
      url = new URL(String(rawUrl ?? '').trim());
    } catch {
      throw badInput('Enter a valid Google Sheet link.');
    }

    if (!['http:', 'https:'].includes(url.protocol)) {
      throw badInput('Sheet link must start with https://');
    }

    const host = url.hostname.toLowerCase();
    const isGoogle = host === 'docs.google.com' || host === 'sheets.google.com' ||
      host === 'docs.googleusercontent.com';

    if (!isGoogle) {
      if (!/\.csv(\?|$)/i.test(url.pathname + url.search)) {
        throw badInput('Use a Google Sheet link or a direct .csv link.');
      }
      return url.toString();
    }

    const match = url.pathname.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    if (!match) {
      throw badInput('This Google link does not look like a spreadsheet.');
    }

    const sheetId = match[1];

    if (
      url.pathname.includes('/pub') ||
      url.pathname.includes('/gviz') ||
      url.pathname.includes('/export')
    ) {
      if (url.pathname.includes('/pub') && !url.searchParams.has('output')) {
        url.searchParams.set('output', 'csv');
      }
      if (url.pathname.includes('/export') && !url.searchParams.has('format')) {
        url.searchParams.set('format', 'csv');
      }
      if (url.pathname.includes('/gviz') && !url.searchParams.has('tqx')) {
        url.searchParams.set('tqx', 'out:csv');
      }
      return url.toString();
    }

    // Normal "edit" link: try the gviz CSV endpoint, keeping gid if present.
    let gid = url.searchParams.get('gid');
    if (!gid) {
      const hashMatch = (url.hash || '').match(/gid=(\d+)/);
      if (hashMatch) gid = hashMatch[1];
    }

    const exportUrl = new URL(`https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq`);
    exportUrl.searchParams.set('tqx', 'out:csv');
    if (gid) exportUrl.searchParams.set('gid', gid);
    return exportUrl.toString();
  }

  async function fetchCsvFromUrl(rawUrl) {
    const csvUrl = resolveSheetCsvUrl(rawUrl);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);

    let response;
    try {
      response = await fetch(csvUrl, {
        signal: controller.signal,
        redirect: 'follow',
        headers: { Accept: 'text/csv,text/plain;q=0.9,*/*;q=0.5' }
      });
    } catch (error) {
      throw badInput(
        error?.name === 'AbortError'
          ? 'The sheet took too long to respond. Try CSV paste instead.'
          : 'Could not reach the sheet. Check the link or paste the CSV data instead.'
      );
    } finally {
      clearTimeout(timer);
    }

    if (!response.ok) {
      throw badInput(
        `Google returned HTTP ${response.status}. Make sure the sheet is published to the web or shared as Anyone with the link.`
      );
    }

    const text = await response.text();

    if (text.length > 2000000) {
      throw badInput('The sheet is too large. Maximum 2 MB (about 2,000 rows).');
    }

    const start = text.trimStart().slice(0, 300);
    if (start.startsWith('<') || /<!doctype html/i.test(start)) {
      throw badInput(
        'Google returned a sign-in page instead of CSV. In Google Sheets use File > Share > Publish to web (CSV), or share as Anyone with the link.'
      );
    }

    return { text, resolvedUrl: csvUrl };
  }

  function parseImportMode(raw) {
    const mode = raw === undefined || raw === null || raw === '' ? 'upsert' : String(raw);
    if (!['upsert', 'create_only'].includes(mode)) {
      throw badInput('Import mode must be upsert or create_only.');
    }
    return mode;
  }

  async function readImportSource(body) {
    const url = typeof body?.url === 'string' ? body.url.trim() : '';
    const csv = typeof body?.csv === 'string' ? body.csv : '';

    if (!url && !csv.trim()) {
      throw badInput('Provide a Google Sheet link or paste CSV text.');
    }

    if (url) {
      const { text, resolvedUrl } = await fetchCsvFromUrl(url);
      return { text, source: 'google_sheet', sourceRef: resolvedUrl };
    }

    return { text: csv, source: 'csv_paste', sourceRef: 'Pasted CSV' };
  }

  function csvTextToTable(text) {
    if (typeof text !== 'string' || !text.trim()) {
      throw badInput('Paste CSV text or provide a Google Sheet link.');
    }
    if (text.length > 2000000) {
      throw badInput('CSV is too large. Maximum 2 MB (about 2,000 rows).');
    }

    let records;
    try {
      records = parseCsv(text, {
        bom: true,
        skip_empty_lines: true,
        trim: true,
        relax_column_count: true,
        relax_quotes: true
      });
    } catch {
      throw badInput('Could not parse CSV. Check for broken quotes or commas.');
    }

    const rows = records.filter(
      row => Array.isArray(row) && row.some(cell => String(cell ?? '').trim() !== '')
    );

    if (rows.length < 2) {
      throw badInput('CSV must contain a header row and at least one data row.');
    }

    if (rows.length - 1 > MAX_IMPORT_ROWS) {
      throw badInput(`Maximum ${MAX_IMPORT_ROWS} rows per import.`);
    }

    const headers = rows[0].map(cell => String(cell ?? '').trim());
    const mapping = [];
    const unknownHeaders = [];
    const seenFields = new Map();

    headers.forEach((header, index) => {
      if (!header) {
        mapping.push({ header: `Column ${index + 1}`, index, field: null });
        return;
      }

      const field = resolveHeaderField(header);
      if (!field) {
        unknownHeaders.push(header);
        mapping.push({ header, index, field: null });
        return;
      }

      if (seenFields.has(field)) {
        throw badInput(
          `Columns "${seenFields.get(field)}" and "${header}" both map to ${field}. Keep only one.`
        );
      }

      seenFields.set(field, header);
      mapping.push({ header, index, field });
    });

    if (!mapping.some(item => item.field)) {
      throw badInput(
        'No recognized columns found. Download the blank template to see the supported column names.'
      );
    }

    const dataRows = rows.slice(1).map((cells, index) => {
      const raw = {};
      for (const item of mapping) {
        if (!item.field) continue;
        raw[item.field] = String(cells[item.index] ?? '').trim();
      }
      return { rowNumber: index + 2, raw };
    });

    return { mapping, unknownHeaders, dataRows };
  }

  async function prepareImport(body, mode) {
    const { text, source, sourceRef } = await readImportSource(body);
    const { mapping, unknownHeaders, dataRows } = csvTextToTable(text);

    const existingResult = await pool.query(
      `SELECT influencer_id, full_name, email, primary_platform FROM influencers`
    );

    const byEmail = new Map();
    const byNamePlatform = new Map();
    const byName = new Map();

    for (const record of existingResult.rows) {
      if (record.email) {
        const key = record.email.trim().toLowerCase();
        if (!byEmail.has(key)) byEmail.set(key, record);
      }

      const nameKey = String(record.full_name || '').trim().toLowerCase();
      const platformKey = String(record.primary_platform || '').trim().toLowerCase();

      if (nameKey) {
        const combined = `${nameKey}|${platformKey}`;
        if (!byNamePlatform.has(combined)) byNamePlatform.set(combined, record);

        const list = byName.get(nameKey) || [];
        list.push(record);
        byName.set(nameKey, list);
      }
    }

    const seenRowKeys = new Set();
    const previewRows = [];
    const summary = { total: dataRows.length, create: 0, update: 0, skip: 0, error: 0 };

    for (const dataRow of dataRows) {
      const values = {};
      const errors = [];
      let hasAnyValue = false;

      for (const [field, rawValue] of Object.entries(dataRow.raw)) {
        if (rawValue === '') continue; // Empty cells never overwrite existing data.
        const { value, error } = normalizeField(field, rawValue);
        if (error) {
          errors.push(`${field} ${error}`);
          continue;
        }
        if (value !== null) {
          values[field] = value;
          hasAnyValue = true;
        }
      }

      if (!hasAnyValue && errors.length === 0) {
        errors.push('Row has no filled values');
      }

      let match = null;
      let action = 'error';
      let reason = null;

      if (errors.length === 0) {
        const emailKey = values.email ? values.email.trim().toLowerCase() : null;
        const nameKey = values.full_name ? values.full_name.trim().toLowerCase() : null;
        const platformKey = values.primary_platform
          ? values.primary_platform.trim().toLowerCase()
          : '';

        if (emailKey && byEmail.has(emailKey)) {
          match = byEmail.get(emailKey);
        } else if (nameKey) {
          if (platformKey) {
            const combined = `${nameKey}|${platformKey}`;
            if (byNamePlatform.has(combined)) match = byNamePlatform.get(combined);
          }
          if (!match) {
            const named = byName.get(nameKey) || [];
            if (named.length === 1) match = named[0];
          }
        }

        const rowKeys = [];
        if (emailKey) rowKeys.push(`email:${emailKey}`);
        if (nameKey) rowKeys.push(`name:${nameKey}|${platformKey}`);

        if (rowKeys.some(key => seenRowKeys.has(key))) {
          errors.push('Duplicate row in file (same email or name/platform)');
        } else {
          rowKeys.forEach(key => seenRowKeys.add(key));
        }
      }

      if (errors.length === 0) {
        if (match) {
          if (mode === 'create_only') {
            action = 'skip';
            reason = 'Already exists';
          } else {
            action = 'update';
            reason = `Matches existing creator: ${match.full_name}`;
          }
        } else if (!values.full_name) {
          errors.push('full_name is required for a new creator');
        } else {
          action = 'create';
        }
      }

      if (errors.length > 0) {
        action = 'error';
        reason = null;
        match = null;
      }

      summary[action] += 1;

      previewRows.push({
        rowNumber: dataRow.rowNumber,
        action,
        matchedId: match ? String(match.influencer_id) : null,
        matchedName: match ? match.full_name : null,
        reason,
        values,
        errors
      });
    }

    return {
      source,
      source_ref: sourceRef,
      mode,
      headers: mapping.map(item => ({ header: item.header, field: item.field })),
      unknown_headers: unknownHeaders,
      rows: previewRows,
      summary
    };
  }

  // ---------------------------------------------------------------------------
  // Routes
  // ---------------------------------------------------------------------------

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
          limit < 1 || limit > 100 ||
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

        if (req.query.payment_status !== undefined) {
          if (!paymentStatuses.has(req.query.payment_status)) {
            return res.status(400).json({
              error: 'Invalid payment_status filter'
            });
          }

          addFilter('payment_status = ?', req.query.payment_status);
        }

        if (req.query.management_model !== undefined) {
          if (!managementModels.has(req.query.management_model)) {
            return res.status(400).json({
              error: 'Invalid management_model filter'
            });
          }

          addFilter('management_model = ?', req.query.management_model);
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
          const searchColumns = [
            'full_name',
            'email',
            'primary_platform',
            'niche',
            'location',
            'account_manager',
            'tags',
            'invoice_number'
          ];

          const placeholders = searchColumns.map(column => {
            values.push(pattern);
            return `COALESCE(${column}, '') ILIKE $${values.length}`;
          });

          conditions.push(`(${placeholders.join(' OR ')})`);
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
    '/api/influencers/summary',
    requireDatabase,
    requireAuth,
    requirePermission('influencers.view'),
    async (req, res, next) => {
      try {
        const summary = await buildSummary();
        return res.json({ summary });
      } catch (error) {
        return next(error);
      }
    }
  );

  app.get(
    '/api/influencers/export',
    requireDatabase,
    requireAuth,
    requirePermission('influencers.view'),
    async (req, res, next) => {
      try {
        const result = await pool.query(
          `SELECT ${influencerColumns}
           FROM influencers
           ORDER BY full_name ASC, influencer_id ASC`
        );

        return res.json({
          influencers: result.rows,
          count: result.rows.length,
          exported_at: new Date().toISOString()
        });
      } catch (error) {
        return next(error);
      }
    }
  );

  app.post(
    '/api/influencers/import/preview',
    requireDatabase,
    requireAuth,
    requirePermission('influencers.create'),
    async (req, res, next) => {
      try {
        const body = req.body && typeof req.body === 'object' ? req.body : {};
        const mode = parseImportMode(body.mode);
        const preview = await prepareImport(body, mode);
        return res.json({ preview });
      } catch (error) {
        if (error.statusCode === 400) {
          return res.status(400).json({ error: error.message });
        }
        return next(error);
      }
    }
  );

  app.post(
    '/api/influencers/import/commit',
    requireDatabase,
    requireAuth,
    requirePermission('influencers.create'),
    async (req, res, next) => {
      const client = await pool.connect();
      try {
        const body = req.body && typeof req.body === 'object' ? req.body : {};
        const mode = parseImportMode(body.mode);
        const prepared = await prepareImport(body, mode);

        const importable = prepared.rows.filter(
          row => row.action === 'create' || row.action === 'update'
        );

        if (!importable.length) {
          return res.status(400).json({
            error: prepared.summary.error
              ? 'No rows can be imported. Fix the row errors and preview again.'
              : 'Nothing to import: every row was skipped.'
          });
        }

        await client.query('BEGIN');

        let createdCount = 0;
        let updatedCount = 0;
        let skippedCount = prepared.summary.skip;

        for (const row of prepared.rows) {
          if (row.action === 'create') {
            const fields = Object.keys(row.values);
            const values = fields.map(field => row.values[field]);

            try {
              await client.query(
                `INSERT INTO influencers (${fields.join(', ')})
                 VALUES (${fields.map((_, index) => `$${index + 1}`).join(', ')})`,
                values
              );
            } catch (error) {
              throw badInput(`Row ${row.rowNumber} could not be created: ${error.message}`);
            }

            createdCount += 1;
            continue;
          }

          if (row.action === 'update') {
            const fields = Object.keys(row.values);
            if (!fields.length) {
              skippedCount += 1;
              continue;
            }

            const values = fields.map(field => row.values[field]);
            const assignments = fields.map(
              (field, index) => `${field} = $${index + 1}`
            );
            assignments.push('updated_at = NOW()');
            values.push(row.matchedId);

            try {
              await client.query(
                `UPDATE influencers
                 SET ${assignments.join(', ')}
                 WHERE influencer_id = $${values.length}`,
                values
              );
            } catch (error) {
              throw badInput(`Row ${row.rowNumber} could not be updated: ${error.message}`);
            }

            updatedCount += 1;
          }
        }

        const errorDetails = prepared.rows
          .filter(row => row.action === 'error')
          .slice(0, 100)
          .map(row => ({ rowNumber: row.rowNumber, errors: row.errors }));

        const historyResult = await client.query(
          `INSERT INTO influencer_import_history
             (actor_user_id, source, source_ref, mode, total_rows,
              created_count, updated_count, skipped_count, error_count, error_details)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb)
           RETURNING import_id, created_at`,
          [
            req.user.user_id,
            prepared.source,
            prepared.source_ref,
            mode,
            prepared.summary.total,
            createdCount,
            updatedCount,
            skippedCount,
            prepared.summary.error,
            JSON.stringify(errorDetails)
          ]
        );

        await client.query('COMMIT');

        await writeAudit({
          actorUserId: req.user.user_id,
          action: 'influencers_imported',
          entityType: 'influencer',
          entityId: String(historyResult.rows[0].import_id),
          details: {
            source: prepared.source,
            mode,
            total_rows: prepared.summary.total,
            created_count: createdCount,
            updated_count: updatedCount,
            skipped_count: skippedCount,
            error_count: prepared.summary.error
          },
          requestId: req.requestId,
          ipAddress: req.ip
        });

        return res.json({
          result: {
            import_id: historyResult.rows[0].import_id,
            created_at: historyResult.rows[0].created_at,
            source: prepared.source,
            source_ref: prepared.source_ref,
            mode,
            total_rows: prepared.summary.total,
            created_count: createdCount,
            updated_count: updatedCount,
            skipped_count: skippedCount,
            error_count: prepared.summary.error,
            errors: errorDetails
          }
        });
      } catch (error) {
        try {
          await client.query('ROLLBACK');
        } catch {
          // Ignore rollback failures.
        }

        if (error.statusCode === 400) {
          return res.status(400).json({ error: error.message });
        }
        return next(error);
      } finally {
        client.release();
      }
    }
  );

  app.get(
    '/api/influencers/import/history',
    requireDatabase,
    requireAuth,
    requirePermission('influencers.view'),
    async (req, res, next) => {
      try {
        const rawLimit = req.query.limit ?? '20';
        if (!/^\d+$/.test(String(rawLimit))) {
          return res.status(400).json({ error: 'limit must be a positive integer' });
        }
        const limit = Math.min(Math.max(Number(rawLimit), 1), 50);

        const result = await pool.query(
          `SELECT h.import_id, h.actor_user_id, u.full_name AS actor_name,
                  h.source, h.source_ref, h.mode, h.total_rows,
                  h.created_count, h.updated_count, h.skipped_count,
                  h.error_count, h.error_details, h.created_at
           FROM influencer_import_history h
           LEFT JOIN app_users u ON u.user_id = h.actor_user_id
           ORDER BY h.created_at DESC, h.import_id DESC
           LIMIT $1`,
          [limit]
        );

        return res.json({ history: result.rows });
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

        const prepared = prepareFields(body);
        const fields = Object.keys(prepared);
        const values = fields.map(field => prepared[field]);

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

        const prepared = prepareFields(body);
        const fields = Object.keys(prepared);

        if (!fields.length) {
          return res.status(400).json({
            error: 'Provide at least one valid field to update'
          });
        }

        const values = fields.map(field => prepared[field]);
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
