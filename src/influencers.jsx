import { useEffect, useMemo, useState } from 'react';
import {
  CalendarClock,
  ChartNoAxesCombined,
  CheckCircle2,
  Eye,
  IndianRupee,
  Megaphone,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
  Wallet
} from 'lucide-react';
import {
  getInfluencers,
  createInfluencer,
  updateInfluencer,
  deleteInfluencer,
  getInfluencerSummary,
  getInfluencerImportHistory
} from './services/api';
import {
  CREATOR_STATUSES,
  CYCLE_LABELS,
  CYCLE_SHORT,
  MODEL_LABELS,
  PAYMENT_STATUSES,
  dateOnly,
  daysFromToday,
  daysLabel,
  money,
  monthlyEquivalent,
  outstandingFor,
  statusLabel,
  todayIso
} from './influencer-utils';
import {
  DetailDrawer,
  InfluencerFormModal,
  Kpi,
  SectionTitle,
  StatusBadge
} from './influencer-parts';
import { InfluencerImportPanel } from './influencer-import';

const TABS = ['Directory', 'Money & Retainers', 'Import & Export'];

const FORM_DEFAULTS = {
  full_name: '',
  email: '',
  contact_phone: '',
  primary_platform: 'Instagram',
  profile_url: '',
  niche: '',
  audience_size: '',
  engagement_rate: '',
  location: '',
  status: 'prospect',
  notes: '',
  management_model: 'none',
  monthly_fee: '',
  commission_rate: '',
  setup_fee: '',
  billing_cycle: 'monthly',
  contract_start: '',
  contract_end: '',
  next_invoice_date: '',
  auto_renew: false,
  currency: 'INR',
  payment_status: 'pending',
  amount_received: '',
  last_payment_date: '',
  payment_mode: '',
  invoice_number: '',
  payer_name: '',
  account_manager: '',
  reliability_rating: '',
  next_follow_up: '',
  tags: ''
};

function recordToForm(record) {
  return {
    full_name: record.full_name || '',
    email: record.email || '',
    contact_phone: record.contact_phone || '',
    primary_platform: record.primary_platform || 'Instagram',
    profile_url: record.profile_url || '',
    niche: record.niche || '',
    audience_size: record.audience_size != null ? String(record.audience_size) : '',
    engagement_rate: record.engagement_rate != null ? String(record.engagement_rate) : '',
    location: record.location || '',
    status: record.status || 'prospect',
    notes: record.notes || '',
    management_model: record.management_model || 'none',
    monthly_fee: record.monthly_fee != null ? String(record.monthly_fee) : '',
    commission_rate: record.commission_rate != null ? String(record.commission_rate) : '',
    setup_fee: record.setup_fee != null ? String(record.setup_fee) : '',
    billing_cycle: record.billing_cycle || 'monthly',
    contract_start: dateOnly(record.contract_start),
    contract_end: dateOnly(record.contract_end),
    next_invoice_date: dateOnly(record.next_invoice_date),
    auto_renew: Boolean(record.auto_renew),
    currency: record.currency || 'INR',
    payment_status: record.payment_status || 'pending',
    amount_received: record.amount_received != null ? String(record.amount_received) : '',
    last_payment_date: dateOnly(record.last_payment_date),
    payment_mode: record.payment_mode || '',
    invoice_number: record.invoice_number || '',
    payer_name: record.payer_name || '',
    account_manager: record.account_manager || '',
    reliability_rating:
      record.reliability_rating != null ? String(record.reliability_rating) : '',
    next_follow_up: dateOnly(record.next_follow_up),
    tags: record.tags || ''
  };
}

function numberOrNull(value) {
  const text = String(value ?? '').trim();
  if (!text) return null;
  const number = Number(text);
  return Number.isFinite(number) ? number : null;
}

function intOrNull(value) {
  const number = numberOrNull(value);
  return number === null ? null : Math.trunc(number);
}

function buildPayload(form) {
  return {
    full_name: form.full_name.trim(),
    email: form.email.trim() || null,
    contact_phone: form.contact_phone.trim() || null,
    primary_platform: form.primary_platform.trim() || null,
    profile_url: form.profile_url.trim() || null,
    niche: form.niche.trim() || null,
    audience_size: intOrNull(form.audience_size),
    engagement_rate: numberOrNull(form.engagement_rate),
    location: form.location.trim() || null,
    status: form.status,
    notes: form.notes.trim() || null,
    management_model: form.management_model,
    monthly_fee: numberOrNull(form.monthly_fee),
    commission_rate: numberOrNull(form.commission_rate),
    setup_fee: numberOrNull(form.setup_fee),
    billing_cycle: form.billing_cycle,
    contract_start: form.contract_start || null,
    contract_end: form.contract_end || null,
    next_invoice_date: form.next_invoice_date || null,
    auto_renew: Boolean(form.auto_renew),
    currency: (form.currency || 'INR').toUpperCase(),
    payment_status: form.payment_status,
    amount_received: numberOrNull(form.amount_received),
    last_payment_date: form.last_payment_date || null,
    payment_mode: form.payment_mode || null,
    invoice_number: form.invoice_number.trim() || null,
    payer_name: form.payer_name.trim() || null,
    account_manager: form.account_manager.trim() || null,
    reliability_rating: intOrNull(form.reliability_rating),
    next_follow_up: form.next_follow_up || null,
    tags: form.tags.trim() || null
  };
}

export function InfluencersModule({ authToken, toast, records = [], setRecords }) {
  const [tab, setTab] = useState('Directory');
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState('');
  const [summary, setSummary] = useState(null);
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [paymentFilter, setPaymentFilter] = useState('All');
  const [formState, setFormState] = useState(null);
  const [detailId, setDetailId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const loadSummary = async () => {
    if (!authToken) return;
    try {
      const response = await getInfluencerSummary(authToken);
      setSummary(response.summary || null);
    } catch {
      // Keep the previous summary if the request fails.
    }
  };

  const loadHistory = async () => {
    if (!authToken) return;
    setHistoryLoading(true);
    try {
      const response = await getInfluencerImportHistory(authToken, { limit: 20 });
      setHistory(response.history || []);
    } catch {
      // Keep previous history if the request fails.
    } finally {
      setHistoryLoading(false);
    }
  };

  const refresh = async () => {
    if (!authToken) return;
    try {
      const response = await getInfluencers(authToken, { limit: 100 });
      setRecords(response.influencers || []);
      setListError('');
    } catch (error) {
      setListError(error.message || 'Unable to load influencers.');
    }
    await loadSummary();
  };

  useEffect(() => {
    if (!authToken) return undefined;
    let cancelled = false;

    const run = async () => {
      setListLoading(true);
      setListError('');
      try {
        const response = await getInfluencers(authToken, { limit: 100 });
        if (!cancelled) setRecords(response.influencers || []);
      } catch (error) {
        if (!cancelled) setListError(error.message || 'Unable to load influencers.');
      } finally {
        if (!cancelled) setListLoading(false);
      }
    };

    run();
    loadSummary();
    loadHistory();

    return () => {
      cancelled = true;
    };
  }, [authToken]);

  const activeCount = records.filter(record => record.status === 'active').length;

  const engagementValues = records
    .filter(
      record =>
        record.engagement_rate !== null &&
        record.engagement_rate !== undefined &&
        record.engagement_rate !== ''
    )
    .map(record => Number(record.engagement_rate))
    .filter(Number.isFinite);

  const averageEngagement = engagementValues.length
    ? `${(
        engagementValues.reduce((total, value) => total + value, 0) /
        engagementValues.length
      ).toFixed(2)}%`
    : '—';

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return records.filter(record => {
      if (statusFilter !== 'All' && record.status !== statusFilter) return false;
      if (paymentFilter !== 'All' && record.payment_status !== paymentFilter) return false;
      if (!term) return true;
      return [
        record.full_name,
        record.email,
        record.primary_platform,
        record.niche,
        record.location,
        record.account_manager,
        record.tags,
        record.invoice_number
      ]
        .join(' ')
        .toLowerCase()
        .includes(term);
    });
  }, [records, query, statusFilter, paymentFilter]);

  const handleSave = async (form) => {
    if (!form.full_name.trim()) {
      toast?.('Creator name is required.');
      return;
    }

    setSaving(true);
    try {
      const payload = buildPayload(form);
      if (formState?.mode === 'edit') {
        await updateInfluencer(authToken, formState.record.influencer_id, payload);
        toast?.('Influencer updated successfully.');
      } else {
        await createInfluencer(authToken, payload);
        toast?.('Influencer added successfully.');
      }
      setFormState(null);
      await refresh();
    } catch (error) {
      toast?.(error.message || 'Unable to save influencer.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (record) => {
    if (!window.confirm(`Permanently delete ${record.full_name}?`)) return;
    setBusyId(record.influencer_id);
    try {
      await deleteInfluencer(authToken, record.influencer_id);
      toast?.('Influencer deleted successfully.');
      if (String(detailId) === String(record.influencer_id)) setDetailId(null);
      await refresh();
    } catch (error) {
      toast?.(error.message || 'Unable to delete influencer.');
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkPaid = async (record) => {
    const fee = Number(record.monthly_fee) || 0;
    const received = fee > 0 ? fee : Number(record.amount_received) || 0;
    setBusyId(record.influencer_id);
    try {
      await updateInfluencer(authToken, record.influencer_id, {
        payment_status: 'paid',
        amount_received: received,
        last_payment_date: todayIso()
      });
      toast?.(`Payment marked as paid for ${record.full_name}.`);
      await refresh();
    } catch (error) {
      toast?.(error.message || 'Unable to update payment status.');
    } finally {
      setBusyId(null);
    }
  };

  const renderDirectory = () => (
    <>
      <div className="toolbar">
        <div className="search-field">
          <Search size={15} />
          <input
            placeholder="Search name, email, niche, manager, tags..."
            value={query}
            onChange={event => setQuery(event.target.value)}
          />
        </div>
        <select
          value={statusFilter}
          onChange={event => setStatusFilter(event.target.value)}
          aria-label="Filter by creator status"
        >
          <option value="All">All creator statuses</option>
          {CREATOR_STATUSES.map(status => (
            <option key={status} value={status}>{statusLabel(status)}</option>
          ))}
        </select>
        <select
          value={paymentFilter}
          onChange={event => setPaymentFilter(event.target.value)}
          aria-label="Filter by payment status"
        >
          <option value="All">All payment statuses</option>
          {PAYMENT_STATUSES.map(status => (
            <option key={status} value={status}>{statusLabel(status)}</option>
          ))}
        </select>
        <span className="owner-count">{filtered.length} of {records.length}</span>
      </div>

      <div className="panel">
        {listLoading ? (
          <p className="helper-note" style={{ margin: 16 }}>Loading influencers...</p>
        ) : listError ? (
          <p className="helper-note" style={{ margin: 16 }}>{listError}</p>
        ) : records.length === 0 ? (
          <div className="owner-empty" style={{ margin: 16 }}>
            <Users size={22} />
            <b>No influencer records yet</b>
            <span>
              Add your first creator, or import from Google Sheets / CSV in the
              Import &amp; Export tab.
            </span>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setFormState({ mode: 'add' })}
            >
              <Plus size={14} /> Add influencer
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="owner-empty" style={{ margin: 16 }}>
            <Search size={22} />
            <b>No creators match these filters</b>
            <span>Try a different search or clear the status filters.</span>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Creator profile</th>
                  <th>Platform</th>
                  <th>Niche</th>
                  <th>Location</th>
                  <th>Audience</th>
                  <th>Engagement</th>
                  <th>Mgmt fee</th>
                  <th>Payment</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(record => {
                  const fee = Number(record.monthly_fee) || 0;
                  const commission = Number(record.commission_rate) || 0;
                  const outstanding = outstandingFor(record);
                  const isBusy = String(busyId) === String(record.influencer_id);

                  return (
                    <tr
                      key={record.influencer_id}
                      className={record.payment_status === 'overdue' ? 'owner-tools-row-overdue' : undefined}
                    >
                      <td>
                        <div className="owner-cell-main">
                          <b
                            style={{ cursor: 'pointer' }}
                            onClick={() => setDetailId(record.influencer_id)}
                          >
                            {record.full_name}
                          </b>
                          <small>
                            {record.email || 'No email'}
                            {record.contact_phone ? ` · ${record.contact_phone}` : ''}
                          </small>
                        </div>
                      </td>
                      <td>{record.primary_platform || '—'}</td>
                      <td>{record.niche || '—'}</td>
                      <td>{record.location || '—'}</td>
                      <td>
                        {record.audience_size != null
                          ? Number(record.audience_size).toLocaleString('en-IN')
                          : '—'}
                      </td>
                      <td>
                        {record.engagement_rate != null
                          ? `${Number(record.engagement_rate)}%`
                          : '—'}
                      </td>
                      <td>
                        {fee > 0 || record.management_model !== 'none' ? (
                          <div className="owner-cell-main">
                            <b>
                              {fee > 0
                                ? `${money(fee, record.currency)} / ${CYCLE_SHORT[record.billing_cycle] || record.billing_cycle}`
                                : MODEL_LABELS[record.management_model] || 'Managed'}
                            </b>
                            <small>
                              {fee > 0 ? MODEL_LABELS[record.management_model] || record.management_model : ''}
                              {fee > 0 && commission > 0 ? ' · ' : ''}
                              {commission > 0 ? `${commission}% commission` : ''}
                            </small>
                          </div>
                        ) : (
                          <span className="owner-muted">Not set</span>
                        )}
                      </td>
                      <td>
                        <StatusBadge value={record.payment_status} />
                        {outstanding > 0 && (
                          <small className="inf-error" style={{ display: 'block', marginTop: 3 }}>
                            {money(outstanding, record.currency)} due
                          </small>
                        )}
                      </td>
                      <td><StatusBadge value={record.status} /></td>
                      <td>
                        <div className="owner-actions">
                          <button
                            type="button"
                            className="owner-icon-btn"
                            title="View details"
                            aria-label={`View ${record.full_name}`}
                            onClick={() => setDetailId(record.influencer_id)}
                          >
                            <Eye size={14} />
                          </button>
                          <button
                            type="button"
                            className="owner-icon-btn"
                            title="Edit influencer"
                            aria-label={`Edit ${record.full_name}`}
                            onClick={() => setFormState({ mode: 'edit', record })}
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            className="owner-icon-btn danger"
                            title="Delete influencer"
                            aria-label={`Delete ${record.full_name}`}
                            onClick={() => handleDelete(record)}
                            disabled={isBusy}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );

  const renderMoney = () => {
    const activeRecords = records.filter(record => record.status !== 'archived');

    const followUps = activeRecords
      .filter(record => outstandingFor(record) > 0)
      .sort((a, b) => outstandingFor(b) - outstandingFor(a));

    const renewalItems = [];
    for (const record of activeRecords) {
      if (record.contract_end) {
        const days = daysFromToday(record.contract_end);
        if (days !== null && days <= 90) {
          renewalItems.push({
            key: `contract-${record.influencer_id}`,
            record,
            kind: 'Contract ends',
            date: dateOnly(record.contract_end),
            days
          });
        }
      }
      if (
        record.next_invoice_date &&
        ['pending', 'partial', 'overdue'].includes(record.payment_status)
      ) {
        const days = daysFromToday(record.next_invoice_date);
        if (days !== null && days <= 30) {
          renewalItems.push({
            key: `invoice-${record.influencer_id}`,
            record,
            kind: 'Invoice due',
            date: dateOnly(record.next_invoice_date),
            days
          });
        }
      }
    }
    renewalItems.sort((a, b) => a.date.localeCompare(b.date));

    const agreements = records.filter(
      record =>
        record.management_model !== 'none' ||
        Number(record.monthly_fee) > 0 ||
        Number(record.commission_rate) > 0
    );

    return (
      <>
        <div className="owner-grid-2">
          <div className="owner-panel">
            <div className="owner-panel-head">
              <div className="owner-panel-title">
                <div className="owner-panel-icon"><IndianRupee size={16} /></div>
                <div>
                  <h3>Payments to follow up ({followUps.length})</h3>
                  <p>Creators with pending, partial or overdue management fees.</p>
                </div>
              </div>
            </div>
            <div className="owner-panel-body">
              {followUps.length === 0 ? (
                <div className="owner-empty">
                  <CheckCircle2 size={18} />
                  <b>All payments are up to date</b>
                  <span>No creator has an outstanding management fee.</span>
                </div>
              ) : (
                <div className="inf-list">
                  {followUps.slice(0, 20).map(record => (
                    <div
                      key={record.influencer_id}
                      className={`inf-item ${record.payment_status === 'overdue' ? 'danger' : 'warn'}`}
                    >
                      <div>
                        <b>
                          {record.full_name} · {money(outstandingFor(record), record.currency)} due
                        </b>
                        <small>
                          {MODEL_LABELS[record.management_model] || record.management_model}
                          {Number(record.monthly_fee) > 0
                            ? ` · ${money(record.monthly_fee, record.currency)} / ${CYCLE_LABELS[record.billing_cycle] || record.billing_cycle}`
                            : ''}
                          {` · ${statusLabel(record.payment_status)}`}
                          {record.next_invoice_date
                            ? ` · Next invoice ${dateOnly(record.next_invoice_date)}`
                            : ''}
                          {record.invoice_number ? ` · ${record.invoice_number}` : ''}
                        </small>
                      </div>
                      <div className="inf-item-actions">
                        <button
                          type="button"
                          className="btn btn-outline"
                          onClick={() => setDetailId(record.influencer_id)}
                        >
                          <Eye size={13} /> View
                        </button>
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={() => handleMarkPaid(record)}
                          disabled={String(busyId) === String(record.influencer_id)}
                        >
                          <CheckCircle2 size={13} /> Mark paid
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="owner-panel">
            <div className="owner-panel-head">
              <div className="owner-panel-title">
                <div className="owner-panel-icon"><CalendarClock size={16} /></div>
                <div>
                  <h3>Contract renewals &amp; invoices ({renewalItems.length})</h3>
                  <p>Contracts ending within 90 days and invoices due within 30 days.</p>
                </div>
              </div>
            </div>
            <div className="owner-panel-body">
              {renewalItems.length === 0 ? (
                <div className="owner-empty">
                  <CalendarClock size={18} />
                  <b>Nothing due soon</b>
                  <span>Add contract end dates and next invoice dates to see reminders.</span>
                </div>
              ) : (
                <div className="inf-list">
                  {renewalItems.slice(0, 20).map(item => (
                    <div
                      key={item.key}
                      className={`inf-item ${item.days < 0 ? 'danger' : item.days <= 30 ? 'warn' : ''}`}
                    >
                      <div>
                        <b>{item.record.full_name} · {item.kind} {item.date}</b>
                        <small>
                          {daysLabel(item.days)}
                          {Number(item.record.monthly_fee) > 0
                            ? ` · ${money(item.record.monthly_fee, item.record.currency)} / ${CYCLE_LABELS[item.record.billing_cycle] || item.record.billing_cycle}`
                            : ''}
                          {item.record.auto_renew ? ' · Auto-renew on' : ' · Auto-renew off'}
                        </small>
                      </div>
                      <div className="inf-item-actions">
                        <button
                          type="button"
                          className="btn btn-outline"
                          onClick={() => setDetailId(item.record.influencer_id)}
                        >
                          <Eye size={13} /> View
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="owner-panel">
          <div className="owner-panel-head">
            <div className="owner-panel-title">
              <div className="owner-panel-icon"><Wallet size={16} /></div>
              <div>
                <h3>Management agreements ({agreements.length})</h3>
                <p>Creators who pay Brandorra for account management, with fee and payment status.</p>
              </div>
            </div>
          </div>
          <div className="owner-panel-body">
            {agreements.length === 0 ? (
              <div className="owner-empty">
                <Wallet size={18} />
                <b>No management agreements yet</b>
                <span>Set a management model and fee on a creator record to see it here.</span>
              </div>
            ) : (
              <div className="owner-table-wrap">
                <table className="owner-table">
                  <thead>
                    <tr>
                      <th>Creator</th>
                      <th>Model</th>
                      <th>Fee / cycle</th>
                      <th>Monthly equiv.</th>
                      <th>Commission</th>
                      <th>Payment</th>
                      <th>Contract end</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {agreements.map(record => (
                      <tr
                        key={record.influencer_id}
                        className={record.payment_status === 'overdue' ? 'owner-tools-row-overdue' : undefined}
                      >
                        <td>
                          <div className="owner-cell-main">
                            <b>{record.full_name}</b>
                            <small>{record.account_manager || 'No manager'}</small>
                          </div>
                        </td>
                        <td>{MODEL_LABELS[record.management_model] || record.management_model}</td>
                        <td>
                          {Number(record.monthly_fee) > 0
                            ? `${money(record.monthly_fee, record.currency)} / ${CYCLE_LABELS[record.billing_cycle] || record.billing_cycle}`
                            : '—'}
                        </td>
                        <td>
                          {monthlyEquivalent(record) > 0
                            ? money(monthlyEquivalent(record), record.currency)
                            : '—'}
                        </td>
                        <td>
                          {Number(record.commission_rate) > 0
                            ? `${Number(record.commission_rate)}%`
                            : '—'}
                        </td>
                        <td><StatusBadge value={record.payment_status} /></td>
                        <td>{record.contract_end ? dateOnly(record.contract_end) : '—'}</td>
                        <td>
                          <div className="owner-actions">
                            <button
                              type="button"
                              className="owner-icon-btn"
                              title="View details"
                              onClick={() => setDetailId(record.influencer_id)}
                            >
                              <Eye size={14} />
                            </button>
                            <button
                              type="button"
                              className="owner-icon-btn"
                              title="Edit influencer"
                              onClick={() => setFormState({ mode: 'edit', record })}
                            >
                              <Pencil size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </>
    );
  };

  const detailRecord = detailId
    ? records.find(record => String(record.influencer_id) === String(detailId))
    : null;

  const descriptions = {
    Directory: 'Discover creators, compare rates and track campaign deliverables.',
    'Money & Retainers':
      'Management fees, payment follow-ups and contract renewals for creators paying Brandorra.',
    'Import & Export':
      'Import creators from Google Sheets or CSV, export every detail with money columns, and review import history.'
  };

  return (
    <>
      <SectionTitle
        title="Influencer & Creator Intelligence"
        desc={descriptions[tab] || descriptions.Directory}
        action={tab !== 'Import & Export' ? 'Add influencer' : undefined}
        onAction={() => setFormState({ mode: 'add' })}
      />

      <div className="kpi-grid">
        <Kpi
          icon={Users}
          label="Creators Tracked"
          value={records.length}
          sub="Live database records"
          color="blue"
        />
        <Kpi
          icon={Megaphone}
          label="Active Creators"
          value={activeCount}
          sub="Currently active"
          color="purple"
        />
        <Kpi
          icon={Wallet}
          label="Monthly Mgmt Revenue"
          value={summary ? money(summary.mrr) : '—'}
          sub={
            summary
              ? `${summary.activeRetainers} active retainer${summary.activeRetainers === 1 ? '' : 's'}`
              : 'Loading summary...'
          }
          color="pink"
        />
        <Kpi
          icon={IndianRupee}
          label="Outstanding"
          value={summary ? money(summary.outstanding) : '—'}
          sub={
            summary
              ? summary.overdueInvoices > 0
                ? `${summary.overdueInvoices} overdue invoice${summary.overdueInvoices === 1 ? '' : 's'}`
                : 'Nothing overdue'
              : 'Loading summary...'
          }
          color="orange"
          alert={Boolean(summary && summary.outstanding > 0)}
        />
        <Kpi
          icon={ChartNoAxesCombined}
          label="Active Retainers"
          value={summary ? summary.activeRetainers : '—'}
          sub={
            summary
              ? `${summary.paymentCounts.paid} paid · ${summary.paymentCounts.pending} pending`
              : 'Loading summary...'
          }
          color="cyan"
        />
        <Kpi
          icon={Megaphone}
          label="Avg. Engagement"
          value={averageEngagement}
          sub="Based on available records"
          color="blue"
        />
      </div>

      <div className="owner-content">
        <div className="owner-tabs">
          {TABS.map(name => (
            <button
              key={name}
              type="button"
              className={tab === name ? 'active' : ''}
              onClick={() => setTab(name)}
            >
              {name}
            </button>
          ))}
        </div>

        {tab === 'Directory' && renderDirectory()}
        {tab === 'Money & Retainers' && renderMoney()}
        {tab === 'Import & Export' && (
          <InfluencerImportPanel
            authToken={authToken}
            toast={toast}
            onImported={refresh}
            history={history}
            historyLoading={historyLoading}
            refreshHistory={loadHistory}
          />
        )}
      </div>

      {formState && (
        <InfluencerFormModal
          mode={formState.mode}
          initial={
            formState.mode === 'edit'
              ? recordToForm(formState.record)
              : { ...FORM_DEFAULTS }
          }
          saving={saving}
          onCancel={() => setFormState(null)}
          onSave={handleSave}
        />
      )}

      {detailRecord && (
        <DetailDrawer
          record={detailRecord}
          busy={String(busyId) === String(detailRecord.influencer_id)}
          onClose={() => setDetailId(null)}
          onEdit={() => {
            const target = detailRecord;
            setDetailId(null);
            setFormState({ mode: 'edit', record: target });
          }}
          onDelete={() => handleDelete(detailRecord)}
          onMarkPaid={() => handleMarkPaid(detailRecord)}
        />
      )}
    </>
  );
}
