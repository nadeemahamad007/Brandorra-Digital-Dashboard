import { useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  CircleAlert,
  FileSpreadsheet,
  IndianRupee,
  Pencil,
  Plus,
  Save,
  Trash2,
  Trash2 as TrashIcon,
  Wallet,
  X
} from 'lucide-react';
import {
  CREATOR_STATUSES,
  CURRENCIES,
  CYCLES,
  CYCLE_LABELS,
  MODEL_LABELS,
  MODELS,
  PAYMENT_MODES,
  PAYMENT_STATUSES,
  PLATFORMS,
  dateOnly,
  daysFromToday,
  daysLabel,
  formatDateTime,
  money,
  monthlyEquivalent,
  outstandingFor,
  statusClass,
  statusLabel
} from './influencer-utils';

export function StatusBadge({ value }) {
  return (
    <span className={`status ${statusClass(value)}`}>
      {statusLabel(value)}
    </span>
  );
}

export function Kpi({ icon: Icon, label, value, sub, color = 'blue', alert = false }) {
  return (
    <div className={`kpi ${alert ? 'kpi-alert' : ''}`}>
      <div className={`kpi-icon ${color}`}><Icon size={20} /></div>
      <div className="kpi-content">
        <span>{label}</span>
        <strong>{value}</strong>
        <small className={alert ? 'danger' : 'positive'}>{sub}</small>
      </div>
    </div>
  );
}

export function SectionTitle({ title, desc, action, onAction }) {
  return (
    <div className="section-title">
      <div>
        <h2>{title}</h2>
        {desc && <p>{desc}</p>}
      </div>
      {action && (
        <button type="button" className="btn btn-primary" onClick={onAction}>
          <Plus size={15} /> {action}
        </button>
      )}
    </div>
  );
}

function Kv({ label, children }) {
  const content =
    children === null || children === undefined || children === '' ? '—' : children;
  return (
    <>
      <dt>{label}</dt>
      <dd>{content}</dd>
    </>
  );
}

function Field({ label, full = false, children }) {
  return (
    <label className={full ? 'full' : undefined}>
      {label}
      {children}
    </label>
  );
}

export function InfluencerFormModal({ mode, initial, saving, onCancel, onSave }) {
  const [form, setForm] = useState(initial);
  const set = (field, value) => setForm(old => ({ ...old, [field]: value }));

  const submit = (event) => {
    event.preventDefault();
    onSave(form);
  };

  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div className="modal inf-modal" onClick={event => event.stopPropagation()}>
        <div className="modal-head">
          <div>
            <h2>{mode === 'edit' ? 'Edit influencer' : 'Add influencer'}</h2>
            <p>Creator profile, management fee, payment status and account relationship.</p>
          </div>
          <button type="button" className="icon-btn" onClick={onCancel} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={submit}>
          <div className="inf-form-grid">
            <div className="inf-form-section">Creator profile</div>
            <Field label="Full name *">
              <input
                value={form.full_name}
                onChange={event => set('full_name', event.target.value)}
                placeholder="Creator's full name"
                autoFocus
              />
            </Field>
            <Field label="Email">
              <input
                type="email"
                value={form.email}
                onChange={event => set('email', event.target.value)}
                placeholder="creator@example.com"
              />
            </Field>
            <Field label="Contact phone">
              <input
                value={form.contact_phone}
                onChange={event => set('contact_phone', event.target.value)}
                placeholder="+91..."
              />
            </Field>
            <Field label="Primary platform">
              <select
                value={form.primary_platform}
                onChange={event => set('primary_platform', event.target.value)}
              >
                {PLATFORMS.map(platform => <option key={platform}>{platform}</option>)}
              </select>
            </Field>
            <Field label="Profile URL">
              <input
                value={form.profile_url}
                onChange={event => set('profile_url', event.target.value)}
                placeholder="https://..."
              />
            </Field>
            <Field label="Niche">
              <input
                value={form.niche}
                onChange={event => set('niche', event.target.value)}
                placeholder="Fashion, Tech, Lifestyle..."
              />
            </Field>
            <Field label="Audience size">
              <input
                type="number"
                min="0"
                value={form.audience_size}
                onChange={event => set('audience_size', event.target.value)}
                placeholder="e.g. 50000"
              />
            </Field>
            <Field label="Engagement rate (%)">
              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={form.engagement_rate}
                onChange={event => set('engagement_rate', event.target.value)}
                placeholder="e.g. 4.5"
              />
            </Field>
            <Field label="Location">
              <input
                value={form.location}
                onChange={event => set('location', event.target.value)}
                placeholder="City, State"
              />
            </Field>
            <Field label="Status">
              <select
                value={form.status}
                onChange={event => set('status', event.target.value)}
              >
                {CREATOR_STATUSES.map(status => (
                  <option key={status} value={status}>{statusLabel(status)}</option>
                ))}
              </select>
            </Field>
            <Field label="Notes" full>
              <textarea
                rows={2}
                value={form.notes}
                onChange={event => set('notes', event.target.value)}
                placeholder="Creator details, collaboration history..."
              />
            </Field>

            <div className="inf-form-section">Management & money</div>
            <Field label="Management model">
              <select
                value={form.management_model}
                onChange={event => set('management_model', event.target.value)}
              >
                {MODELS.map(model => (
                  <option key={model} value={model}>{MODEL_LABELS[model]}</option>
                ))}
              </select>
            </Field>
            <Field label="Management fee (per billing cycle)">
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.monthly_fee}
                onChange={event => set('monthly_fee', event.target.value)}
                placeholder="e.g. 15000"
              />
            </Field>
            <Field label="Commission / revenue share (%)">
              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={form.commission_rate}
                onChange={event => set('commission_rate', event.target.value)}
                placeholder="e.g. 10"
              />
            </Field>
            <Field label="Setup / onboarding fee">
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.setup_fee}
                onChange={event => set('setup_fee', event.target.value)}
                placeholder="e.g. 5000"
              />
            </Field>
            <Field label="Billing cycle">
              <select
                value={form.billing_cycle}
                onChange={event => set('billing_cycle', event.target.value)}
              >
                {CYCLES.map(cycle => (
                  <option key={cycle} value={cycle}>{CYCLE_LABELS[cycle]}</option>
                ))}
              </select>
            </Field>
            <Field label="Currency">
              <select
                value={form.currency}
                onChange={event => set('currency', event.target.value)}
              >
                {CURRENCIES.map(currency => <option key={currency}>{currency}</option>)}
              </select>
            </Field>
            <Field label="Contract start">
              <input
                type="date"
                value={form.contract_start}
                onChange={event => set('contract_start', event.target.value)}
              />
            </Field>
            <Field label="Contract end / renewal">
              <input
                type="date"
                value={form.contract_end}
                onChange={event => set('contract_end', event.target.value)}
              />
            </Field>
            <Field label="Next invoice date">
              <input
                type="date"
                value={form.next_invoice_date}
                onChange={event => set('next_invoice_date', event.target.value)}
              />
            </Field>
            <Field label="Auto-renew">
              <label className="inf-check">
                <input
                  type="checkbox"
                  checked={Boolean(form.auto_renew)}
                  onChange={event => set('auto_renew', event.target.checked)}
                />
                Renew automatically
              </label>
            </Field>

            <div className="inf-form-section">Payment status</div>
            <Field label="Payment status">
              <select
                value={form.payment_status}
                onChange={event => set('payment_status', event.target.value)}
              >
                {PAYMENT_STATUSES.map(status => (
                  <option key={status} value={status}>{statusLabel(status)}</option>
                ))}
              </select>
            </Field>
            <Field label="Amount received (current cycle)">
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.amount_received}
                onChange={event => set('amount_received', event.target.value)}
                placeholder="e.g. 15000"
              />
            </Field>
            <Field label="Last payment date">
              <input
                type="date"
                value={form.last_payment_date}
                onChange={event => set('last_payment_date', event.target.value)}
              />
            </Field>
            <Field label="Payment mode">
              <select
                value={form.payment_mode}
                onChange={event => set('payment_mode', event.target.value)}
              >
                <option value="">Not set</option>
                {PAYMENT_MODES.map(modeValue => (
                  <option key={modeValue}>{modeValue}</option>
                ))}
              </select>
            </Field>
            <Field label="Invoice / receipt no.">
              <input
                value={form.invoice_number}
                onChange={event => set('invoice_number', event.target.value)}
                placeholder="e.g. INV-2026-001"
              />
            </Field>
            <Field label="Payer name (if different)">
              <input
                value={form.payer_name}
                onChange={event => set('payer_name', event.target.value)}
                placeholder="Agency, parent company..."
              />
            </Field>

            <div className="inf-form-section">Account relationship</div>
            <Field label="Account manager">
              <input
                value={form.account_manager}
                onChange={event => set('account_manager', event.target.value)}
                placeholder="Who handles this creator?"
              />
            </Field>
            <Field label="Reliability rating (1-5)">
              <select
                value={form.reliability_rating}
                onChange={event => set('reliability_rating', event.target.value)}
              >
                <option value="">Not rated</option>
                {[1, 2, 3, 4, 5].map(rating => (
                  <option key={rating} value={rating}>{rating} / 5</option>
                ))}
              </select>
            </Field>
            <Field label="Next follow-up date">
              <input
                type="date"
                value={form.next_follow_up}
                onChange={event => set('next_follow_up', event.target.value)}
              />
            </Field>
            <Field label="Tags (comma separated)">
              <input
                value={form.tags}
                onChange={event => set('tags', event.target.value)}
                placeholder="tech, mumbai, fast-responder"
              />
            </Field>
          </div>

          <div className="modal-actions">
            <button type="button" className="btn btn-outline" onClick={onCancel}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              <Save size={15} />
              {saving ? 'Saving...' : mode === 'edit' ? 'Update influencer' : 'Save influencer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function DetailDrawer({ record, busy, onClose, onEdit, onDelete, onMarkPaid }) {
  const outstanding = outstandingFor(record);
  const contractDays = daysFromToday(record.contract_end);
  const followDays = daysFromToday(record.next_follow_up);
  const tags = String(record.tags || '')
    .split(',')
    .map(tag => tag.trim())
    .filter(Boolean);
  const fee = Number(record.monthly_fee);
  const hasFee = Number.isFinite(fee) && fee > 0;
  const canMarkPaid = record.payment_status !== 'paid' && record.payment_status !== 'waived';

  return (
    <div className="inf-drawer-backdrop" onClick={onClose}>
      <aside className="inf-drawer" onClick={event => event.stopPropagation()}>
        <div className="inf-drawer-head">
          <div>
            <h3>{record.full_name}</h3>
            <small>
              {record.primary_platform || 'No platform'} · {record.niche || 'No niche'} ·{' '}
              {record.location || 'No location'}
            </small>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginTop: 6 }}>
              <StatusBadge value={record.status} />
              <StatusBadge value={record.payment_status} />
              {outstanding > 0 && (
                <span className="owner-pill danger">
                  {money(outstanding, record.currency)} due
                </span>
              )}
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close details">
            <X size={18} />
          </button>
        </div>

        <div className="inf-detail-grid">
          <div className="inf-card">
            <h4><FileSpreadsheet size={14} /> Creator profile</h4>
            <dl className="inf-kv">
              <Kv label="Email">{record.email}</Kv>
              <Kv label="Phone">{record.contact_phone}</Kv>
              <Kv label="Platform">{record.primary_platform}</Kv>
              <Kv label="Profile link">
                {record.profile_url ? (
                  <a
                    className="inf-link"
                    href={record.profile_url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open profile
                  </a>
                ) : null}
              </Kv>
              <Kv label="Niche">{record.niche}</Kv>
              <Kv label="Location">{record.location}</Kv>
              <Kv label="Audience">
                {record.audience_size != null && record.audience_size !== ''
                  ? Number(record.audience_size).toLocaleString('en-IN')
                  : null}
              </Kv>
              <Kv label="Engagement">
                {record.engagement_rate != null && record.engagement_rate !== ''
                  ? `${Number(record.engagement_rate)}%`
                  : null}
              </Kv>
              <Kv label="Added">{formatDateTime(record.created_at)}</Kv>
            </dl>
          </div>

          <div className="inf-card">
            <h4><Wallet size={14} /> Management & contract</h4>
            <dl className="inf-kv">
              <Kv label="Model">{MODEL_LABELS[record.management_model] || record.management_model}</Kv>
              <Kv label="Management fee">
                {hasFee ? money(fee, record.currency) : null}
              </Kv>
              <Kv label="Monthly equivalent">
                {hasFee ? money(monthlyEquivalent(record), record.currency) : null}
              </Kv>
              <Kv label="Commission">
                {record.commission_rate != null && Number(record.commission_rate) > 0
                  ? `${Number(record.commission_rate)}%`
                  : null}
              </Kv>
              <Kv label="Setup fee">
                {record.setup_fee != null && Number(record.setup_fee) > 0
                  ? money(record.setup_fee, record.currency)
                  : null}
              </Kv>
              <Kv label="Billing cycle">
                {CYCLE_LABELS[record.billing_cycle] || record.billing_cycle}
              </Kv>
              <Kv label="Currency">{record.currency}</Kv>
              <Kv label="Contract start">{dateOnly(record.contract_start)}</Kv>
              <Kv label="Contract end">
                {record.contract_end ? (
                  <>
                    {dateOnly(record.contract_end)}{' '}
                    {contractDays !== null && (
                      <span className={`inf-chip ${contractDays < 0 ? 'error' : contractDays <= 30 ? 'update' : 'skip'}`}>
                        {daysLabel(contractDays)}
                      </span>
                    )}
                  </>
                ) : null}
              </Kv>
              <Kv label="Next invoice">{dateOnly(record.next_invoice_date)}</Kv>
              <Kv label="Auto-renew">{record.auto_renew ? 'Yes' : 'No'}</Kv>
            </dl>
          </div>

          <div className="inf-card">
            <h4><IndianRupee size={14} /> Payment status</h4>
            <dl className="inf-kv">
              <Kv label="Status"><StatusBadge value={record.payment_status} /></Kv>
              <Kv label="Amount received">
                {record.amount_received != null && record.amount_received !== ''
                  ? money(record.amount_received, record.currency)
                  : null}
              </Kv>
              <Kv label="Outstanding">
                {outstanding > 0 ? (
                  <span className="inf-error">{money(outstanding, record.currency)}</span>
                ) : 'Nothing due'}
              </Kv>
              <Kv label="Last payment">{dateOnly(record.last_payment_date)}</Kv>
              <Kv label="Payment mode">{record.payment_mode}</Kv>
              <Kv label="Invoice no.">{record.invoice_number}</Kv>
              <Kv label="Payer">{record.payer_name}</Kv>
            </dl>
            {canMarkPaid && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={onMarkPaid}
                disabled={busy}
              >
                <CheckCircle2 size={14} /> Mark as paid
              </button>
            )}
          </div>

          <div className="inf-card">
            <h4><CalendarClock size={14} /> Relationship</h4>
            <dl className="inf-kv">
              <Kv label="Account manager">{record.account_manager}</Kv>
              <Kv label="Reliability">
                {record.reliability_rating != null
                  ? `${record.reliability_rating} / 5`
                  : null}
              </Kv>
              <Kv label="Next follow-up">
                {record.next_follow_up ? (
                  <>
                    {dateOnly(record.next_follow_up)}{' '}
                    {followDays !== null && (
                      <span className={`inf-chip ${followDays < 0 ? 'error' : followDays <= 3 ? 'update' : 'skip'}`}>
                        {daysLabel(followDays)}
                      </span>
                    )}
                  </>
                ) : null}
              </Kv>
              <Kv label="Tags">
                {tags.length > 0 ? (
                  <span className="inf-tags">
                    {tags.map(tag => <span key={tag} className="inf-tag">{tag}</span>)}
                  </span>
                ) : null}
              </Kv>
              <Kv label="Last updated">{formatDateTime(record.updated_at)}</Kv>
            </dl>
          </div>
        </div>

        <div className="inf-card">
          <h4><CircleAlert size={14} /> Notes</h4>
          <p className="owner-muted" style={{ whiteSpace: 'pre-wrap', margin: 0 }}>
            {record.notes || 'No notes recorded.'}
          </p>
        </div>

        <div className="owner-editor-actions" style={{ justifyContent: 'space-between' }}>
          <div className="owner-actions">
            <button type="button" className="btn btn-outline" onClick={onEdit}>
              <Pencil size={14} /> Edit
            </button>
            <button
              type="button"
              className="btn btn-outline"
              onClick={onDelete}
              disabled={busy}
            >
              <TrashIcon size={14} /> Delete
            </button>
          </div>
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Close
          </button>
        </div>
      </aside>
    </div>
  );
}
