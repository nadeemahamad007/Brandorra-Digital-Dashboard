import { useState } from 'react';
import {
  CheckCircle2,
  CircleAlert,
  Clock3,
  Download,
  FileSpreadsheet,
  Link2,
  RefreshCw,
  Upload
} from 'lucide-react';
import {
  commitInfluencerImport,
  exportInfluencers,
  previewInfluencerImport
} from './services/api';
import {
  dateOnly,
  formatDateTime,
  money,
  statusClass,
  statusLabel,
  todayIso
} from './influencer-utils';

const EXPORT_COLUMNS = [
  ['Full Name', r => r.full_name],
  ['Email', r => r.email],
  ['Contact Phone', r => r.contact_phone],
  ['Primary Platform', r => r.primary_platform],
  ['Profile URL', r => r.profile_url],
  ['Niche', r => r.niche],
  ['Audience Size', r => r.audience_size],
  ['Engagement Rate (%)', r => r.engagement_rate],
  ['Location', r => r.location],
  ['Status', r => r.status],
  ['Notes', r => r.notes],
  ['Management Model', r => r.management_model],
  ['Monthly Fee', r => r.monthly_fee],
  ['Commission Rate (%)', r => r.commission_rate],
  ['Setup Fee', r => r.setup_fee],
  ['Billing Cycle', r => r.billing_cycle],
  ['Contract Start', r => dateOnly(r.contract_start)],
  ['Contract End', r => dateOnly(r.contract_end)],
  ['Next Invoice Date', r => dateOnly(r.next_invoice_date)],
  ['Auto Renew', r => (r.auto_renew ? 'Yes' : 'No')],
  ['Currency', r => r.currency],
  ['Payment Status', r => r.payment_status],
  ['Amount Received', r => r.amount_received],
  ['Last Payment Date', r => dateOnly(r.last_payment_date)],
  ['Payment Mode', r => r.payment_mode],
  ['Invoice Number', r => r.invoice_number],
  ['Payer Name', r => r.payer_name],
  ['Account Manager', r => r.account_manager],
  ['Reliability Rating', r => r.reliability_rating],
  ['Next Follow Up', r => dateOnly(r.next_follow_up)],
  ['Tags', r => r.tags]
];

const TEMPLATE_ROWS = [
  {
    full_name: 'Aarav Mehta',
    email: 'aarav@example.com',
    contact_phone: '+91 98765 43210',
    primary_platform: 'Instagram',
    profile_url: 'https://instagram.com/aarav',
    niche: 'Tech',
    audience_size: 85000,
    engagement_rate: 4.2,
    location: 'Mumbai, Maharashtra',
    status: 'active',
    notes: 'Sample row - replace with real data',
    management_model: 'retainer',
    monthly_fee: 15000,
    commission_rate: 10,
    setup_fee: 5000,
    billing_cycle: 'monthly',
    contract_start: '2026-01-01',
    contract_end: '2026-12-31',
    next_invoice_date: '2026-12-01',
    auto_renew: true,
    currency: 'INR',
    payment_status: 'paid',
    amount_received: 15000,
    last_payment_date: '2026-11-05',
    payment_mode: 'UPI',
    invoice_number: 'INV-2026-001',
    payer_name: 'Aarav Mehta',
    account_manager: 'Neeha',
    reliability_rating: 5,
    next_follow_up: '2026-12-20',
    tags: 'tech, mumbai, fast-responder'
  },
  {
    full_name: 'Meera Kapoor',
    email: 'meera@example.com',
    contact_phone: '+91 90000 12345',
    primary_platform: 'YouTube',
    profile_url: 'https://youtube.com/@meerakapoor',
    niche: 'Beauty',
    audience_size: 42000,
    engagement_rate: 5.6,
    location: 'Pune, Maharashtra',
    status: 'active',
    notes: 'Sample row - replace with real data',
    management_model: 'commission',
    monthly_fee: 8000,
    commission_rate: 15,
    setup_fee: 0,
    billing_cycle: 'quarterly',
    contract_start: '2026-04-01',
    contract_end: '2026-10-31',
    next_invoice_date: '2026-12-10',
    auto_renew: false,
    currency: 'INR',
    payment_status: 'pending',
    amount_received: 3000,
    last_payment_date: '2026-09-02',
    payment_mode: 'Bank transfer',
    invoice_number: 'INV-2026-002',
    payer_name: 'Meera Kapoor',
    account_manager: 'Neeha',
    reliability_rating: 4,
    next_follow_up: '2026-12-22',
    tags: 'beauty, pune'
  }
];

const ACTION_LABELS = {
  create: 'New',
  update: 'Update',
  skip: 'Skip',
  error: 'Error'
};

const SOURCE_LABELS = {
  google_sheet: 'Google Sheet',
  csv_paste: 'Pasted CSV'
};

const MODE_LABELS = {
  upsert: 'Create + update',
  create_only: 'Create only'
};

function csvEscape(value) {
  if (value === null || value === undefined) return '';
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function rowsToCsv(rows, columns) {
  const header = columns.map(([label]) => csvEscape(label)).join(',');
  const lines = rows.map(row =>
    columns.map(([, getter]) => csvEscape(getter(row))).join(',')
  );
  return [header, ...lines].join('\r\n');
}

function downloadCsv(filename, csv) {
  const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function ActionChip({ action }) {
  return (
    <span className={`inf-chip ${action}`}>{ACTION_LABELS[action] || action}</span>
  );
}

function PaymentPill({ value }) {
  return (
    <span className={`status ${statusClass(value)}`}>{statusLabel(value)}</span>
  );
}

export function InfluencerImportPanel({
  authToken,
  toast,
  onImported,
  history = [],
  historyLoading = false,
  refreshHistory
}) {
  const [source, setSource] = useState('sheet');
  const [sheetUrl, setSheetUrl] = useState('');
  const [csvText, setCsvText] = useState('');
  const [mode, setMode] = useState('upsert');
  const [preview, setPreview] = useState(null);
  const [previewing, setPreviewing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState('');
  const [result, setResult] = useState(null);
  const [exporting, setExporting] = useState(false);

  const buildSourcePayload = () => {
    if (source === 'sheet') {
      if (!sheetUrl.trim()) {
        setImportError('Paste a Google Sheet link first.');
        return null;
      }
      return { url: sheetUrl.trim(), mode };
    }
    if (!csvText.trim()) {
      setImportError('Paste CSV text or load a CSV file first.');
      return null;
    }
    return { csv: csvText, mode };
  };

  const switchSource = (nextSource) => {
    setSource(nextSource);
    setPreview(null);
    setImportError('');
  };

  const changeMode = (nextMode) => {
    setMode(nextMode);
    setPreview(null);
    setImportError('');
  };

  const runPreview = async () => {
    setImportError('');
    const payload = buildSourcePayload();
    if (!payload) return;
    setPreviewing(true);
    setResult(null);
    try {
      const response = await previewInfluencerImport(authToken, payload);
      setPreview(response.preview || null);
    } catch (error) {
      setPreview(null);
      setImportError(error.message || 'Unable to preview import.');
    } finally {
      setPreviewing(false);
    }
  };

  const runImport = async () => {
    if (!preview) return;
    setImportError('');
    const payload = buildSourcePayload();
    if (!payload) return;
    setImporting(true);
    try {
      const response = await commitInfluencerImport(authToken, payload);
      const imported = response.result;
      setResult(imported);
      setPreview(null);
      toast?.(
        `Import complete: ${imported.created_count} created, ${imported.updated_count} updated.`
      );
      await onImported?.();
      await refreshHistory?.();
    } catch (error) {
      setImportError(error.message || 'Import failed.');
    } finally {
      setImporting(false);
    }
  };

  const onCsvFile = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > 2000000) {
      setImportError('CSV file is too large. Maximum 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setCsvText(String(reader.result || ''));
      setPreview(null);
      setImportError('');
    };
    reader.onerror = () => setImportError('Could not read the CSV file.');
    reader.readAsText(file);
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const response = await exportInfluencers(authToken);
      const rows = response.influencers || [];
      const csv = rowsToCsv(rows, EXPORT_COLUMNS);
      downloadCsv(`brandorra-influencers-${todayIso()}.csv`, csv);
      toast?.(`Exported ${rows.length} creator record${rows.length === 1 ? '' : 's'} to CSV.`);
    } catch (error) {
      toast?.(error.message || 'Unable to export influencers.');
    } finally {
      setExporting(false);
    }
  };

  const handleTemplate = () => {
    downloadCsv(
      'brandorra-influencers-template.csv',
      rowsToCsv(TEMPLATE_ROWS, EXPORT_COLUMNS)
    );
    toast?.('Blank template downloaded.');
  };

  const previewRows = preview?.rows || [];
  const previewSummary = preview?.summary || { total: 0, create: 0, update: 0, skip: 0, error: 0 };
  const importableCount = previewSummary.create + previewSummary.update;

  return (
    <div className="owner-content">
      <div className="owner-panel">
        <div className="owner-panel-head">
          <div className="owner-panel-title">
            <div className="owner-panel-icon"><Upload size={16} /></div>
            <div>
              <h3>Import creators from Google Sheets or CSV</h3>
              <p>
                Import creator profile, management fee, payment status and relationship
                columns. Empty cells never overwrite existing data. Matching order:
                email, then full name + platform, then unique full name.
              </p>
            </div>
          </div>
          <div className="owner-panel-actions">
            <select
              className="owner-inline-select"
              value={mode}
              onChange={event => changeMode(event.target.value)}
              aria-label="Import mode"
            >
              <option value="upsert">Create new + update matches</option>
              <option value="create_only">Create new only (skip existing)</option>
            </select>
          </div>
        </div>

        <div className="owner-panel-body">
          <div className="owner-tabs" style={{ width: 'fit-content' }}>
            <button
              type="button"
              className={source === 'sheet' ? 'active' : ''}
              onClick={() => switchSource('sheet')}
            >
              Google Sheet link
            </button>
            <button
              type="button"
              className={source === 'paste' ? 'active' : ''}
              onClick={() => switchSource('paste')}
            >
              Paste / upload CSV
            </button>
          </div>

          {source === 'sheet' ? (
            <>
              <div className="inf-toolbar-row">
                <div className="owner-search" style={{ flex: 1, minWidth: 260 }}>
                  <Link2 size={14} />
                  <input
                    value={sheetUrl}
                    onChange={event => setSheetUrl(event.target.value)}
                    placeholder="https://docs.google.com/spreadsheets/d/.../pub?output=csv"
                    aria-label="Google Sheet link"
                  />
                </div>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={runPreview}
                  disabled={previewing}
                >
                  <RefreshCw size={14} /> {previewing ? 'Loading sheet...' : 'Preview sheet'}
                </button>
              </div>
              <p className="inf-muted">
                In Google Sheets open <b>File → Share → Publish to web</b> and choose CSV, or
                share the sheet as <b>Anyone with the link (Viewer)</b>. The sheet stays in
                Google; nothing is written back automatically.
              </p>
            </>
          ) : (
            <>
              <div className="inf-import-actions">
                <label className="btn btn-outline" style={{ cursor: 'pointer' }}>
                  <Upload size={14} /> Load CSV file
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    onChange={onCsvFile}
                    style={{ display: 'none' }}
                  />
                </label>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={runPreview}
                  disabled={previewing}
                >
                  <RefreshCw size={14} /> {previewing ? 'Reading CSV...' : 'Preview pasted CSV'}
                </button>
              </div>
              <textarea
                className="inf-textarea"
                value={csvText}
                onChange={event => setCsvText(event.target.value)}
                placeholder="Full Name,Email,Primary Platform,Monthly Fee,Payment Status,Contract End..."
                aria-label="CSV text"
              />
            </>
          )}

          {importError && (
            <div className="helper-note">
              <CircleAlert size={15} /> <span>{importError}</span>
            </div>
          )}

          {result && (
            <div className="helper-note">
              <CheckCircle2 size={15} />
              <span>
                Last import #{result.import_id}: {result.created_count} created,{' '}
                {result.updated_count} updated, {result.skipped_count} skipped,{' '}
                {result.error_count} errors out of {result.total_rows} rows.
              </span>
            </div>
          )}

          {preview && (
            <>
              <div className="inf-summary-chips">
                <span className="inf-chip">Total {previewSummary.total}</span>
                <span className="inf-chip create">New {previewSummary.create}</span>
                <span className="inf-chip update">Update {previewSummary.update}</span>
                <span className="inf-chip skip">Skip {previewSummary.skip}</span>
                <span className="inf-chip error">Error {previewSummary.error}</span>
                {preview.unknown_headers?.length > 0 && (
                  <span className="inf-chip skip">
                    Ignored columns: {preview.unknown_headers.join(', ')}
                  </span>
                )}
              </div>

              <div className="inf-preview-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Row</th>
                      <th>Action</th>
                      <th>Creator</th>
                      <th>Email</th>
                      <th>Platform</th>
                      <th>Fee</th>
                      <th>Payment</th>
                      <th>Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {previewRows.slice(0, 100).map(row => (
                      <tr key={row.rowNumber}>
                        <td>{row.rowNumber}</td>
                        <td><ActionChip action={row.action} /></td>
                        <td>{row.values.full_name || row.matchedName || '—'}</td>
                        <td>{row.values.email || '—'}</td>
                        <td>{row.values.primary_platform || '—'}</td>
                        <td>
                          {row.values.monthly_fee !== undefined
                            ? money(row.values.monthly_fee, row.values.currency || 'INR')
                            : '—'}
                        </td>
                        <td>
                          {row.values.payment_status
                            ? <PaymentPill value={row.values.payment_status} />
                            : '—'}
                        </td>
                        <td>
                          {row.errors?.length > 0 ? (
                            <span className="inf-error">{row.errors.join('; ')}</span>
                          ) : (
                            row.reason || '—'
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {previewRows.length > 100 && (
                <p className="inf-muted">
                  Showing first 100 of {previewRows.length} rows. All rows will be processed on import.
                </p>
              )}

              <div className="inf-import-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={runImport}
                  disabled={importing || importableCount === 0}
                >
                  <CheckCircle2 size={14} />
                  {importing
                    ? 'Importing...'
                    : `Import ${importableCount} row${importableCount === 1 ? '' : 's'}`}
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setPreview(null)}
                  disabled={importing}
                >
                  Clear preview
                </button>
                <span className="inf-muted">
                  {preview.mode === 'create_only'
                    ? 'Existing creators will be skipped.'
                    : 'Existing creators will be updated with the filled cells only.'}
                </span>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="owner-grid-2">
        <div className="owner-panel">
          <div className="owner-panel-head">
            <div className="owner-panel-title">
              <div className="owner-panel-icon"><Download size={16} /></div>
              <div>
                <h3>Export creators</h3>
                <p>
                  Download every creator record with money and account-management columns
                  as CSV. In Google Sheets use <b>File → Import → Upload</b> to open it.
                </p>
              </div>
            </div>
          </div>
          <div className="owner-panel-body">
            <div className="inf-import-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleExport}
                disabled={exporting}
              >
                <FileSpreadsheet size={14} />
                {exporting ? 'Preparing CSV...' : 'Download CSV (for Google Sheets)'}
              </button>
              <button type="button" className="btn btn-outline" onClick={handleTemplate}>
                <Download size={14} /> Download blank template
              </button>
            </div>
            <p className="inf-muted">
              The export includes all {EXPORT_COLUMNS.length} columns and the same column
              names as the template, so export → edit in Sheets → re-import updates records cleanly.
            </p>
          </div>
        </div>

        <div className="owner-panel">
          <div className="owner-panel-head">
            <div className="owner-panel-title">
              <div className="owner-panel-icon"><FileSpreadsheet size={16} /></div>
              <div>
                <h3>Sheet column guide</h3>
                <p>Supported column names. Unknown columns are ignored with a warning.</p>
              </div>
            </div>
          </div>
          <div className="owner-panel-body">
            <div className="inf-tags">
              {EXPORT_COLUMNS.map(([label]) => (
                <span key={label} className="inf-tag">{label}</span>
              ))}
            </div>
            <p className="inf-muted">
              Required for new creators: <b>Full Name</b>. Existing creators can be matched by
              <b> Email</b> alone. Dates use YYYY-MM-DD (DD/MM/YYYY is also accepted).
            </p>
          </div>
        </div>
      </div>

      <div className="owner-panel">
        <div className="owner-panel-head">
          <div className="owner-panel-title">
            <div className="owner-panel-icon"><Clock3 size={16} /></div>
            <div>
              <h3>Import history</h3>
              <p>Every import batch recorded with row counts and errors.</p>
            </div>
          </div>
          <div className="owner-panel-actions">
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => refreshHistory?.()}
              disabled={historyLoading}
            >
              <RefreshCw size={14} /> {historyLoading ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>
        </div>
        <div className="owner-panel-body">
          {historyLoading && history.length === 0 ? (
            <div className="owner-empty"><b>Loading import history...</b></div>
          ) : history.length === 0 ? (
            <div className="owner-empty">
              <FileSpreadsheet size={18} />
              <b>No imports yet</b>
              <span>Import a Google Sheet or CSV to see batches here.</span>
            </div>
          ) : (
            <div className="owner-table-wrap">
              <table className="owner-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Source</th>
                    <th>Mode</th>
                    <th>Rows</th>
                    <th>Created</th>
                    <th>Updated</th>
                    <th>Skipped</th>
                    <th>Errors</th>
                    <th>By</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map(item => (
                    <tr key={item.import_id}>
                      <td>{formatDateTime(item.created_at)}</td>
                      <td>{SOURCE_LABELS[item.source] || item.source}</td>
                      <td>{MODE_LABELS[item.mode] || item.mode}</td>
                      <td>{item.total_rows}</td>
                      <td>{item.created_count}</td>
                      <td>{item.updated_count}</td>
                      <td>{item.skipped_count}</td>
                      <td>
                        {item.error_count > 0
                          ? <span className="inf-error">{item.error_count}</span>
                          : 0}
                      </td>
                      <td>{item.actor_name || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
