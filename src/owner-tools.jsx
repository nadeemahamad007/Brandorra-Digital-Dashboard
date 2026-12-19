import { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  CalendarClock,
  CheckCircle2,
  CircleAlert,
  Clock3,
  Eye,
  IndianRupee,
  KeyRound,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Tag,
  X
} from 'lucide-react';
import {
  getOwnerToolSubscriptions,
  createOwnerToolSubscription,
  updateOwnerToolSubscription,
  archiveOwnerToolSubscription,
  restoreOwnerToolSubscription,
  renewOwnerToolSubscription,
  cancelOwnerToolSubscription,
  getOwnerToolSubscriptionHistory
} from './services/api';

export const TABS = [
  'Overview',
  'All Tools',
  'Renewals & Alerts'
];

const CATEGORIES = [
  'Design', 'AI', 'Hosting', 'Domain', 'Marketing', 'HR', 'Communication', 'Other'
];
const STATUSES = ['active', 'trial', 'paused', 'expired', 'cancelled'];
const BILLING_CYCLES = [
  ['monthly', 'Monthly'],
  ['quarterly', 'Quarterly'],
  ['half_yearly', 'Half-yearly'],
  ['yearly', 'Yearly'],
  ['one_time', 'One-time']
];
const REMINDER_CHANNELS = [
  ['in_app', 'In-app'],
  ['email', 'Email'],
  ['whatsapp', 'WhatsApp']
];
const TONES = {
  active: 'success',
  trial: 'info',
  paused: 'warn',
  expired: 'danger',
  cancelled: 'muted'
};

const titleCase = (value) => String(value || '')
  .replaceAll('_', ' ')
  .replace(/\b\w/g, (letter) => letter.toUpperCase());

const todayStr = () => new Date().toISOString().slice(0, 10);

const money = (value, currency = 'INR', compact = false) => {
  const amount = Number(value) || 0;
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: currency || 'INR',
      maximumFractionDigits: compact ? 0 : 2,
      minimumFractionDigits: compact ? 0 : (Number.isInteger(amount) ? 0 : 2)
    }).format(amount);
  } catch {
    return `${currency || 'INR'} ${amount.toFixed(compact ? 0 : 2)}`;
  }
};

const shortDate = (value) => {
  if (!value) return '-';
  const text = String(value).slice(0, 10);
  const date = new Date(`${text}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return text;
  return date.toLocaleDateString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC'
  });
};

const dateTime = (value) => {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });
};

const daysUntil = (dateStr) => {
  if (!dateStr) return null;
  const date = new Date(`${String(dateStr).slice(0, 10)}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return null;
  const today = new Date(`${todayStr()}T00:00:00.000Z`);
  return Math.round((date.getTime() - today.getTime()) / 86400000);
};

const addCycle = (dateStr, cycle) => {
  if (cycle === 'one_time') return null;
  const base = dateStr
    ? new Date(`${String(dateStr).slice(0, 10)}T00:00:00.000Z`)
    : new Date(`${todayStr()}T00:00:00.000Z`);
  const next = new Date(base.getTime());
  if (cycle === 'quarterly') next.setUTCMonth(next.getUTCMonth() + 3);
  else if (cycle === 'half_yearly') next.setUTCMonth(next.getUTCMonth() + 6);
  else if (cycle === 'yearly') next.setUTCFullYear(next.getUTCFullYear() + 1);
  else next.setUTCMonth(next.getUTCMonth() + 1);
  return next.toISOString().slice(0, 10);
};

const nextRenewalFor = (record) => {
  let candidate = record.next_renewal_date || todayStr();
  candidate = addCycle(candidate, record.billing_cycle);
  let guard = 0;
  while (candidate && candidate < todayStr() && guard < 24) {
    candidate = addCycle(candidate, record.billing_cycle);
    guard += 1;
  }
  return candidate || '';
};

const monthlyEquivalent = (record) => {
  const amount = Number(record.amount) || 0;
  if (record.billing_cycle === 'quarterly') return amount / 3;
  if (record.billing_cycle === 'half_yearly') return amount / 6;
  if (record.billing_cycle === 'yearly') return amount / 12;
  if (record.billing_cycle === 'one_time') return 0;
  return amount;
};

const emptyDraft = () => ({
  name: '',
  category: 'Other',
  vendor: '',
  plan_name: '',
  status: 'active',
  start_date: '',
  next_renewal_date: '',
  billing_cycle: 'monthly',
  amount: '',
  currency: 'INR',
  auto_renew: true,
  auto_renew_confirmed: false,
  reminder_days: 7,
  reminder_channels: ['in_app'],
  renewal_owner: '',
  cancellation_notes: '',
  cancellation_steps: ''
});

const draftFromRecord = (record) => {
  const base = emptyDraft();
  for (const key of Object.keys(base)) {
    const value = record[key];
    if (key === 'reminder_channels') {
      base[key] = Array.isArray(value) && value.length ? value : ['in_app'];
    } else if (['auto_renew', 'auto_renew_confirmed'].includes(key)) {
      base[key] = Boolean(value);
    } else if (['start_date', 'next_renewal_date'].includes(key)) {
      base[key] = value ? String(value).slice(0, 10) : '';
    } else if (key === 'reminder_days') {
      base[key] = value ? Number(value) : 7;
    } else {
      base[key] = value === null || value === undefined ? '' : String(value);
    }
  }
  return base;
};

function Pill({ value }) {
  return (
    <span className={`owner-pill ${TONES[value] || 'muted'}`}>
      {titleCase(value || '-')}
    </span>
  );
}

function Kpi({ label, value, hint, icon }) {
  return (
    <div className="owner-kpi">
      <small>{label}</small>
      <b>{value}</b>
      {hint && <em>{hint}</em>}
      {icon && <span className="owner-kpi-icon">{icon}</span>}
    </div>
  );
}

function Panel({ title, desc, icon, actions, children }) {
  return (
    <section className="owner-panel">
      <header className="owner-panel-head">
        <div className="owner-panel-title">
          {icon && <span className="owner-panel-icon">{icon}</span>}
          <div>
            <h3>{title}</h3>
            {desc && <p>{desc}</p>}
          </div>
        </div>
        {actions && <div className="owner-panel-actions">{actions}</div>}
      </header>
      <div className="owner-panel-body">{children}</div>
    </section>
  );
}

function Modal({ title, onClose, children, footer }) {
  return (
    <div className="owner-tools-modal-backdrop" onClick={onClose}>
      <div className="owner-tools-modal" onClick={(event) => event.stopPropagation()}>
        <div className="owner-editor-head">
          <h3>{title}</h3>
          <button type="button" className="owner-icon-btn" onClick={onClose} aria-label="Close">
            <X size={14} />
          </button>
        </div>
        {children}
        <div className="owner-editor-actions">{footer}</div>
      </div>
    </div>
  );
}

export function OwnerTools({ authToken, toast, tab = 'Overview', onTabChange }) {
  const [records, setRecords] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const [draft, setDraft] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [showArchived, setShowArchived] = useState(false);

  const [selectedId, setSelectedId] = useState(null);
  const [history, setHistory] = useState({ history: [] });
  const [historyLoading, setHistoryLoading] = useState(false);

  const [renewTool, setRenewTool] = useState(null);
  const [renewForm, setRenewForm] = useState({ amount: '', next_renewal_date: '', note: '' });
  const [cancelTool, setCancelTool] = useState(null);
  const [cancelForm, setCancelForm] = useState({
    note: '', cancellation_steps: '', archive: false
  });

  const load = async () => {
    if (!authToken) return;
    setLoading(true);
    setError('');
    try {
      const result = await getOwnerToolSubscriptions(
        authToken,
        showArchived ? { includeArchived: 1 } : {}
      );
      setRecords(result.records || []);
      setSummary(result.summary || null);
    } catch (caught) {
      setError(caught.message || 'Unable to load tool subscriptions.');
    } finally {
      setLoading(false);
    }
  };

  const loadHistory = async (toolId) => {
    if (!toolId) return;
    setHistoryLoading(true);
    try {
      const result = await getOwnerToolSubscriptionHistory(authToken, toolId);
      setHistory({ history: result.history || [] });
    } catch (caught) {
      toast(caught.message || 'Unable to load tool history.');
    } finally {
      setHistoryLoading(false);
    }
  };

  const reload = async () => {
    await load();
    if (selectedId) await loadHistory(selectedId);
  };

  useEffect(() => {
    load();
  }, [authToken, showArchived]);

  const activeRecords = useMemo(
    () => records.filter((record) => !record.archived_at),
    [records]
  );

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return records.filter((record) => {
      if (categoryFilter !== 'All' && record.category !== categoryFilter) return false;
      if (statusFilter !== 'All' && record.status !== statusFilter) return false;
      if (!term) return true;
      const haystack = [
        record.name, record.vendor, record.plan_name, record.category,
        record.renewal_owner, record.cancellation_notes
      ].join(' ').toLowerCase();
      return haystack.includes(term);
    });
  }, [records, search, categoryFilter, statusFilter]);

  const selected = useMemo(
    () => records.find((record) => record.tool_id === selectedId) || null,
    [records, selectedId]
  );

  const renewalBuckets = useMemo(() => {
    const withDays = records
      .filter((record) => !record.archived_at &&
        ['active', 'trial', 'paused'].includes(record.status) &&
        record.next_renewal_date)
      .map((record) => ({ ...record, days: daysUntil(record.next_renewal_date) }))
      .filter((record) => record.days !== null && record.days >= 0)
      .sort((a, b) => a.days - b.days);
    return {
      all: withDays,
      in30: withDays.filter((record) => record.days <= 30),
      in60: withDays.filter((record) => record.days > 30 && record.days <= 60),
      in90: withDays.filter((record) => record.days > 60 && record.days <= 90)
    };
  }, [records]);

  const overdueRecords = useMemo(() => records.filter((record) => {
    if (record.archived_at) return false;
    if (record.status === 'expired') return true;
    if (!['active', 'trial'].includes(record.status)) return false;
    const days = daysUntil(record.next_renewal_date);
    return days !== null && days < 0;
  }), [records]);

  const trialAlerts = useMemo(() => records.filter((record) => {
    if (record.archived_at || record.status !== 'trial') return false;
    const days = daysUntil(record.next_renewal_date);
    const lead = Math.max(Number(record.reminder_days) || 7, 7);
    return days !== null && days >= 0 && days <= lead;
  }), [records]);

  const unconfirmedRecords = useMemo(() => records.filter((record) =>
    !record.archived_at &&
    ['active', 'trial'].includes(record.status) &&
    !record.auto_renew_confirmed
  ), [records]);

  const cancelledRecords = useMemo(() => activeRecords.filter((record) =>
    record.status === 'cancelled'
  ), [activeRecords]);

  const startAdd = () => {
    setEditingId(null);
    setDraft(emptyDraft());
    if (onTabChange) onTabChange('All Tools');
  };

  const startEdit = (record) => {
    setEditingId(record.tool_id);
    setDraft(draftFromRecord(record));
    if (onTabChange) onTabChange('All Tools');
  };

  const openDetail = (toolId) => {
    setSelectedId(toolId);
    loadHistory(toolId);
  };

  const saveDraft = async () => {
    if (!draft || !draft.name.trim()) {
      toast('Tool name is required.');
      return;
    }

    const payload = {
      name: draft.name.trim(),
      category: draft.category,
      vendor: draft.vendor.trim() || null,
      plan_name: draft.plan_name.trim() || null,
      status: draft.status,
      start_date: draft.start_date || null,
      next_renewal_date: draft.next_renewal_date || null,
      billing_cycle: draft.billing_cycle,
      amount: draft.amount === '' ? 0 : Number(draft.amount),
      currency: (draft.currency || 'INR').toUpperCase(),
      auto_renew: Boolean(draft.auto_renew),
      auto_renew_confirmed: Boolean(draft.auto_renew_confirmed),
      reminder_days: Number(draft.reminder_days),
      reminder_channels: draft.reminder_channels.length
        ? draft.reminder_channels
        : ['in_app'],
      renewal_owner: draft.renewal_owner.trim() || null,
      cancellation_notes: draft.cancellation_notes.trim() || null,
      cancellation_steps: draft.cancellation_steps.trim() || null
    };

    setBusy(true);
    try {
      if (editingId) {
        await updateOwnerToolSubscription(authToken, editingId, payload);
        toast('Tool subscription updated.');
      } else {
        await createOwnerToolSubscription(authToken, payload);
        toast('Tool subscription added.');
      }
      setDraft(null);
      setEditingId(null);
      await reload();
    } catch (caught) {
      toast(caught.message || 'Unable to save tool subscription.');
    } finally {
      setBusy(false);
    }
  };

  const archiveTool = async (record) => {
    if (!window.confirm(`Archive "${record.name}"? It will be hidden from active spend and renewals, but its history is kept.`)) return;
    setBusy(true);
    try {
      await archiveOwnerToolSubscription(authToken, record.tool_id);
      toast('Tool subscription archived. History retained.');
      if (selectedId === record.tool_id) setSelectedId(null);
      await load();
    } catch (caught) {
      toast(caught.message || 'Unable to archive tool subscription.');
    } finally {
      setBusy(false);
    }
  };

  const restoreTool = async (record) => {
    setBusy(true);
    try {
      await restoreOwnerToolSubscription(authToken, record.tool_id);
      toast('Tool subscription restored.');
      await reload();
    } catch (caught) {
      toast(caught.message || 'Unable to restore tool subscription.');
    } finally {
      setBusy(false);
    }
  };

  const openRenew = (record) => {
    setRenewTool(record);
    setRenewForm({
      amount: record.amount ?? '',
      next_renewal_date: nextRenewalFor(record),
      note: ''
    });
  };

  const confirmRenew = async () => {
    if (!renewTool) return;
    setBusy(true);
    try {
      await renewOwnerToolSubscription(authToken, renewTool.tool_id, {
        new_amount: renewForm.amount === '' ? null : Number(renewForm.amount),
        new_renewal_date: renewForm.next_renewal_date || null,
        note: renewForm.note.trim() || null,
        auto_renew_confirmed: true
      });
      toast(`${renewTool.name} renewed and logged.`);
      setRenewTool(null);
      await reload();
    } catch (caught) {
      toast(caught.message || 'Unable to renew tool subscription.');
    } finally {
      setBusy(false);
    }
  };

  const openCancel = (record) => {
    setCancelTool(record);
    setCancelForm({
      note: '',
      cancellation_steps: record.cancellation_steps || '',
      archive: false
    });
  };

  const confirmCancel = async () => {
    if (!cancelTool) return;
    setBusy(true);
    try {
      await cancelOwnerToolSubscription(authToken, cancelTool.tool_id, {
        note: cancelForm.note.trim() || null,
        cancellation_steps: cancelForm.cancellation_steps.trim() || null,
        archive: Boolean(cancelForm.archive)
      });
      toast(`${cancelTool.name} marked cancelled and logged.`);
      if (cancelForm.archive && selectedId === cancelTool.tool_id && !showArchived) {
        setSelectedId(null);
      }
      setCancelTool(null);
      await reload();
    } catch (caught) {
      toast(caught.message || 'Unable to cancel tool subscription.');
    } finally {
      setBusy(false);
    }
  };

  const renderAlertsPanel = () => (
    <Panel
      title="Alert center"
      desc="Expired/overdue items, trial endings and renewals needing confirmation."
      icon={<CircleAlert size={17} />}
    >
      {overdueRecords.length === 0 && trialAlerts.length === 0 &&
        unconfirmedRecords.length === 0 ? (
        <div className="owner-empty">
          <CheckCircle2 size={20} />
          <b>All clear</b>
          <span>No expired, overdue, trial-ending or unconfirmed subscriptions need attention.</span>
        </div>
      ) : (
        <div className="owner-tools-detail-grid">
          {overdueRecords.length > 0 && (
            <div className="owner-tools-card">
              <h4><CircleAlert size={14} /> Expired / overdue ({overdueRecords.length})</h4>
              <div className="owner-tools-list">
                {overdueRecords.map((record) => (
                  <div className="owner-tools-item overdue" key={record.tool_id}>
                    <div>
                      <b>{record.name}</b>
                      <small>
                        {record.status === 'expired' ? 'Expired' : `${Math.abs(daysUntil(record.next_renewal_date))} day(s) overdue`}
                        {' · '}{shortDate(record.next_renewal_date)}{' · '}{money(record.amount, record.currency)}
                      </small>
                    </div>
                    <div className="owner-tools-inline">
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => openRenew(record)} disabled={busy}>Renew</button>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => openCancel(record)} disabled={busy}>Cancel</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {trialAlerts.length > 0 && (
            <div className="owner-tools-card">
              <h4><Clock3 size={14} /> Trials ending soon ({trialAlerts.length})</h4>
              <div className="owner-tools-list">
                {trialAlerts.map((record) => (
                  <div className="owner-tools-item" key={record.tool_id}>
                    <div>
                      <b>{record.name}</b>
                      <small>Trial ends {shortDate(record.next_renewal_date)} ({daysUntil(record.next_renewal_date)} day(s) left)</small>
                    </div>
                    <div className="owner-tools-inline">
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => openRenew(record)} disabled={busy}>Convert / Renew</button>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => openCancel(record)} disabled={busy}>Cancel trial</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {unconfirmedRecords.length > 0 && (
            <div className="owner-tools-card">
              <h4><CalendarClock size={14} /> Auto-renew not confirmed ({unconfirmedRecords.length})</h4>
              <div className="owner-tools-list">
                {unconfirmedRecords.map((record) => (
                  <div className="owner-tools-item" key={record.tool_id}>
                    <div>
                      <b>{record.name}</b>
                      <small>Next renewal {shortDate(record.next_renewal_date)} · Auto-renew {record.auto_renew ? 'ON' : 'OFF'}</small>
                    </div>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => openRenew(record)} disabled={busy}>
                      Confirm renewal
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </Panel>
  );

  const renderOverview = () => {
    const s = summary || {};
    const breakdown = s.categoryBreakdown || [];
    const maxMonthly = breakdown[0]?.monthly || 1;
    const calendarRows = renewalBuckets.all.slice(0, 8);

    return (
      <>
        <div className="owner-kpis">
          <Kpi label="Monthly spend" value={money(s.monthlySpend, 'INR', true)} hint="Active + trial tools (monthly equivalent)" icon={<IndianRupee size={16} />} />
          <Kpi label="Yearly total" value={money(s.yearlySpend, 'INR', true)} hint="Projected annual run-rate" icon={<CalendarClock size={16} />} />
          <Kpi label="Active tools" value={`${s.activeCount || 0}${s.trialCount ? ` + ${s.trialCount} trial` : ''}`} hint={`${s.pausedCount || 0} paused · ${s.archivedCount || 0} archived`} icon={<KeyRound size={16} />} />
          <Kpi label="Due in 30 days" value={s.dueIn30 || 0} hint={`${s.dueIn60 || 0} in 60 days · ${s.dueIn90 || 0} in 90 days`} icon={<CalendarClock size={16} />} />
          <Kpi label="Expired / overdue" value={s.expiredCount || 0} hint={s.expiredCount ? 'Needs immediate action' : 'Nothing overdue'} icon={<CircleAlert size={16} />} />
          <Kpi label="Trial ending" value={s.trialEndingSoonCount || 0} hint="Within reminder lead time" icon={<Clock3 size={16} />} />
        </div>

        <div className="owner-grid-2">
          <Panel
            title="Spend by category"
            desc="Monthly equivalent of active and trial tools, with projected yearly value."
            icon={<Tag size={17} />}
          >
            {breakdown.length === 0 ? (
              <div className="owner-empty">
                <b>No spend recorded yet</b>
                <span>Add company tools to see category-wise spend.</span>
                <button type="button" className="btn btn-primary btn-sm" onClick={startAdd}>
                  <Plus size={13} /> Add tool
                </button>
              </div>
            ) : (
              <div className="owner-source-list">
                {breakdown.map((item) => (
                  <div className="owner-source-row" key={item.category}>
                    <div>
                      <b>{item.category}</b>
                      <small>{item.count} tool{item.count === 1 ? '' : 's'} · {money(item.yearly, 'INR', true)}/yr</small>
                    </div>
                    <div className="owner-source-bar">
                      <span style={{ width: `${Math.max(4, Math.round((item.monthly / maxMonthly) * 100))}%` }} />
                    </div>
                    <strong>{money(item.monthly, 'INR', true)}</strong>
                  </div>
                ))}
                <div className="owner-muted">
                  Yearly breakdown: {breakdown.map((item) => `${item.category} ${money(item.yearly, 'INR', true)}`).join(' · ')}
                </div>
              </div>
            )}
          </Panel>

          <Panel
            title="Renewal calendar"
            desc="Upcoming renewals in the next 90 days. Red items are overdue or expired."
            icon={<CalendarClock size={17} />}
            actions={
              <button type="button" className="btn btn-outline btn-sm" onClick={() => onTabChange?.('Renewals & Alerts')}>
                Open calendar
              </button>
            }
          >
            <div className="owner-tools-calendar-stats">
              <div><small>Next 30 days</small><b>{s.dueIn30 || 0}</b></div>
              <div><small>31-60 days</small><b>{s.dueIn60 || 0}</b></div>
              <div><small>61-90 days</small><b>{s.dueIn90 || 0}</b></div>
              <div className={s.expiredCount ? 'overdue' : ''}><small>Overdue / expired</small><b>{s.expiredCount || 0}</b></div>
            </div>
            {calendarRows.length === 0 && overdueRecords.length === 0 ? (
              <div className="owner-empty">
                <b>No upcoming renewals</b>
                <span>Add next renewal dates to tools so reminders and the calendar stay populated.</span>
              </div>
            ) : (
              <div className="owner-tools-list">
                {overdueRecords.slice(0, 4).map((record) => (
                  <div className="owner-tools-item overdue" key={`overdue-${record.tool_id}`}>
                    <div>
                      <b>{record.name}</b>
                      <small>{record.status === 'expired' ? 'Expired' : 'Overdue'} · {shortDate(record.next_renewal_date)} · {money(record.amount, record.currency)}</small>
                    </div>
                    <div className="owner-tools-inline">
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => openRenew(record)} disabled={busy}>Renew</button>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => openCancel(record)} disabled={busy}>Cancel</button>
                    </div>
                  </div>
                ))}
                {calendarRows.map((record) => (
                  <div className="owner-tools-item" key={record.tool_id}>
                    <div>
                      <b>{record.name}</b>
                      <small>{shortDate(record.next_renewal_date)} · {record.days === 0 ? 'Due today' : `${record.days} day(s) left`} · {money(record.amount, record.currency)}</small>
                    </div>
                    <Pill value={record.status} />
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>

        {renderAlertsPanel()}
      </>
    );
  };

  const renderRenewalBucket = (title, rows, emptyText) => (
    <div className="owner-tools-card">
      <h4><CalendarClock size={14} /> {title} ({rows.length})</h4>
      {rows.length === 0 ? (
        <span className="owner-muted">{emptyText}</span>
      ) : (
        <div className="owner-tools-list">
          {rows.map((record) => (
            <div className="owner-tools-item" key={record.tool_id}>
              <div>
                <b>{record.name}</b>
                <small>
                  {shortDate(record.next_renewal_date)} · {record.days === 0 ? 'Due today' : `${record.days} day(s)`} · {money(record.amount, record.currency)} / {titleCase(record.billing_cycle)}
                </small>
                <small>Owner: {record.renewal_owner || 'Unassigned'} · Reminder: {record.reminder_days} days before via {(record.reminder_channels || []).map(titleCase).join(', ')}</small>
              </div>
              <div className="owner-tools-inline">
                <button type="button" className="btn btn-primary btn-sm" onClick={() => openRenew(record)} disabled={busy}>Renew</button>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => openCancel(record)} disabled={busy}>Cancel</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const renderRenewals = () => {
    const s = summary || {};
    return (
      <>
        <div className="owner-kpis">
          <Kpi label="Due in 30 days" value={s.dueIn30 || 0} hint="Active, trial and paused tools" icon={<CalendarClock size={16} />} />
          <Kpi label="Due in 60 days" value={s.dueIn60 || 0} hint="Next 31-60 day window" icon={<CalendarClock size={16} />} />
          <Kpi label="Due in 90 days" value={s.dueIn90 || 0} hint="Next 61-90 day window" icon={<CalendarClock size={16} />} />
          <Kpi label="Expired / overdue" value={s.expiredCount || 0} hint="Red items need action" icon={<CircleAlert size={16} />} />
        </div>

        {overdueRecords.length > 0 && (
          <Panel
            title="Expired / overdue — action required"
            desc="These tools are expired or past their next renewal date."
            icon={<CircleAlert size={17} />}
          >
            <div className="owner-tools-list">
              {overdueRecords.map((record) => (
                <div className="owner-tools-item overdue" key={record.tool_id}>
                  <div>
                    <b>{record.name} <Pill value={record.status} /></b>
                    <small>
                      Next renewal {shortDate(record.next_renewal_date)}
                      {record.status !== 'expired' ? ` · ${Math.abs(daysUntil(record.next_renewal_date))} day(s) overdue` : ''}
                      {' · '}{money(record.amount, record.currency)} / {titleCase(record.billing_cycle)}
                    </small>
                  </div>
                  <div className="owner-tools-inline">
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => openRenew(record)} disabled={busy}>Renew</button>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => openCancel(record)} disabled={busy}>Cancel</button>
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        )}

        <div className="owner-tools-grid-3">
          {renderRenewalBucket('Next 30 days', renewalBuckets.in30, 'No renewals in the next 30 days.')}
          {renderRenewalBucket('31-60 days', renewalBuckets.in60, 'No renewals in 31-60 days.')}
          {renderRenewalBucket('61-90 days', renewalBuckets.in90, 'No renewals in 61-90 days.')}
        </div>

        {trialAlerts.length > 0 && (
          <Panel title="Trial ending alerts" desc="Trials ending within their reminder lead time." icon={<Clock3 size={17} />}>
            <div className="owner-tools-list">
              {trialAlerts.map((record) => (
                <div className="owner-tools-item" key={record.tool_id}>
                  <div>
                    <b>{record.name} <Pill value="trial" /></b>
                    <small>Trial ends {shortDate(record.next_renewal_date)} · {daysUntil(record.next_renewal_date)} day(s) left · Renewal owner: {record.renewal_owner || 'Unassigned'}</small>
                  </div>
                  <div className="owner-tools-inline">
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => openRenew(record)} disabled={busy}>Convert / Renew</button>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => openCancel(record)} disabled={busy}>Cancel trial</button>
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        )}

        {cancelledRecords.length > 0 && (
          <Panel title="Cancelled subscriptions" desc="Cancellation notes and steps are kept for future reference." icon={<Archive size={17} />}>
            <div className="owner-tools-list">
              {cancelledRecords.map((record) => (
                <div className="owner-tools-item" key={record.tool_id}>
                  <div>
                    <b>{record.name} <Pill value="cancelled" /></b>
                    <small>Notes: {record.cancellation_notes || 'Not recorded'}</small>
                    <small>Steps: {record.cancellation_steps || 'Not recorded'}</small>
                  </div>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => startEdit(record)} disabled={busy}>Edit notes</button>
                </div>
              ))}
            </div>
          </Panel>
        )}

        {overdueRecords.length === 0 && trialAlerts.length === 0 && cancelledRecords.length === 0 && renewalBuckets.all.length === 0 && (
          <div className="owner-empty">
            <CalendarClock size={20} />
            <b>No renewals scheduled</b>
            <span>Add tools with a next renewal date to populate the 30/60/90 day calendar.</span>
          </div>
        )}
      </>
    );
  };

  const renderAllTools = () => (
    <>
      {draft && renderDraftEditor()}

      <Panel
        title="All tool subscriptions"
        desc="Company-paid tools only (Brandorra's own subscriptions). Client retainers and subscriptions live in Clients & Retainers."
        icon={<KeyRound size={17} />}
        actions={
          <>
            <button type="button" className="btn btn-primary btn-sm" onClick={startAdd} disabled={Boolean(draft) || busy}>
              <Plus size={13} /> Add tool
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={load} disabled={loading || busy}>
              <RefreshCw size={13} /> Refresh
            </button>
          </>
        }
      >
        <div className="owner-tools-toolbar">
          <div className="owner-search">
            <Search size={14} />
            <input
              placeholder="Search tool, vendor, plan, renewal owner..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}>
            <option value="All">All categories</option>
            {CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
          </select>
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="All">All statuses</option>
            {STATUSES.map((status) => <option key={status} value={status}>{titleCase(status)}</option>)}
          </select>
          <label className="owner-check owner-tools-archived-toggle">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(event) => setShowArchived(event.target.checked)}
            />
            Show archived
          </label>
        </div>

        {loading ? (
          <div className="owner-empty">
            <RefreshCw size={18} /> Loading tool subscriptions...
          </div>
        ) : filtered.length === 0 ? (
          <div className="owner-empty">
            <KeyRound size={20} />
            <b>{records.length === 0 ? 'No tool subscriptions yet' : 'No tools match these filters'}</b>
            <span>
              {records.length === 0
                ? 'Add your first company tool to start tracking spend and renewals.'
                : 'Clear the search or filters to see more tools.'}
            </span>
            {records.length === 0 && (
              <button type="button" className="btn btn-primary btn-sm" onClick={startAdd}>
                <Plus size={13} /> Add tool
              </button>
            )}
          </div>
        ) : (
          <div className="owner-table-wrap">
            <table className="owner-table">
              <thead>
                <tr>
                  <th>Tool</th>
                  <th>Category</th>
                  <th>Status</th>
                  <th>Cost</th>
                  <th>Next renewal</th>
                  <th>Auto-renew</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((record) => {
                  const days = daysUntil(record.next_renewal_date);
                  const overdue = !record.archived_at && (
                    record.status === 'expired' ||
                    (['active', 'trial'].includes(record.status) && days !== null && days < 0)
                  );
                  return (
                    <tr key={record.tool_id} className={overdue ? 'owner-tools-row-overdue' : ''}>
                      <td>
                        <div className="owner-cell-main">
                          <b>{record.name} {record.archived_at && <span className="owner-pill muted">Archived</span>}</b>
                          <small>{record.vendor || 'No vendor'}{record.plan_name ? ` · ${record.plan_name}` : ''}</small>
                        </div>
                      </td>
                      <td>{record.category}</td>
                      <td><Pill value={record.status} /></td>
                      <td>
                        <div className="owner-cell-main">
                          <b>{money(record.amount, record.currency)}</b>
                          <small>{titleCase(record.billing_cycle)}{record.billing_cycle !== 'one_time' ? ` · ${money(monthlyEquivalent(record), record.currency, true)}/mo` : ''}</small>
                        </div>
                      </td>
                      <td>
                        <div className="owner-cell-main">
                          <b>{shortDate(record.next_renewal_date)}</b>
                          <small className={overdue ? 'owner-tools-overdue-text' : ''}>
                            {days === null ? 'No date set' : days < 0 ? `${Math.abs(days)} day(s) overdue` : days === 0 ? 'Due today' : `in ${days} day(s)`}
                          </small>
                        </div>
                      </td>
                      <td>
                        <div className="owner-cell-main">
                          <Pill value={record.auto_renew ? 'active' : 'paused'} />
                          <small>{record.auto_renew ? (record.auto_renew_confirmed ? 'Confirmed' : 'Not confirmed') : 'Auto-renew off'}</small>
                        </div>
                      </td>
                      <td>
                        <div className="owner-actions">
                          <button type="button" className="owner-icon-btn" title="Details & history" onClick={() => openDetail(record.tool_id)}>
                            <Eye size={13} />
                          </button>
                          {!record.archived_at && (
                            <>
                              <button type="button" className="owner-icon-btn" title="Edit" onClick={() => startEdit(record)} disabled={busy}>
                                <Pencil size={13} />
                              </button>
                              <button type="button" className="owner-icon-btn" title="Renew (approval prompt)" onClick={() => openRenew(record)} disabled={busy}>
                                <CalendarClock size={13} />
                              </button>
                              {record.status !== 'cancelled' && (
                                <button type="button" className="owner-icon-btn danger" title="Cancel subscription" onClick={() => openCancel(record)} disabled={busy}>
                                  <CircleAlert size={13} />
                                </button>
                              )}
                              <button type="button" className="owner-icon-btn danger" title="Archive (keeps history)" onClick={() => archiveTool(record)} disabled={busy}>
                                <Archive size={13} />
                              </button>
                            </>
                          )}
                          {record.archived_at && (
                            <button type="button" className="owner-icon-btn" title="Restore from archive" onClick={() => restoreTool(record)} disabled={busy}>
                              <RotateCcw size={13} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {selected && renderDetail(selected)}
    </>
  );

  const renderDraftEditor = () => {
    if (!draft) return null;
    const set = (field, value) => setDraft((old) => ({ ...old, [field]: value }));
    const toggleChannel = (channel) => setDraft((old) => {
      const includes = old.reminder_channels.includes(channel);
      const next = includes
        ? old.reminder_channels.filter((item) => item !== channel)
        : [...old.reminder_channels, channel];
      return { ...old, reminder_channels: next.length ? next : ['in_app'] };
    });

    return (
      <div className="owner-editor">
        <div className="owner-editor-head">
          <b>{editingId ? `Edit tool — ${editingRecord?.name || ''}` : 'New tool subscription'}</b>
          <button
            type="button"
            className="owner-icon-btn"
            onClick={() => { setDraft(null); setEditingId(null); }}
            aria-label="Close editor"
          >
            <X size={14} />
          </button>
        </div>

        <div className="owner-form owner-tools-form">
          <div className="full owner-tools-form-section">Basic subscription</div>
          <label>Tool name *
            <input
              value={draft.name}
              onChange={(event) => set('name', event.target.value)}
              placeholder="e.g. Canva Pro, ChatGPT Team, Hostinger"
              autoFocus
            />
          </label>
          <label>Category
            <select value={draft.category} onChange={(event) => set('category', event.target.value)}>
              {CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
            </select>
          </label>
          <label>Vendor
            <input value={draft.vendor} onChange={(event) => set('vendor', event.target.value)} placeholder="e.g. Canva, OpenAI, GoDaddy" />
          </label>
          <label>Plan name
            <input value={draft.plan_name} onChange={(event) => set('plan_name', event.target.value)} placeholder="e.g. Pro Team Annual" />
          </label>
          <label>Status
            <select value={draft.status} onChange={(event) => set('status', event.target.value)}>
              {STATUSES.map((status) => <option key={status} value={status}>{titleCase(status)}</option>)}
            </select>
          </label>
          <label>Start date
            <input type="date" value={draft.start_date} onChange={(event) => set('start_date', event.target.value)} />
          </label>
          <label>Next renewal / expiry date
            <input type="date" value={draft.next_renewal_date} onChange={(event) => set('next_renewal_date', event.target.value)} />
          </label>
          <label>Billing cycle
            <select value={draft.billing_cycle} onChange={(event) => set('billing_cycle', event.target.value)}>
              {BILLING_CYCLES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label>Amount (per cycle)
            <input type="number" min="0" step="0.01" value={draft.amount} onChange={(event) => set('amount', event.target.value)} placeholder="e.g. 4999" />
          </label>
          <label>Currency
            <input maxLength="3" value={draft.currency} onChange={(event) => set('currency', event.target.value.toUpperCase())} placeholder="INR" />
          </label>
          <label>Auto-renew enabled
            <select value={draft.auto_renew ? 'yes' : 'no'} onChange={(event) => set('auto_renew', event.target.value === 'yes')}>
              <option value="yes">Yes</option>
              <option value="no">No</option>
            </select>
          </label>
          <label>Auto-renew confirmed by owner
            <select value={draft.auto_renew_confirmed ? 'yes' : 'no'} onChange={(event) => set('auto_renew_confirmed', event.target.value === 'yes')}>
              <option value="no">No</option>
              <option value="yes">Yes</option>
            </select>
          </label>

          <div className="full owner-tools-form-section">Renewal reminders & cancellation notes</div>
          <label>Reminder lead time
            <select value={String(draft.reminder_days)} onChange={(event) => set('reminder_days', Number(event.target.value))}>
              <option value="7">7 days before</option>
              <option value="5">5 days before</option>
              <option value="3">3 days before</option>
            </select>
          </label>
          <label>Renewal owner
            <input value={draft.renewal_owner} onChange={(event) => set('renewal_owner', event.target.value)} placeholder="Who handles this renewal?" />
          </label>
          <div className="full owner-tools-field">
            <span className="owner-tools-field-label">Reminder channels (in-app, email, WhatsApp to Owner)</span>
            <div className="owner-tools-checks">
              {REMINDER_CHANNELS.map(([value, label]) => (
                <label className="owner-check" key={value}>
                  <input
                    type="checkbox"
                    checked={draft.reminder_channels.includes(value)}
                    onChange={() => toggleChannel(value)}
                  />
                  {label}
                </label>
              ))}
            </div>
          </div>
          <label className="full">Cancellation notes
            <textarea rows="2" value={draft.cancellation_notes} onChange={(event) => set('cancellation_notes', event.target.value)} placeholder="Cancellation terms, notice period, refund policy..." />
          </label>
          <label className="full">Cancellation steps
            <textarea rows="2" value={draft.cancellation_steps} onChange={(event) => set('cancellation_steps', event.target.value)} placeholder="Step-by-step process to cancel this subscription" />
          </label>

        </div>

        <div className="owner-editor-actions">
          <button type="button" className="btn btn-outline btn-sm" onClick={() => { setDraft(null); setEditingId(null); }}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={saveDraft} disabled={busy}>
            <Save size={13} /> {busy ? 'Saving...' : editingId ? 'Update tool' : 'Add tool'}
          </button>
        </div>
      </div>
    );
  };

  const renderDetail = (record) => {
    const days = daysUntil(record.next_renewal_date);
    const overdue = !record.archived_at && (
      record.status === 'expired' ||
      (['active', 'trial'].includes(record.status) && days !== null && days < 0)
    );

    return (
      <div className="owner-tools-detail">
        <div className="owner-tools-detail-head">
          <div>
            <div className="owner-tools-inline">
              <b className="owner-tools-detail-title">{record.name}</b>
              <Pill value={record.status} />
              {record.archived_at && <span className="owner-pill muted">Archived</span>}
              {overdue && <span className="owner-pill danger">{record.status === 'expired' ? 'Expired' : 'Overdue'}</span>}
            </div>
            <small className="owner-muted">
              {record.category} · {record.vendor || 'No vendor'} · {record.plan_name || 'No plan name'} · Next renewal {shortDate(record.next_renewal_date)}
            </small>
          </div>
          <div className="owner-tools-inline">
            {!record.archived_at && (
              <>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => openRenew(record)} disabled={busy}>
                  <CalendarClock size={13} /> Renew
                </button>
                {record.status !== 'cancelled' && (
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => openCancel(record)} disabled={busy}>
                    <CircleAlert size={13} /> Cancel
                  </button>
                )}
                <button type="button" className="btn btn-outline btn-sm" onClick={() => startEdit(record)} disabled={busy}>
                  <Pencil size={13} /> Edit
                </button>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => archiveTool(record)} disabled={busy}>
                  <Archive size={13} /> Archive
                </button>
              </>
            )}
            {record.archived_at && (
              <button type="button" className="btn btn-primary btn-sm" onClick={() => restoreTool(record)} disabled={busy}>
                <RotateCcw size={13} /> Restore
              </button>
            )}
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setSelectedId(null)}>
              <X size={13} /> Close
            </button>
          </div>
        </div>

        <div className="owner-tools-detail-grid">
          <div className="owner-tools-card">
            <h4><CalendarClock size={14} /> Renewal & plan</h4>
            <dl className="owner-tools-kv">
              <dt>Amount</dt><dd>{money(record.amount, record.currency)} / {titleCase(record.billing_cycle)}</dd>
              <dt>Monthly equivalent</dt><dd>{money(monthlyEquivalent(record), record.currency)}</dd>
              <dt>Started</dt><dd>{shortDate(record.start_date)}</dd>
              <dt>Next renewal</dt>
              <dd className={overdue ? 'owner-tools-overdue-text' : ''}>
                {shortDate(record.next_renewal_date)}
                {days !== null ? ` (${days < 0 ? `${Math.abs(days)} day(s) overdue` : days === 0 ? 'due today' : `in ${days} day(s)`})` : ''}
              </dd>
              <dt>Auto-renew</dt><dd>{record.auto_renew ? 'Enabled' : 'Disabled'} · {record.auto_renew_confirmed ? 'Confirmed by owner' : 'Not confirmed'}</dd>
              <dt>Reminder</dt><dd>{record.reminder_days} days before via {(record.reminder_channels || []).map(titleCase).join(', ') || '-'}</dd>
              <dt>Renewal owner</dt><dd>{record.renewal_owner || 'Unassigned'}</dd>
              <dt>Cancellation notes</dt><dd>{record.cancellation_notes || '-'}</dd>
              <dt>Cancellation steps</dt><dd>{record.cancellation_steps || '-'}</dd>
            </dl>

            <span className="owner-tools-field-label">Renewal history</span>
            {historyLoading ? (
              <span className="owner-muted">Loading history...</span>
            ) : history.history.length === 0 ? (
              <span className="owner-muted">No renewal history yet.</span>
            ) : (
              <div className="owner-tools-list">
                {history.history.slice(0, 15).map((item) => (
                  <div className="owner-tools-item" key={item.history_id}>
                    <div>
                      <b>{titleCase(item.event_type)}</b>
                      <small>
                        {item.old_amount !== null || item.new_amount !== null
                          ? `Amount ${money(item.old_amount ?? 0)} -> ${money(item.new_amount ?? 0)}`
                          : 'Amount unchanged'}
                        {item.old_renewal_date || item.new_renewal_date
                          ? ` · Date ${shortDate(item.old_renewal_date)} -> ${shortDate(item.new_renewal_date)}`
                          : ''}
                      </small>
                      {(item.old_status || item.new_status) && item.old_status !== item.new_status && (
                        <small>Status {titleCase(item.old_status || '-')} → {titleCase(item.new_status || '-')}</small>
                      )}
                      {item.note && <small>Note: {item.note}</small>}
                      <small>By {item.performed_by_name || 'Owner'} · {dateTime(item.created_at)}</small>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

      </div>
    );
  };

  const renderRenewModal = () => {
    if (!renewTool) return null;
    return (
      <Modal
        title={`Approve renewal — ${renewTool.name}`}
        onClose={() => setRenewTool(null)}
        footer={
          <>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setRenewTool(null)} disabled={busy}>
              Cancel
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={confirmRenew} disabled={busy}>
              <CheckCircle2 size={13} /> {busy ? 'Renewing...' : 'Confirm renewal'}
            </button>
          </>
        }
      >
        <p className="owner-muted">
          Review and approve this renewal. The old amount and renewal date are kept in renewal history.
        </p>
        <dl className="owner-tools-kv">
          <dt>Vendor / plan</dt><dd>{renewTool.vendor || '-'} · {renewTool.plan_name || '-'}</dd>
          <dt>Current amount</dt><dd>{money(renewTool.amount, renewTool.currency)} / {titleCase(renewTool.billing_cycle)}</dd>
          <dt>Current renewal date</dt><dd className={daysUntil(renewTool.next_renewal_date) < 0 ? 'owner-tools-overdue-text' : ''}>{shortDate(renewTool.next_renewal_date)}</dd>
          <dt>Current status</dt><dd><Pill value={renewTool.status} /></dd>
        </dl>
        <div className="owner-form">
          <label>New amount ({renewTool.currency})
            <input
              type="number"
              min="0"
              step="0.01"
              value={renewForm.amount}
              onChange={(event) => setRenewForm((old) => ({ ...old, amount: event.target.value }))}
            />
          </label>
          <label>Next renewal date
            <input
              type="date"
              value={renewForm.next_renewal_date}
              onChange={(event) => setRenewForm((old) => ({ ...old, next_renewal_date: event.target.value }))}
            />
          </label>
          <label className="full">Approval / invoice note
            <input
              value={renewForm.note}
              onChange={(event) => setRenewForm((old) => ({ ...old, note: event.target.value }))}
              placeholder="e.g. Paid via HDFC card, invoice #123"
            />
          </label>
        </div>
      </Modal>
    );
  };

  const renderCancelModal = () => {
    if (!cancelTool) return null;
    return (
      <Modal
        title={`Approve cancellation — ${cancelTool.name}`}
        onClose={() => setCancelTool(null)}
        footer={
          <>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setCancelTool(null)} disabled={busy}>
              Keep subscription
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={confirmCancel} disabled={busy}>
              <CheckCircle2 size={13} /> {busy ? 'Cancelling...' : 'Confirm cancellation'}
            </button>
          </>
        }
      >
        <p className="owner-muted">
          This marks <b>{cancelTool.name}</b> as cancelled and turns auto-renew off. Notes and steps are saved with the tool.
        </p>
        <div className="owner-form">
          <label className="full">Cancellation note
            <textarea
              rows="2"
              value={cancelForm.note}
              onChange={(event) => setCancelForm((old) => ({ ...old, note: event.target.value }))}
              placeholder="Reason for cancellation, date, refund/credit note..."
            />
          </label>
          <label className="full">Cancellation steps
            <textarea
              rows="2"
              value={cancelForm.cancellation_steps}
              onChange={(event) => setCancelForm((old) => ({ ...old, cancellation_steps: event.target.value }))}
              placeholder="How to cancel / what was done"
            />
          </label>
          <label className="full owner-check">
            <input
              type="checkbox"
              checked={cancelForm.archive}
              onChange={(event) => setCancelForm((old) => ({ ...old, archive: event.target.checked }))}
            />
            Archive this tool after cancelling (history is kept)
          </label>
        </div>
      </Modal>
    );
  };

  const firstLoad = loading && !summary;

  return (
    <div className="owner-tools">
      {error && (
        <div className="owner-alert">
          <CircleAlert size={15} /> {error}
          <button type="button" onClick={load}>Retry</button>
        </div>
      )}

      {firstLoad ? (
        <div className="owner-loading">
          <RefreshCw size={16} /> Loading tool subscriptions...
        </div>
      ) : (
        <>
          {tab === 'Overview' && renderOverview()}
          {tab === 'All Tools' && renderAllTools()}
          {tab === 'Renewals & Alerts' && renderRenewals()}
        </>
      )}

      {renewTool && renderRenewModal()}
      {cancelTool && renderCancelModal()}
    </div>
  );
}


