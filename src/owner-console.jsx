import { useEffect, useMemo, useState } from 'react';
import {
  ShieldCheck,
  BriefcaseBusiness,
  MessageCircle,
  Camera,
  ThumbsUp,
  FileSpreadsheet,
  Plus,
  Pencil,
  Trash2,
  RefreshCw,
  Search,
  CheckCircle2,
  CircleAlert,
  X,
  Users,
  IndianRupee,
  Target,
  Send,
  Save,
  Link2,
  Upload,
  Eye,
  KeyRound
} from 'lucide-react';
import { OwnerTools } from './owner-tools';
import {
  API_BASE_URL,
  getOwnerOverview,
  getOwnerIntegrations,
  saveOwnerIntegration,
  disconnectOwnerIntegration,
  getOwnerRequisitions,
  createOwnerRequisition,
  updateOwnerRequisition,
  deleteOwnerRequisition,
  getOwnerWhatsappTemplates,
  createOwnerWhatsappTemplate,
  updateOwnerWhatsappTemplate,
  deleteOwnerWhatsappTemplate,
  getOwnerWhatsappBroadcasts,
  createOwnerWhatsappBroadcast,
  updateOwnerWhatsappBroadcast,
  deleteOwnerWhatsappBroadcast,
  getOwnerInstagramAssignments,
  createOwnerInstagramAssignment,
  updateOwnerInstagramAssignment,
  deleteOwnerInstagramAssignment,
  getOwnerFacebookLeads,
  createOwnerFacebookLead,
  updateOwnerFacebookLead,
  deleteOwnerFacebookLead,
  getOwnerSheets,
  createOwnerSheet,
  updateOwnerSheet,
  deleteOwnerSheet,
  runOwnerSheetSync,
  getOwnerSheetSyncLogs,
  getCandidates,
  createCandidate,
  updateCandidate,
  getInfluencers,
  getCampaigns
} from './services/api';

const HUBS = [
  {
    name: 'WorkIndia Hiring',
    provider: 'workindia',
    icon: BriefcaseBusiness,
    desc: 'Imports, roles, pipeline & cost',
    tabs: ['Import Candidates', 'Requisitions / Jobs', 'Pipeline', 'Cost per Hire']
  },
  {
    name: 'WhatsApp',
    provider: 'whatsapp',
    icon: MessageCircle,
    desc: 'Conversations, templates & broadcasts',
    tabs: ['Conversations', 'Templates', 'Broadcasts', 'Settings']
  },
  {
    name: 'Instagram',
    provider: 'instagram',
    icon: Camera,
    desc: 'Account, insights & influencer work',
    tabs: ['Connected Account', 'Posts & Insights', 'Direct Messages', 'Influencer Lookup', 'Assignments']
  },
  {
    name: 'Facebook',
    provider: 'facebook',
    icon: ThumbsUp,
    desc: 'Inbox, comments, leads & insights',
    tabs: ['Page Inbox', 'Comments', 'Lead Ads', 'Page Insights']
  },
  {
    name: 'Google Sheets',
    provider: 'google_sheets',
    icon: FileSpreadsheet,
    desc: 'Connections, mappings & sync history',
    tabs: ['Connected Sheets', 'Sources & Mapping', 'Sync History']
  },
  {
    name: 'Tools & Subscriptions',
    provider: 'tools',
    icon: KeyRound,
    desc: 'Company tools, spend & renewals',
    tabs: ['Overview', 'All Tools', 'Renewals & Alerts']
  }
];

const STAGES = [
  { key: 'new_application', label: 'New' },
  { key: 'screened', label: 'Screened' },
  { key: 'shortlisted', label: 'Shortlisted' },
  { key: 'interview_scheduled', label: 'Interview' },
  { key: 'trial_task_assigned', label: 'Trial Task' },
  { key: 'offer_extended', label: 'Offer' },
  { key: 'hired', label: 'Hired' },
  { key: 'rejected', label: 'Rejected' }
];

const STATUS_LABELS = {
  workindia: { label: 'WorkIndia', provider: 'workindia' },
  whatsapp: { label: 'WhatsApp' },
  instagram: { label: 'Instagram' },
  facebook: { label: 'Facebook' },
  google_sheets: { label: 'Google Sheets' }
};

const TONE = {
  open: 'info',
  draft: 'muted',
  paused: 'warn',
  closed: 'danger',
  filled: 'success',
  connected: 'success',
  not_connected: 'muted',
  pending: 'warn',
  error: 'danger',
  approved: 'success',
  rejected: 'danger',
  sent: 'success',
  scheduled: 'info',
  sending: 'info',
  failed: 'danger',
  cancelled: 'muted',
  assigned: 'info',
  in_progress: 'warn',
  submitted: 'info',
  paid: 'success',
  new: 'info',
  contacted: 'warn',
  qualified: 'info',
  converted: 'success',
  lost: 'danger',
  active: 'success',
  queued: 'info',
  completed: 'success',
  low: 'muted',
  medium: 'info',
  high: 'warn',
  urgent: 'danger'
};

const titleCase = value => String(value || '')
  .replaceAll('_', ' ')
  .replace(/\b\w/g, letter => letter.toUpperCase());

const formatMoney = (value, compact = false) => {
  const amount = Number(value) || 0;
  if (compact && amount >= 100000) {
    return `₹${(amount / 100000).toFixed(amount >= 1000000 ? 1 : 2)}L`;
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(amount);
};

const formatDate = value => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
};

const formatDateTime = value => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  });
};

const shortDate = value => (value ? String(value).slice(0, 10) : '');

const normalizeHeader = header =>
  String(header || '').toLowerCase().replace(/[^a-z0-9]/g, '');

const HEADER_ALIASES = {
  name: ['name', 'fullname', 'candidate', 'candidatename'],
  email: ['email', 'emailaddress', 'workemail', 'mail'],
  phone: ['phone', 'mobile', 'contact', 'phonenumber'],
  role: ['role', 'jobtitle', 'position', 'appliedfor', 'designation'],
  experience: ['experience', 'experienceyears', 'exp', 'yearsofexperience'],
  ctc: ['ctc', 'expectedctc', 'salary', 'expectedsalary'],
  skills: ['skills', 'coreskills', 'keyskills'],
  status: ['status', 'stage', 'hiringstatus']
};

const CANDIDATE_STATUS_BY_LABEL = {
  new: 'new_application',
  newapplication: 'new_application',
  screened: 'screened',
  shortlisted: 'shortlisted',
  interview: 'interview_scheduled',
  interviewscheduled: 'interview_scheduled',
  trialtask: 'trial_task_assigned',
  trialtaskassigned: 'trial_task_assigned',
  offer: 'offer_extended',
  offerextended: 'offer_extended',
  hired: 'hired',
  rejected: 'rejected'
};

const mapCandidateStatus = value =>
  CANDIDATE_STATUS_BY_LABEL[normalizeHeader(value)] || 'new_application';

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];

    if (quoted) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      quoted = true;
    } else if (char === ',') {
      row.push(field.trim());
      field = '';
    } else if (char === '\n') {
      row.push(field.trim());
      if (row.some(cell => cell !== '')) rows.push(row);
      row = [];
      field = '';
    } else if (char !== '\r') {
      field += char;
    }
  }

  row.push(field.trim());
  if (row.some(cell => cell !== '')) rows.push(row);
  return rows;
}

function mapCsvRows(text) {
  const table = parseCsv(text);

  if (table.length < 2) return [];

  const headers = table[0].map(normalizeHeader);
  const indexes = {};

  for (const [key, aliases] of Object.entries(HEADER_ALIASES)) {
    indexes[key] = headers.findIndex(header => aliases.includes(header));
  }

  if (indexes.name === -1) {
    throw new Error('CSV must include a Name column (or full_name).');
  }

  return table.slice(1).map(cells => {
    const record = {};

    for (const [key, index] of Object.entries(indexes)) {
      record[key] = index >= 0 ? String(cells[index] ?? '').trim() : '';
    }

    return record;
  }).filter(record => record.name);
}

function Pill({ value, label }) {
  return (
    <span className={`owner-pill ${TONE[value] || 'muted'}`}>
      {label || titleCase(value || '—')}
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

function Empty({ title, text, action }) {
  return (
    <div className="owner-empty">
      <CircleAlert size={20} />
      <b>{title}</b>
      <span>{text}</span>
      {action}
    </div>
  );
}

function Editor({ title, children, onCancel, onSave, busy, saveLabel = 'Save' }) {
  return (
    <div className="owner-editor">
      <div className="owner-editor-head">
        <b>{title}</b>
        <button type="button" className="owner-icon-btn" onClick={onCancel} aria-label="Close editor">
          <X size={14} />
        </button>
      </div>
      {children}
      <div className="owner-editor-actions">
        <button type="button" className="btn btn-outline btn-sm" onClick={onCancel}>
          Cancel
        </button>
        <button type="button" className="btn btn-primary btn-sm" onClick={onSave} disabled={busy}>
          {busy ? 'Saving…' : saveLabel}
        </button>
      </div>
    </div>
  );
}

function StatusDot({ status }) {
  return <span className={`owner-status-dot ${status || 'not_connected'}`} />;
}

const emptyRequisition = () => ({
  title: '',
  department: '',
  location: '',
  employment_type: 'full_time',
  openings: 1,
  budget_min: '',
  budget_max: '',
  spend_amount: '',
  hires_count: '',
  priority: 'medium',
  status: 'open',
  source: 'WorkIndia',
  job_link: '',
  description: ''
});

const emptyTemplate = () => ({
  name: '',
  category: 'utility',
  language: 'en',
  header_text: '',
  body: '',
  footer_text: 'Brandorra Digital',
  variables: '',
  status: 'draft'
});

const emptyBroadcast = () => ({
  name: '',
  template_id: '',
  audience: '',
  audience_size: '',
  scheduled_at: '',
  status: 'draft',
  sent_count: '',
  failed_count: ''
});

const emptyAssignment = () => ({
  influencer_id: '',
  campaign_id: '',
  deliverable: '',
  due_date: '',
  fee_amount: '',
  status: 'assigned',
  notes: ''
});

const emptyLead = () => ({
  campaign_name: '',
  form_name: '',
  full_name: '',
  email: '',
  phone: '',
  city: '',
  status: 'new',
  notes: ''
});

const emptySheet = () => ({
  name: '',
  spreadsheet_id: '',
  sheet_name: 'Sheet1',
  target_entity: 'candidates',
  sync_frequency: 'manual',
  status: 'paused'
});

const emptyPost = () => ({
  caption: '',
  posted_at: '',
  media_type: 'reel',
  likes: '',
  comments: '',
  reach: '',
  saves: ''
});

const TARGET_FIELDS = {
  candidates: [
    'full_name', 'email', 'phone', 'current_job_title', 'experience_years',
    'core_skills', 'expected_ctc', 'source_platform'
  ],
  employees: [
    'full_name', 'work_email', 'phone', 'job_title', 'department_id', 'joining_date'
  ],
  clients: ['client_name', 'contact_email', 'service', 'retainer_amount'],
  leads: ['full_name', 'email', 'phone', 'campaign_name', 'form_name']
};

export function OwnerConsole({ authToken, authUser, toast }) {
  const isOwner = (authUser?.roles || []).some(
    role => String(role).toLowerCase() === 'owner'
  );

  const [hub, setHub] = useState(HUBS[0].name);
  const [tab, setTab] = useState(HUBS[0].tabs[0]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const [overview, setOverview] = useState(null);
  const [integrations, setIntegrations] = useState([]);
  const [requisitions, setRequisitions] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [broadcasts, setBroadcasts] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [leads, setLeads] = useState([]);
  const [sheets, setSheets] = useState([]);
  const [syncLogs, setSyncLogs] = useState([]);
  const [candidates, setCandidates] = useState([]);
  const [influencers, setInfluencers] = useState([]);
  const [campaigns, setCampaigns] = useState([]);

  const [reqDraft, setReqDraft] = useState(null);
  const [editingReqId, setEditingReqId] = useState(null);
  const [templateDraft, setTemplateDraft] = useState(null);
  const [editingTemplateId, setEditingTemplateId] = useState(null);
  const [broadcastDraft, setBroadcastDraft] = useState(null);
  const [editingBroadcastId, setEditingBroadcastId] = useState(null);
  const [assignmentDraft, setAssignmentDraft] = useState(null);
  const [editingAssignmentId, setEditingAssignmentId] = useState(null);
  const [leadDraft, setLeadDraft] = useState(null);
  const [editingLeadId, setEditingLeadId] = useState(null);
  const [sheetDraft, setSheetDraft] = useState(null);
  const [editingSheetId, setEditingSheetId] = useState(null);

  const [importText, setImportText] = useState('');
  const [importRows, setImportRows] = useState([]);
  const [importError, setImportError] = useState('');
  const [pipelineSource, setPipelineSource] = useState('all');
  const [influencerQuery, setInfluencerQuery] = useState('');

  const [mappingSheetId, setMappingSheetId] = useState('');
  const [mappingRows, setMappingRows] = useState([]);
  const [mappingSaving, setMappingSaving] = useState(false);

  const [postDraft, setPostDraft] = useState(null);
  const [showConnectionEditor, setShowConnectionEditor] = useState({});

  const currentHub = HUBS.find(item => item.name === hub) || HUBS[0];
  const integrationFor = provider =>
    integrations.find(item => item.provider === provider);

  const loadAll = async () => {
    setLoading(true);

    const results = await Promise.allSettled([
      getOwnerOverview(authToken),
      getOwnerIntegrations(authToken),
      getOwnerRequisitions(authToken),
      getOwnerWhatsappTemplates(authToken),
      getOwnerWhatsappBroadcasts(authToken),
      getOwnerInstagramAssignments(authToken),
      getOwnerFacebookLeads(authToken),
      getOwnerSheets(authToken),
      getOwnerSheetSyncLogs(authToken),
      getCandidates(authToken, { limit: 100 }),
      getInfluencers(authToken),
      getCampaigns(authToken)
    ]);

    const [overviewRes, integrationsRes, requisitionsRes, templatesRes,
      broadcastsRes, assignmentsRes, leadsRes, sheetsRes, logsRes,
      candidatesRes, influencersRes, campaignsRes] = results;

    if (overviewRes.status === 'fulfilled') setOverview(overviewRes.value.overview || null);
    if (integrationsRes.status === 'fulfilled') setIntegrations(integrationsRes.value.integrations || []);
    if (requisitionsRes.status === 'fulfilled') setRequisitions(requisitionsRes.value.records || []);
    if (templatesRes.status === 'fulfilled') setTemplates(templatesRes.value.records || []);
    if (broadcastsRes.status === 'fulfilled') setBroadcasts(broadcastsRes.value.records || []);
    if (assignmentsRes.status === 'fulfilled') setAssignments(assignmentsRes.value.records || []);
    if (leadsRes.status === 'fulfilled') setLeads(leadsRes.value.records || []);
    if (sheetsRes.status === 'fulfilled') setSheets(sheetsRes.value.records || []);
    if (logsRes.status === 'fulfilled') setSyncLogs(logsRes.value.records || []);
    if (candidatesRes.status === 'fulfilled') setCandidates(candidatesRes.value.candidates || []);
    if (influencersRes.status === 'fulfilled') setInfluencers(influencersRes.value.influencers || []);
    if (campaignsRes.status === 'fulfilled') setCampaigns(campaignsRes.value.campaigns || []);

    const failed = results.find(result => result.status === 'rejected');
    setError(failed ? (failed.reason?.message || 'Some owner data could not be loaded.') : '');
    setLoading(false);
  };

  useEffect(() => {
    if (!authToken || !isOwner) return;
    loadAll();
  }, [authToken, isOwner]);

  useEffect(() => {
    setTab(currentHub.tabs[0]);
  }, [hub]);

  const run = async (action, success, { reload = true } = {}) => {
    setBusy(true);
    try {
      await action();
      if (success) toast(success);
      if (reload) await loadAll();
      return true;
    } catch (caught) {
      toast(caught.message || 'Action failed.');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const requisitionTotals = useMemo(() => {
    const open = requisitions.filter(item => item.status === 'open');
    const spend = requisitions.reduce((sum, item) => sum + Number(item.spend_amount || 0), 0);
    const hires = requisitions.reduce((sum, item) => sum + Number(item.hires_count || 0), 0);

    return {
      openRoles: open.length,
      openSeats: open.reduce((sum, item) => sum + Number(item.openings || 0), 0),
      spend,
      hires,
      costPerHire: hires ? spend / hires : 0
    };
  }, [requisitions]);

  const sourceMix = useMemo(() => {
    const map = {};

    for (const candidate of candidates) {
      const source = candidate.source_platform || 'other';
      map[source] = map[source] || { source, total: 0, hired: 0 };

      map[source].total += 1;
      if (candidate.hiring_status === 'hired') map[source].hired += 1;
    }

    return Object.values(map).sort((a, b) => b.total - a.total);
  }, [candidates]);

  const pipeline = useMemo(() => {
    const sourceFiltered = candidates.filter(candidate =>
      pipelineSource === 'all'
        ? true
        : candidate.source_platform === pipelineSource
    );

    return STAGES.map(stage => ({
      ...stage,
      candidates: sourceFiltered.filter(candidate => candidate.hiring_status === stage.key)
    }));
  }, [candidates, pipelineSource]);

  const workIndiaCandidates = useMemo(
    () => candidates.filter(candidate => candidate.source_platform === 'workindia'),
    [candidates]
  );

  const filteredInfluencers = useMemo(() => {
    const query = influencerQuery.trim().toLowerCase();

    return influencers.filter(influencer => {
      if (pipelineSource === 'instagram') return true;
      if (!query) return true;
      return [influencer.full_name, influencer.niche, influencer.location]
        .some(value => String(value || '').toLowerCase().includes(query));
    });
  }, [influencers, influencerQuery, pipelineSource]);

  const openConnectionEditor = provider => {
    setShowConnectionEditor(current => ({
      ...current,
      [provider]: !current[provider]
    }));
  };

  const saveConnection = (provider, payload) => run(
    () => saveOwnerIntegration(authToken, provider, payload),
    'Connection saved.'
  );

  const disconnectConnection = provider => {
    if (!window.confirm(`Disconnect ${STATUS_LABELS[provider]?.label || provider}?`)) return;
    run(
      () => disconnectOwnerIntegration(authToken, provider),
      'Connection removed.'
    );
  };

  const mergeConnectionConfig = async (provider, patch, message) => {
    const integration = integrationFor(provider);

    return run(async () => {
      await saveOwnerIntegration(authToken, provider, {
        account_name: integration?.account_name || '',
        external_id: integration?.external_id || '',
        status: integration?.status || 'pending',
        config: patch
      });
    }, message);
  };

  const startRequisition = (record = null) => {
    setEditingReqId(record?.requisition_id || null);
    setReqDraft(record ? {
      title: record.title || '',
      department: record.department || '',
      location: record.location || '',
      employment_type: record.employment_type || 'full_time',
      openings: record.openings ?? 1,
      budget_min: record.budget_min ?? '',
      budget_max: record.budget_max ?? '',
      spend_amount: record.spend_amount ?? '',
      hires_count: record.hires_count ?? '',
      priority: record.priority || 'medium',
      status: record.status || 'open',
      source: record.source || 'WorkIndia',
      job_link: record.job_link || '',
      description: record.description || ''
    } : emptyRequisition());
  };

  const saveRequisition = () => {
    if (!reqDraft?.title.trim()) {
      toast('Role title is required.');
      return;
    }

    const payload = {
      ...reqDraft,
      openings: Number(reqDraft.openings) || 1,
      budget_min: reqDraft.budget_min === '' ? null : Number(reqDraft.budget_min),
      budget_max: reqDraft.budget_max === '' ? null : Number(reqDraft.budget_max),
      spend_amount: Number(reqDraft.spend_amount) || 0,
      hires_count: Number(reqDraft.hires_count) || 0
    };

    run(
      () => (editingReqId
        ? updateOwnerRequisition(authToken, editingReqId, payload)
        : createOwnerRequisition(authToken, payload)),
      editingReqId ? 'Requisition updated.' : 'Requisition created.'
    ).then(ok => {
      if (ok) {
        setReqDraft(null);
        setEditingReqId(null);
      }
    });
  };

  const removeRequisition = record => {
    if (!window.confirm(`Delete the ${record.title} requisition?`)) return;
    run(() => deleteOwnerRequisition(authToken, record.requisition_id), 'Requisition deleted.');
  };

  const closeRequisition = record =>
    run(
      () => updateOwnerRequisition(authToken, record.requisition_id, { status: 'closed' }),
      'Requisition closed.'
    );

  const startTemplate = (record = null) => {
    setEditingTemplateId(record?.template_id || null);
    setTemplateDraft(record ? {
      name: record.name || '',
      category: record.category || 'utility',
      language: record.language || 'en',
      header_text: record.header_text || '',
      body: record.body || '',
      footer_text: record.footer_text || '',
      variables: record.variables || '',
      status: record.status || 'draft'
    } : emptyTemplate());
  };

  const saveTemplate = () => {
    if (!templateDraft?.name.trim() || !templateDraft.body.trim()) {
      toast('Template name and body are required.');
      return;
    }

    run(
      () => (editingTemplateId
        ? updateOwnerWhatsappTemplate(authToken, editingTemplateId, templateDraft)
        : createOwnerWhatsappTemplate(authToken, templateDraft)),
      editingTemplateId ? 'Template updated.' : 'Template created.'
    ).then(ok => {
      if (ok) {
        setTemplateDraft(null);
        setEditingTemplateId(null);
      }
    });
  };

  const removeTemplate = record => {
    if (!window.confirm(`Delete template "${record.name}"?`)) return;
    run(() => deleteOwnerWhatsappTemplate(authToken, record.template_id), 'Template deleted.');
  };

  const startBroadcast = (record = null) => {
    setEditingBroadcastId(record?.broadcast_id || null);
    setBroadcastDraft(record ? {
      name: record.name || '',
      template_id: record.template_id ?? '',
      audience: record.audience || '',
      audience_size: record.audience_size ?? '',
      scheduled_at: record.scheduled_at ? String(record.scheduled_at).slice(0, 16) : '',
      status: record.status || 'draft',
      sent_count: record.sent_count ?? '',
      failed_count: record.failed_count ?? ''
    } : emptyBroadcast());
  };

  const saveBroadcast = () => {
    if (!broadcastDraft?.name.trim()) {
      toast('Broadcast name is required.');
      return;
    }

    const payload = {
      ...broadcastDraft,
      template_id: broadcastDraft.template_id === '' ? null : Number(broadcastDraft.template_id),
      audience_size: Number(broadcastDraft.audience_size) || 0,
      sent_count: Number(broadcastDraft.sent_count) || 0,
      failed_count: Number(broadcastDraft.failed_count) || 0,
      scheduled_at: broadcastDraft.scheduled_at || null
    };

    run(
      () => (editingBroadcastId
        ? updateOwnerWhatsappBroadcast(authToken, editingBroadcastId, payload)
        : createOwnerWhatsappBroadcast(authToken, payload)),
      editingBroadcastId ? 'Broadcast updated.' : 'Broadcast scheduled.'
    ).then(ok => {
      if (ok) {
        setBroadcastDraft(null);
        setEditingBroadcastId(null);
      }
    });
  };

  const removeBroadcast = record => {
    if (!window.confirm(`Delete broadcast "${record.name}"?`)) return;
    run(() => deleteOwnerWhatsappBroadcast(authToken, record.broadcast_id), 'Broadcast deleted.');
  };

  const markBroadcastSent = record =>
    run(
      () => updateOwnerWhatsappBroadcast(authToken, record.broadcast_id, {
        status: 'sent',
        sent_count: record.audience_size || record.sent_count || 0
      }),
      'Broadcast marked as sent.'
    );

  const startAssignment = (record = null, influencerId = '') => {
    setEditingAssignmentId(record?.assignment_id || null);
    setAssignmentDraft(record ? {
      influencer_id: record.influencer_id ?? '',
      campaign_id: record.campaign_id ?? '',
      deliverable: record.deliverable || '',
      due_date: shortDate(record.due_date),
      fee_amount: record.fee_amount ?? '',
      status: record.status || 'assigned',
      notes: record.notes || ''
    } : { ...emptyAssignment(), influencer_id: influencerId });
  };

  const saveAssignment = () => {
    if (!assignmentDraft?.influencer_id || !assignmentDraft.deliverable.trim()) {
      toast('Influencer and deliverable are required.');
      return;
    }

    const payload = {
      ...assignmentDraft,
      influencer_id: Number(assignmentDraft.influencer_id),
      campaign_id: assignmentDraft.campaign_id === '' ? null : Number(assignmentDraft.campaign_id),
      fee_amount: assignmentDraft.fee_amount === '' ? null : Number(assignmentDraft.fee_amount),
      due_date: assignmentDraft.due_date || null
    };

    run(
      () => (editingAssignmentId
        ? updateOwnerInstagramAssignment(authToken, editingAssignmentId, payload)
        : createOwnerInstagramAssignment(authToken, payload)),
      editingAssignmentId ? 'Assignment updated.' : 'Assignment created.'
    ).then(ok => {
      if (ok) {
        setAssignmentDraft(null);
        setEditingAssignmentId(null);
      }
    });
  };

  const removeAssignment = record => {
    if (!window.confirm(`Delete this influencer assignment?`)) return;
    run(
      () => deleteOwnerInstagramAssignment(authToken, record.assignment_id),
      'Assignment deleted.'
    );
  };

  const changeAssignmentStatus = (record, status) =>
    run(
      () => updateOwnerInstagramAssignment(authToken, record.assignment_id, { status }),
      'Assignment status updated.'
    );

  const startLead = (record = null) => {
    setEditingLeadId(record?.lead_id || null);
    setLeadDraft(record ? {
      campaign_name: record.campaign_name || '',
      form_name: record.form_name || '',
      full_name: record.full_name || '',
      email: record.email || '',
      phone: record.phone || '',
      city: record.city || '',
      status: record.status || 'new',
      notes: record.notes || ''
    } : emptyLead());
  };

  const saveLead = () => {
    if (!leadDraft?.full_name.trim()) {
      toast('Lead name is required.');
      return;
    }

    run(
      () => (editingLeadId
        ? updateOwnerFacebookLead(authToken, editingLeadId, leadDraft)
        : createOwnerFacebookLead(authToken, leadDraft)),
      editingLeadId ? 'Lead updated.' : 'Lead added.'
    ).then(ok => {
      if (ok) {
        setLeadDraft(null);
        setEditingLeadId(null);
      }
    });
  };

  const removeLead = record => {
    if (!window.confirm(`Delete lead "${record.full_name}"?`)) return;
    run(() => deleteOwnerFacebookLead(authToken, record.lead_id), 'Lead deleted.');
  };

  const changeLeadStatus = (record, status) =>
    run(
      () => updateOwnerFacebookLead(authToken, record.lead_id, { status }),
      'Lead status updated.'
    );

  const startSheet = (record = null) => {
    setEditingSheetId(record?.sheet_connection_id || null);
    setSheetDraft(record ? {
      name: record.name || '',
      spreadsheet_id: record.spreadsheet_id || '',
      sheet_name: record.sheet_name || 'Sheet1',
      target_entity: record.target_entity || 'candidates',
      sync_frequency: record.sync_frequency || 'manual',
      status: record.status || 'paused'
    } : emptySheet());
  };

  const saveSheet = () => {
    if (!sheetDraft?.name.trim() || !sheetDraft.spreadsheet_id.trim()) {
      toast('Connection name and spreadsheet ID are required.');
      return;
    }

    run(
      () => (editingSheetId
        ? updateOwnerSheet(authToken, editingSheetId, sheetDraft)
        : createOwnerSheet(authToken, sheetDraft)),
      editingSheetId ? 'Sheet connection updated.' : 'Sheet connection added.'
    ).then(ok => {
      if (ok) {
        setSheetDraft(null);
        setEditingSheetId(null);
      }
    });
  };

  const removeSheet = record => {
    if (!window.confirm(`Delete sheet connection "${record.name}"?`)) return;
    run(() => deleteOwnerSheet(authToken, record.sheet_connection_id), 'Sheet connection deleted.');
  };

  const syncSheet = record =>
    run(
      () => runOwnerSheetSync(authToken, record.sheet_connection_id, {
        rows_synced: Number(record.last_sync_rows || 0),
        message: 'Manual sync recorded from Owner Console.'
      }),
      'Sync recorded.'
    );

  const startMapping = record => {
    setMappingSheetId(record.sheet_connection_id);
    setMappingRows(
      Object.entries(record.mapping || {}).map(([source, target]) => ({ source, target }))
    );
  };

  const saveMapping = () => {
    if (!mappingSheetId) return;

    const mapping = {};
    for (const row of mappingRows) {
      if (row.source.trim() && row.target.trim()) {
        mapping[row.source.trim()] = row.target.trim();
      }
    }

    setMappingSaving(true);
    updateOwnerSheet(authToken, mappingSheetId, { mapping })
      .then(() => {
        toast('Column mapping saved.');
        setMappingSheetId('');
        setMappingRows([]);
        loadAll();
      })
      .catch(caught => toast(caught.message || 'Unable to save mapping.'))
      .finally(() => setMappingSaving(false));
  };

  const previewImport = () => {
    try {
      const rows = mapCsvRows(importText);
      setImportRows(rows);
      setImportError(rows.length ? '' : 'No data rows were found in the CSV.');
    } catch (caught) {
      setImportRows([]);
      setImportError(caught.message);
    }
  };

  const handleImportFile = async event => {
    const file = event.target.files?.[0];
    if (!file) return;
    setImportText(await file.text());
    setImportError('');
    event.target.value = '';
  };

  const importCandidates = async () => {
    if (!importRows.length) return;

    setBusy(true);
    let imported = 0;
    let failed = 0;

    for (const row of importRows) {
      try {
        await createCandidate(authToken, {
          full_name: row.name,
          email: row.email || null,
          phone: row.phone || null,
          current_job_title: row.role || null,
          experience_years: Number(row.experience) || 0,
          core_skills: row.skills || null,
          expected_ctc: row.ctc === '' ? null : Number(row.ctc),
          currency: 'INR',
          source_platform: 'workindia',
          applied_for: row.role || null,
          hiring_status: mapCandidateStatus(row.status),
          notes: 'Imported from WorkIndia CSV in Owner Console.'
        });
        imported += 1;
      } catch {
        failed += 1;
      }
    }

    setBusy(false);
    setImportText('');
    setImportRows([]);
    toast(
      `${imported} candidate${imported === 1 ? '' : 's'} imported` +
      (failed ? `, ${failed} failed.` : '.')
    );
    loadAll();
  };

  const moveCandidate = (candidate, status) =>
    run(
      () => updateCandidate(authToken, candidate.candidate_id, { hiring_status: status }),
      'Pipeline stage updated.'
    );

  const openInstagramPostEditor = () => setPostDraft(emptyPost());

  const saveInstagramPost = () => {
    const integration = integrationFor('instagram');
    const posts = Array.isArray(integration?.config?.posts) ? integration.config.posts : [];

    const post = {
      ...postDraft,
      likes: Number(postDraft.likes) || 0,
      comments: Number(postDraft.comments) || 0,
      reach: Number(postDraft.reach) || 0,
      saves: Number(postDraft.saves) || 0
    };

    mergeConnectionConfig('instagram', { posts: [post, ...posts] }, 'Post snapshot saved.')
      .then(ok => { if (ok) setPostDraft(null); });
  };

  const saveInstagramMetrics = event => {
    event.preventDefault();
    const form = event.target;
    mergeConnectionConfig('instagram', {
      followers: Number(form.followers.value) || 0,
      reach_30d: Number(form.reach.value) || 0,
      engagement_rate: Number(form.engagement.value) || 0,
      posts_30d: Number(form.posts.value) || 0
    }, 'Instagram snapshot updated.');
  };

  const saveFacebookMetrics = event => {
    event.preventDefault();
    const form = event.target;
    mergeConnectionConfig('facebook', {
      followers: Number(form.followers.value) || 0,
      reach_30d: Number(form.reach.value) || 0,
      leads_30d: Number(form.leads.value) || 0,
      engagement_rate: Number(form.engagement.value) || 0
    }, 'Facebook snapshot updated.');
  };

  const saveWhatsappSettings = event => {
    event.preventDefault();
    const form = event.target;
    mergeConnectionConfig('whatsapp', {
      auto_reply: form.auto_reply.checked,
      opt_out_keyword: form.opt_out_keyword.value,
      default_assignee: form.default_assignee.value,
      business_hours: form.business_hours.value
    }, 'WhatsApp automation saved.');
  };

  if (!isOwner) {
    return (
      <Panel title="Owner Console" desc="This workspace is private to owner accounts." icon={<ShieldCheck size={18} />}>
        <Empty
          title="Owner access required"
          text="Ask the primary owner to grant your account the owner role."
        />
      </Panel>
    );
  }

  const heroStatus = HUBS.map(item => {
    const integration = integrationFor(item.provider);
    return {
      ...item,
      status: integration?.status || 'not_connected',
      account: integration?.account_name
    };
  });

  const renderImportTab = () => (
    <>
      <Panel
        title="Import candidates from WorkIndia"
        desc="Upload a WorkIndia export or paste CSV rows, preview the mapping, then import into Recruitment."
        icon={<Upload size={17} />}
      >
        <div className="owner-grid-2">
          <div className="owner-upload-card">
            <b>Step 1 · Provide the file</b>
            <label className="owner-file">
              <Upload size={16} />
              <span>Choose CSV file</span>
              <input type="file" accept=".csv,text/csv" onChange={handleImportFile} />
            </label>
            <span className="owner-muted">Or paste rows below. Required column: Name.</span>
            <textarea
              rows="7"
              value={importText}
              onChange={event => setImportText(event.target.value)}
              placeholder={'Name,Email,Phone,Role,Experience,CTC,Skills,Status\nRahul P.,rahul@example.com,+919876543210,Graphic Designer,3,450000,Photoshop,Shortlisted'}
            />
            <div className="owner-form-actions">
              <button type="button" className="btn btn-outline btn-sm" onClick={previewImport}>
                <Eye size={13} /> Preview
              </button>
            </div>
            {importError && <span className="owner-error">{importError}</span>}
          </div>

          <div className="owner-upload-card">
            <b>Step 2 · Preview & import</b>
            {importRows.length === 0 ? (
              <Empty
                title="Nothing to preview yet"
                text="Choose a CSV or paste rows, then press Preview. WorkIndia source is applied automatically."
              />
            ) : (
              <>
                <div className="owner-import-summary">
                  <span><b>{importRows.length}</b> rows ready</span>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={importCandidates}
                    disabled={busy}
                  >
                    <Upload size={13} /> {busy ? 'Importing…' : `Import ${importRows.length}`}
                  </button>
                </div>
                <div className="owner-table-wrap owner-import-preview">
                  <table className="owner-table">
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Role</th>
                        <th>Experience</th>
                        <th>Expected CTC</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {importRows.slice(0, 25).map((row, index) => (
                        <tr key={`${row.name}-${index}`}>
                          <td>{row.name}</td>
                          <td>{row.role || '—'}</td>
                          <td>{row.experience || '—'}</td>
                          <td>{row.ctc ? formatMoney(row.ctc) : '—'}</td>
                          <td>{titleCase(row.status || 'New')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      </Panel>

      <Panel
        title="Recent WorkIndia candidates"
        desc="Candidates already imported into the recruitment pipeline."
        icon={<BriefcaseBusiness size={17} />}
        actions={<span className="owner-count">{workIndiaCandidates.length} total</span>}
      >
        {workIndiaCandidates.length === 0 ? (
          <Empty title="No WorkIndia candidates yet" text="Import a CSV above to create the first set." />
        ) : (
          <div className="owner-table-wrap">
            <table className="owner-table">
              <thead>
                <tr>
                  <th>Candidate</th>
                  <th>Applied for</th>
                  <th>Experience</th>
                  <th>Expected CTC</th>
                  <th>Stage</th>
                  <th>Imported</th>
                </tr>
              </thead>
              <tbody>
                {workIndiaCandidates.slice(0, 10).map(candidate => (
                  <tr key={candidate.candidate_id}>
                    <td>
                      <div className="owner-cell-main">
                        <b>{candidate.full_name}</b>
                        <small>{candidate.email || candidate.phone || '—'}</small>
                      </div>
                    </td>
                    <td>{candidate.applied_for || candidate.current_job_title || '—'}</td>
                    <td>{Number(candidate.experience_years) || 0} yrs</td>
                    <td>{candidate.expected_ctc ? formatMoney(candidate.expected_ctc) : '—'}</td>
                    <td><Pill value={candidate.hiring_status} label={titleCase(candidate.hiring_status)} /></td>
                    <td>{formatDate(candidate.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  );

  const renderRequisitionsTab = () => (
    <>
      <div className="owner-kpis">
        <Kpi label="Open roles" value={requisitionTotals.openRoles} hint="Requisitions accepting candidates" icon={<BriefcaseBusiness size={16} />} />
        <Kpi label="Open seats" value={requisitionTotals.openSeats} hint="Total approved openings" icon={<Users size={16} />} />
        <Kpi label="Hiring spend" value={formatMoney(requisitionTotals.spend, true)} hint="Recorded across all roles" icon={<IndianRupee size={16} />} />
        <Kpi label="Hires made" value={requisitionTotals.hires} hint={requisitionTotals.hires ? `${formatMoney(requisitionTotals.costPerHire)} per hire` : 'Add hires to see cost per hire'} icon={<Target size={16} />} />
      </div>

      <Panel
        title="Requisitions & jobs"
        desc="Create the roles WorkIndia should advertise, then track seats, budgets and spend against each one."
        icon={<BriefcaseBusiness size={17} />}
        actions={
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => startRequisition()}
            disabled={Boolean(reqDraft)}
          >
            <Plus size={13} /> Add requisition
          </button>
        }
      >
        {reqDraft && (
          <Editor
            title={editingReqId ? 'Edit requisition' : 'New requisition'}
            onCancel={() => { setReqDraft(null); setEditingReqId(null); }}
            onSave={saveRequisition}
            busy={busy}
            saveLabel={editingReqId ? 'Update role' : 'Create role'}
          >
            <div className="owner-form">
              <label className="full">Role title *
                <input value={reqDraft.title} onChange={event => setReqDraft(old => ({ ...old, title: event.target.value }))} placeholder="e.g. Graphic Designer" />
              </label>
              <label>Department
                <input value={reqDraft.department} onChange={event => setReqDraft(old => ({ ...old, department: event.target.value }))} placeholder="Creative" />
              </label>
              <label>Location
                <input value={reqDraft.location} onChange={event => setReqDraft(old => ({ ...old, location: event.target.value }))} placeholder="Mumbai / Remote" />
              </label>
              <label>Employment type
                <select value={reqDraft.employment_type} onChange={event => setReqDraft(old => ({ ...old, employment_type: event.target.value }))}>
                  <option value="full_time">Full time</option>
                  <option value="part_time">Part time</option>
                  <option value="contract">Contract</option>
                  <option value="intern">Intern</option>
                </select>
              </label>
              <label>Openings
                <input type="number" min="1" value={reqDraft.openings} onChange={event => setReqDraft(old => ({ ...old, openings: event.target.value }))} />
              </label>
              <label>Budget min (₹)
                <input type="number" min="0" value={reqDraft.budget_min} onChange={event => setReqDraft(old => ({ ...old, budget_min: event.target.value }))} />
              </label>
              <label>Budget max (₹)
                <input type="number" min="0" value={reqDraft.budget_max} onChange={event => setReqDraft(old => ({ ...old, budget_max: event.target.value }))} />
              </label>
              <label>Actual spend (₹)
                <input type="number" min="0" value={reqDraft.spend_amount} onChange={event => setReqDraft(old => ({ ...old, spend_amount: event.target.value }))} placeholder="Job ads, agency, referrals" />
              </label>
              <label>Hires made
                <input type="number" min="0" value={reqDraft.hires_count} onChange={event => setReqDraft(old => ({ ...old, hires_count: event.target.value }))} />
              </label>
              <label>Priority
                <select value={reqDraft.priority} onChange={event => setReqDraft(old => ({ ...old, priority: event.target.value }))}>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </label>
              <label>Status
                <select value={reqDraft.status} onChange={event => setReqDraft(old => ({ ...old, status: event.target.value }))}>
                  <option value="draft">Draft</option>
                  <option value="open">Open</option>
                  <option value="paused">Paused</option>
                  <option value="closed">Closed</option>
                  <option value="filled">Filled</option>
                </select>
              </label>
              <label>Source
                <input value={reqDraft.source} onChange={event => setReqDraft(old => ({ ...old, source: event.target.value }))} placeholder="WorkIndia" />
              </label>
              <label className="full">Job link
                <input value={reqDraft.job_link} onChange={event => setReqDraft(old => ({ ...old, job_link: event.target.value }))} placeholder="https://www.workindia.in/job/..." />
              </label>
              <label className="full">Description
                <textarea rows="3" value={reqDraft.description} onChange={event => setReqDraft(old => ({ ...old, description: event.target.value }))} placeholder="Responsibilities, must-have skills, interview process…" />
              </label>
            </div>
          </Editor>
        )}

        {requisitions.length === 0 ? (
          <Empty
            title="No requisitions yet"
            text="Add the first role so WorkIndia imports, pipeline and cost-per-hire have a home."
            action={
              <button type="button" className="btn btn-primary btn-sm" onClick={() => startRequisition()}>
                <Plus size={13} /> Add requisition
              </button>
            }
          />
        ) : (
          <div className="owner-table-wrap">
            <table className="owner-table">
              <thead>
                <tr>
                  <th>Role</th>
                  <th>Location</th>
                  <th>Openings</th>
                  <th>Budget</th>
                  <th>Spend / Hires</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {requisitions.map(record => (
                  <tr key={record.requisition_id}>
                    <td>
                      <div className="owner-cell-main">
                        <b>{record.title}</b>
                        <small>{record.department || 'No department'} · {titleCase(record.employment_type)}</small>
                        {record.job_link && (
                          <a href={record.job_link} target="_blank" rel="noreferrer" className="owner-link">
                            <Link2 size={11} /> Job link
                          </a>
                        )}
                      </div>
                    </td>
                    <td>{record.location || '—'}</td>
                    <td>{record.openings}</td>
                    <td>
                      {record.budget_min || record.budget_max
                        ? `${record.budget_min ? formatMoney(record.budget_min, true) : '—'} – ${record.budget_max ? formatMoney(record.budget_max, true) : '—'}`
                        : '—'}
                    </td>
                    <td>
                      <div className="owner-cell-main">
                        <b>{formatMoney(record.spend_amount, true)}</b>
                        <small>{record.hires_count} hire{Number(record.hires_count) === 1 ? '' : 's'}</small>
                      </div>
                    </td>
                    <td><Pill value={record.priority} /></td>
                    <td><Pill value={record.status} /></td>
                    <td>
                      <div className="owner-actions">
                        <button type="button" className="owner-icon-btn" title="Edit" onClick={() => startRequisition(record)}>
                          <Pencil size={13} />
                        </button>
                        {record.status !== 'closed' && (
                          <button type="button" className="owner-icon-btn" title="Close role" onClick={() => closeRequisition(record)}>
                            <CheckCircle2 size={13} />
                          </button>
                        )}
                        <button type="button" className="owner-icon-btn danger" title="Delete" onClick={() => removeRequisition(record)}>
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  );

  const renderPipelineTab = () => (
    <Panel
      title="Hiring pipeline"
      desc="Every candidate by stage. Move a candidate with the stage selector on the card."
      icon={<Users size={17} />}
      actions={
        <div className="owner-inline-actions">
          <select value={pipelineSource} onChange={event => setPipelineSource(event.target.value)}>
            <option value="all">All sources ({candidates.length})</option>
            <option value="workindia">WorkIndia ({workIndiaCandidates.length})</option>
            <option value="linkedin">LinkedIn</option>
            <option value="indeed">Indeed</option>
            <option value="referral">Referral</option>
            <option value="website">Website</option>
          </select>
          <button type="button" className="btn btn-outline btn-sm" onClick={loadAll} disabled={loading}>
            <RefreshCw size={13} /> Refresh
          </button>
        </div>
      }
    >
      {candidates.length === 0 ? (
        <Empty title="Pipeline is empty" text="Import candidates from WorkIndia or add them in Recruitment." />
      ) : (
        <div className="owner-pipeline">
          {pipeline.map(stage => (
            <div className="owner-pipeline-col" key={stage.key}>
              <div className="owner-pipeline-head">
                <b>{stage.label}</b>
                <span>{stage.candidates.length}</span>
              </div>
              <div className="owner-pipeline-list">
                {stage.candidates.length === 0 ? (
                  <span className="owner-muted">No candidates</span>
                ) : stage.candidates.map(candidate => (
                  <div className="owner-cand-card" key={candidate.candidate_id}>
                    <b>{candidate.full_name}</b>
                    <small>{candidate.applied_for || candidate.current_job_title || 'Role not set'}</small>
                    <small>{titleCase(candidate.source_platform)} · {Number(candidate.experience_years) || 0} yrs</small>
                    <select
                      value={candidate.hiring_status}
                      onChange={event => moveCandidate(candidate, event.target.value)}
                      disabled={busy}
                    >
                      {STAGES.map(option => (
                        <option key={option.key} value={option.key}>{option.label}</option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </Panel>
  );

  const renderCostTab = () => (
    <>
      <div className="owner-kpis">
        <Kpi label="Total hiring spend" value={formatMoney(requisitionTotals.spend, true)} hint="Across all requisitions" icon={<IndianRupee size={16} />} />
        <Kpi label="Total hires" value={requisitionTotals.hires} hint="Recorded on requisitions" icon={<Users size={16} />} />
        <Kpi label="Cost per hire" value={requisitionTotals.hires ? formatMoney(requisitionTotals.costPerHire) : '—'} hint={requisitionTotals.hires ? 'Spend ÷ hires' : 'Add hires to calculate'} icon={<Target size={16} />} />
        <Kpi label="Cost per open seat" value={requisitionTotals.openSeats ? formatMoney(requisitionTotals.spend / requisitionTotals.openSeats) : '—'} hint="Current open seats" icon={<BriefcaseBusiness size={16} />} />
      </div>

      <div className="owner-grid-2">
        <Panel title="Cost by requisition" desc="Update spend and hires from the requisition editor to keep this live." icon={<IndianRupee size={17} />}>
          {requisitions.length === 0 ? (
            <Empty title="No cost data yet" text="Add requisitions with spend and hires to see cost per hire." />
          ) : (
            <div className="owner-table-wrap">
              <table className="owner-table">
                <thead>
                  <tr>
                    <th>Role</th>
                    <th>Spend</th>
                    <th>Hires</th>
                    <th>Cost / hire</th>
                  </tr>
                </thead>
                <tbody>
                  {requisitions.map(record => (
                    <tr key={record.requisition_id}>
                      <td><b>{record.title}</b></td>
                      <td>{formatMoney(record.spend_amount)}</td>
                      <td>{record.hires_count}</td>
                      <td>
                        {Number(record.hires_count) > 0
                          ? formatMoney(Number(record.spend_amount || 0) / Number(record.hires_count))
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        <Panel title="Source mix" desc="How many candidates and hires each source is producing." icon={<Target size={17} />}>
          {sourceMix.length === 0 ? (
            <Empty title="No candidates yet" text="Source performance appears as candidates enter the system." />
          ) : (
            <div className="owner-source-list">
              {sourceMix.map(item => (
                <div className="owner-source-row" key={item.source}>
                  <div>
                    <b>{titleCase(item.source)}</b>
                    <small>{item.hired} hired of {item.total}</small>
                  </div>
                  <div className="owner-source-bar">
                    <span style={{ width: `${Math.min(100, item.total ? (item.hired / item.total) * 100 : 0)}%` }} />
                  </div>
                  <strong>{item.total ? Math.round((item.hired / item.total) * 100) : 0}%</strong>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </>
  );

  const renderConnectionCard = (provider, fields, note) => {
    const integration = integrationFor(provider);
    const isOpen = Boolean(showConnectionEditor[provider]);

    return (
      <div className="owner-conn-card">
        <div className="owner-conn-head">
          <div className="owner-conn-title">
            <StatusDot status={integration?.status} />
            <div>
              <b>{integration?.account_name || 'Not connected'}</b>
              <small>
                {integration?.external_id ? `ID ${integration.external_id}` : 'No account linked'}
                {' · '}<Pill value={integration?.status || 'not_connected'} />
              </small>
            </div>
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => openConnectionEditor(provider)}>
            {isOpen ? 'Hide' : integration?.status === 'connected' ? 'Manage' : 'Connect'}
          </button>
        </div>

        {isOpen && (
          <form
            className="owner-form owner-connection-form"
            onSubmit={async event => {
              event.preventDefault();
              const form = event.target;
              const config = {};
              for (const field of fields) {
                if (field.type === 'checkbox') {
                  config[field.key] = form[field.key].checked;
                } else if (field.type === 'number') {
                  config[field.key] = Number(form[field.key].value) || 0;
                } else {
                  config[field.key] = form[field.key].value;
                }
              }
              await saveConnection(provider, {
                account_name: form.account_name.value,
                external_id: form.external_id.value,
                status: 'connected',
                config
              });
            }}
          >
            <label>Account name
              <input name="account_name" defaultValue={integration?.account_name || ''} placeholder="Display name" />
            </label>
            <label>External account ID
              <input name="external_id" defaultValue={integration?.external_id || ''} placeholder="ID from the provider" />
            </label>
            {fields.map(field => (
              <label key={field.key} className={field.full ? 'full' : ''}>
                {field.label}
                {field.type === 'checkbox' ? (
                  <input
                    type="checkbox"
                    name={field.key}
                    defaultChecked={Boolean(integration?.config?.[field.key])}
                  />
                ) : (
                  <input
                    type={field.type || 'text'}
                    name={field.key}
                    defaultValue={integration?.config?.[field.key] ?? ''}
                    placeholder={field.placeholder || ''}
                  />
                )}
              </label>
            ))}
            <div className="owner-form-actions full">
              {integration?.status === 'connected' && (
                <button type="button" className="btn btn-outline btn-sm" onClick={() => disconnectConnection(provider)}>
                  Disconnect
                </button>
              )}
              <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
                <Save size={13} /> Save connection
              </button>
            </div>
          </form>
        )}

        {note && <span className="owner-muted">{note}</span>}
        <div className="owner-webhook">
          <span>Webhook</span>
          <code>{`${API_BASE_URL}/api/webhooks/${provider}`}</code>
        </div>
        <span className="owner-muted">
          Secrets stay in server environment variables. This console stores only the account metadata needed to identify the connection.
        </span>
      </div>
    );
  };

  const renderWhatsappTab = () => {
    if (tab === 'Conversations') {
      const integration = integrationFor('whatsapp');

      return (
        <Panel title="WhatsApp conversations" desc="Inbox activity from the WhatsApp Business number." icon={<MessageCircle size={17} />}>
          <div className="owner-kpis">
            <Kpi label="Connected number" value={integration?.account_name || 'Not connected'} hint={integration?.external_id || 'Link a number in Settings'} />
            <Kpi label="Open chats" value="0" hint="Synced via Cloud API webhook" />
            <Kpi label="Unread" value="0" hint="No pending replies" />
            <Kpi label="Auto-reply" value={integration?.config?.auto_reply ? 'On' : 'Off'} hint="Configure in Settings" />
          </div>
          {integration?.status === 'connected' ? (
            <Empty
              title="No conversations synced yet"
              text="Once the WhatsApp Cloud API webhook and access token are configured, inbound messages will appear here with assignment and reply controls."
              action={<button type="button" className="btn btn-outline btn-sm" onClick={() => setTab('Settings')}>Open Settings</button>}
            />
          ) : (
            <Empty
              title="Connect WhatsApp Business"
              text="Add the business account ID and phone number to start receiving conversations, then configure the webhook token."
              action={<button type="button" className="btn btn-primary btn-sm" onClick={() => setTab('Settings')}>Connect account</button>}
            />
          )}
        </Panel>
      );
    }

    if (tab === 'Templates') {
      return (
        <Panel
          title="Message templates"
          desc="Reusable Cloud API templates for interviews, offers and reminders. Keep placeholders in {{1}} format."
          icon={<MessageCircle size={17} />}
          actions={
            <button type="button" className="btn btn-primary btn-sm" onClick={() => startTemplate()} disabled={Boolean(templateDraft)}>
              <Plus size={13} /> New template
            </button>
          }
        >
          <div className="owner-kpis">
            <Kpi label="Templates" value={templates.length} hint="All categories" />
            <Kpi label="Approved" value={templates.filter(item => item.status === 'approved').length} hint="Ready for broadcasts" />
            <Kpi label="Pending" value={templates.filter(item => item.status === 'pending').length} hint="Awaiting Meta review" />
            <Kpi label="Drafts" value={templates.filter(item => item.status === 'draft').length} hint="Not submitted yet" />
          </div>

          {templateDraft && (
            <Editor
              title={editingTemplateId ? 'Edit template' : 'New template'}
              onCancel={() => { setTemplateDraft(null); setEditingTemplateId(null); }}
              onSave={saveTemplate}
              busy={busy}
              saveLabel={editingTemplateId ? 'Update template' : 'Save template'}
            >
              <div className="owner-form">
                <label>Template name *
                  <input value={templateDraft.name} onChange={event => setTemplateDraft(old => ({ ...old, name: event.target.value }))} placeholder="e.g. Interview Invitation" />
                </label>
                <label>Category
                  <select value={templateDraft.category} onChange={event => setTemplateDraft(old => ({ ...old, category: event.target.value }))}>
                    <option value="utility">Utility</option>
                    <option value="marketing">Marketing</option>
                    <option value="authentication">Authentication</option>
                  </select>
                </label>
                <label>Language
                  <input value={templateDraft.language} onChange={event => setTemplateDraft(old => ({ ...old, language: event.target.value }))} placeholder="en" />
                </label>
                <label>Status
                  <select value={templateDraft.status} onChange={event => setTemplateDraft(old => ({ ...old, status: event.target.value }))}>
                    <option value="draft">Draft</option>
                    <option value="pending">Pending review</option>
                    <option value="approved">Approved</option>
                    <option value="rejected">Rejected</option>
                    <option value="paused">Paused</option>
                  </select>
                </label>
                <label className="full">Header
                  <input value={templateDraft.header_text} onChange={event => setTemplateDraft(old => ({ ...old, header_text: event.target.value }))} placeholder="Optional heading" />
                </label>
                <label className="full">Body *
                  <textarea rows="4" value={templateDraft.body} onChange={event => setTemplateDraft(old => ({ ...old, body: event.target.value }))} placeholder="Hi {{1}}, your interview for {{2}} is on {{3}}. Reply YES to confirm." />
                </label>
                <label>Footer
                  <input value={templateDraft.footer_text} onChange={event => setTemplateDraft(old => ({ ...old, footer_text: event.target.value }))} placeholder="Brandorra Digital" />
                </label>
                <label className="full">Variable guide
                  <input value={templateDraft.variables} onChange={event => setTemplateDraft(old => ({ ...old, variables: event.target.value }))} placeholder="1=Name, 2=Role, 3=Date" />
                </label>
              </div>
            </Editor>
          )}

          {templates.length === 0 ? (
            <Empty title="No templates yet" text="Create a template so interview, offer and shift messages stay consistent." />
          ) : (
            <div className="owner-table-wrap">
              <table className="owner-table">
                <thead>
                  <tr>
                    <th>Template</th>
                    <th>Body preview</th>
                    <th>Variables</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {templates.map(record => (
                    <tr key={record.template_id}>
                      <td>
                        <div className="owner-cell-main">
                          <b>{record.name}</b>
                          <small>{titleCase(record.category)} · {record.language}</small>
                        </div>
                      </td>
                      <td className="owner-clamp">{record.body}</td>
                      <td>{record.variables || '—'}</td>
                      <td><Pill value={record.status} /></td>
                      <td>
                        <div className="owner-actions">
                          <button type="button" className="owner-icon-btn" title="Edit" onClick={() => startTemplate(record)}>
                            <Pencil size={13} />
                          </button>
                          <button type="button" className="owner-icon-btn danger" title="Delete" onClick={() => removeTemplate(record)}>
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      );
    }

    if (tab === 'Broadcasts') {
      return (
        <Panel
          title="Broadcasts"
          desc="Plan template-led campaigns to candidates, employees or client lists."
          icon={<Send size={17} />}
          actions={
            <button type="button" className="btn btn-primary btn-sm" onClick={() => startBroadcast()} disabled={Boolean(broadcastDraft)}>
              <Plus size={13} /> Schedule broadcast
            </button>
          }
        >
          <div className="owner-kpis">
            <Kpi label="Broadcasts" value={broadcasts.length} hint="All statuses" />
            <Kpi label="Scheduled" value={broadcasts.filter(item => item.status === 'scheduled').length} hint="Waiting to send" />
            <Kpi label="Sent" value={broadcasts.filter(item => item.status === 'sent').length} hint="Completed batches" />
            <Kpi label="Messages sent" value={broadcasts.reduce((sum, item) => sum + Number(item.sent_count || 0), 0)} hint="Lifetime" />
          </div>

          {broadcastDraft && (
            <Editor
              title={editingBroadcastId ? 'Edit broadcast' : 'New broadcast'}
              onCancel={() => { setBroadcastDraft(null); setEditingBroadcastId(null); }}
              onSave={saveBroadcast}
              busy={busy}
              saveLabel={editingBroadcastId ? 'Update broadcast' : 'Schedule broadcast'}
            >
              <div className="owner-form">
                <label>Name *
                  <input value={broadcastDraft.name} onChange={event => setBroadcastDraft(old => ({ ...old, name: event.target.value }))} placeholder="e.g. December interview drive" />
                </label>
                <label>Template
                  <select value={broadcastDraft.template_id} onChange={event => setBroadcastDraft(old => ({ ...old, template_id: event.target.value }))}>
                    <option value="">No template</option>
                    {templates.map(template => (
                      <option key={template.template_id} value={template.template_id}>
                        {template.name} ({template.status})
                      </option>
                    ))}
                  </select>
                </label>
                <label>Audience
                  <input value={broadcastDraft.audience} onChange={event => setBroadcastDraft(old => ({ ...old, audience: event.target.value }))} placeholder="e.g. Shortlisted designers" />
                </label>
                <label>Audience size
                  <input type="number" min="0" value={broadcastDraft.audience_size} onChange={event => setBroadcastDraft(old => ({ ...old, audience_size: event.target.value }))} />
                </label>
                <label>Scheduled at
                  <input type="datetime-local" value={broadcastDraft.scheduled_at} onChange={event => setBroadcastDraft(old => ({ ...old, scheduled_at: event.target.value }))} />
                </label>
                <label>Status
                  <select value={broadcastDraft.status} onChange={event => setBroadcastDraft(old => ({ ...old, status: event.target.value }))}>
                    <option value="draft">Draft</option>
                    <option value="scheduled">Scheduled</option>
                    <option value="sending">Sending</option>
                    <option value="sent">Sent</option>
                    <option value="failed">Failed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </label>
                <label>Sent count
                  <input type="number" min="0" value={broadcastDraft.sent_count} onChange={event => setBroadcastDraft(old => ({ ...old, sent_count: event.target.value }))} />
                </label>
                <label>Failed count
                  <input type="number" min="0" value={broadcastDraft.failed_count} onChange={event => setBroadcastDraft(old => ({ ...old, failed_count: event.target.value }))} />
                </label>
              </div>
            </Editor>
          )}

          {broadcasts.length === 0 ? (
            <Empty title="No broadcasts yet" text="Pick a template and schedule the first candidate or employee broadcast." />
          ) : (
            <div className="owner-table-wrap">
              <table className="owner-table">
                <thead>
                  <tr>
                    <th>Broadcast</th>
                    <th>Template</th>
                    <th>Audience</th>
                    <th>Scheduled</th>
                    <th>Status</th>
                    <th>Sent / Failed</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {broadcasts.map(record => (
                    <tr key={record.broadcast_id}>
                      <td><b>{record.name}</b></td>
                      <td>{record.template_name || '—'}</td>
                      <td>
                        <div className="owner-cell-main">
                          <b>{record.audience || '—'}</b>
                          <small>{record.audience_size} recipients</small>
                        </div>
                      </td>
                      <td>{record.scheduled_at ? formatDateTime(record.scheduled_at) : '—'}</td>
                      <td><Pill value={record.status} /></td>
                      <td>{record.sent_count} / {record.failed_count}</td>
                      <td>
                        <div className="owner-actions">
                          {record.status !== 'sent' && (
                            <button type="button" className="owner-icon-btn" title="Mark sent" onClick={() => markBroadcastSent(record)}>
                              <Send size={13} />
                            </button>
                          )}
                          <button type="button" className="owner-icon-btn" title="Edit" onClick={() => startBroadcast(record)}>
                            <Pencil size={13} />
                          </button>
                          <button type="button" className="owner-icon-btn danger" title="Delete" onClick={() => removeBroadcast(record)}>
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      );
    }

    return (
      <>
        <Panel title="WhatsApp settings" desc="Connect the business number and keep automation friendly and compliant." icon={<MessageCircle size={17} />}>
          {renderConnectionCard('whatsapp', [
            { key: 'business_account_id', label: 'WhatsApp Business Account ID', placeholder: 'WABA ID' },
            { key: 'webhook_verify_token', label: 'Webhook verify token', placeholder: 'Shared secret' },
            { key: 'opt_out_keyword', label: 'Opt-out keyword', placeholder: 'STOP' },
            { key: 'default_assignee', label: 'Default assignee' },
            { key: 'auto_reply', label: 'Enable auto-reply outside business hours', type: 'checkbox', full: true }
          ], 'Connect only the metadata here. Add the access token to the server environment before enabling the webhook.')}
        </Panel>

        <Panel title="Automation defaults" desc="Saved to the connection config and used by the webhook worker." icon={<Send size={17} />}>
          <form className="owner-form" onSubmit={saveWhatsappSettings}>
            <label>Opt-out keyword
              <input name="opt_out_keyword" defaultValue={integrationFor('whatsapp')?.config?.opt_out_keyword || 'STOP'} />
            </label>
            <label>Default assignee
              <input name="default_assignee" defaultValue={integrationFor('whatsapp')?.config?.default_assignee || ''} placeholder="HR / Owner" />
            </label>
            <label>Business hours
              <input name="business_hours" defaultValue={integrationFor('whatsapp')?.config?.business_hours || '10:00-19:00 IST'} />
            </label>
            <label className="full owner-check">
              <input type="checkbox" name="auto_reply" defaultChecked={Boolean(integrationFor('whatsapp')?.config?.auto_reply)} />
              Send an automatic acknowledgement outside business hours
            </label>
            <div className="owner-form-actions full">
              <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
                <Save size={13} /> Save automation
              </button>
            </div>
          </form>
        </Panel>
      </>
    );
  };

  const renderInstagramTab = () => {
    if (tab === 'Connected Account') {
      const integration = integrationFor('instagram');
      return (
        <Panel title="Instagram connected account" desc="Link the business account used for publishing, DMs and insights." icon={<Camera size={17} />}>
          <div className="owner-kpis">
            <Kpi label="Account" value={integration?.account_name || 'Not connected'} hint={integration?.config?.username ? `@${integration.config.username}` : 'Link the business profile'} />
            <Kpi label="Followers" value={integration?.config?.followers || 0} hint="Manual or API snapshot" />
            <Kpi label="Reach (30d)" value={integration?.config?.reach_30d || 0} />
            <Kpi label="Engagement" value={`${integration?.config?.engagement_rate || 0}%`} hint="Average rate" />
          </div>
          {renderConnectionCard('instagram', [
            { key: 'username', label: 'Instagram username', placeholder: 'brandorra' },
            { key: 'page_id', label: 'Linked Facebook page ID' },
            { key: 'token_last4', label: 'Access token hint (last 4 chars)', placeholder: '••••' }
          ], 'Use a business or creator account. Publishing and DM sync need a Meta app review.')}
        </Panel>
      );
    }

    if (tab === 'Posts & Insights') {
      const integration = integrationFor('instagram');
      const posts = Array.isArray(integration?.config?.posts) ? integration.config.posts : [];

      return (
        <>
          <div className="owner-kpis">
            <Kpi label="Followers" value={integration?.config?.followers || 0} hint="Update the snapshot below" />
            <Kpi label="Reach (30d)" value={integration?.config?.reach_30d || 0} />
            <Kpi label="Engagement rate" value={`${integration?.config?.engagement_rate || 0}%`} />
            <Kpi label="Posts logged" value={posts.length} hint="Manual post snapshots" />
          </div>

          <div className="owner-grid-2">
            <Panel title="Update account snapshot" desc="Keep headline numbers current until the Graph API sync is enabled." icon={<Camera size={17} />}>
              <form className="owner-form" onSubmit={saveInstagramMetrics}>
                <label>Followers
                  <input type="number" name="followers" min="0" defaultValue={integration?.config?.followers || ''} />
                </label>
                <label>Reach (30 days)
                  <input type="number" name="reach" min="0" defaultValue={integration?.config?.reach_30d || ''} />
                </label>
                <label>Engagement rate (%)
                  <input type="number" name="engagement" min="0" step="0.01" defaultValue={integration?.config?.engagement_rate || ''} />
                </label>
                <label>Posts (30 days)
                  <input type="number" name="posts" min="0" defaultValue={integration?.config?.posts_30d || ''} />
                </label>
                <div className="owner-form-actions full">
                  <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
                    <Save size={13} /> Save snapshot
                  </button>
                </div>
              </form>
            </Panel>

            <Panel
              title="Post performance log"
              desc="Log a post and its key metrics for influencer and content reviews."
              icon={<Eye size={17} />}
              actions={
                <button type="button" className="btn btn-outline btn-sm" onClick={openInstagramPostEditor} disabled={Boolean(postDraft)}>
                  <Plus size={13} /> Add post
                </button>
              }
            >
              {postDraft && (
                <Editor
                  title="Add post snapshot"
                  onCancel={() => setPostDraft(null)}
                  onSave={saveInstagramPost}
                  busy={busy}
                  saveLabel="Save post"
                >
                  <div className="owner-form">
                    <label className="full">Caption
                      <input value={postDraft.caption} onChange={event => setPostDraft(old => ({ ...old, caption: event.target.value }))} placeholder="Campaign or post title" />
                    </label>
                    <label>Posted on
                      <input type="date" value={postDraft.posted_at} onChange={event => setPostDraft(old => ({ ...old, posted_at: event.target.value }))} />
                    </label>
                    <label>Media type
                      <select value={postDraft.media_type} onChange={event => setPostDraft(old => ({ ...old, media_type: event.target.value }))}>
                        <option value="reel">Reel</option>
                        <option value="image">Image</option>
                        <option value="carousel">Carousel</option>
                        <option value="story">Story</option>
                      </select>
                    </label>
                    <label>Likes
                      <input type="number" min="0" value={postDraft.likes} onChange={event => setPostDraft(old => ({ ...old, likes: event.target.value }))} />
                    </label>
                    <label>Comments
                      <input type="number" min="0" value={postDraft.comments} onChange={event => setPostDraft(old => ({ ...old, comments: event.target.value }))} />
                    </label>
                    <label>Reach
                      <input type="number" min="0" value={postDraft.reach} onChange={event => setPostDraft(old => ({ ...old, reach: event.target.value }))} />
                    </label>
                    <label>Saves
                      <input type="number" min="0" value={postDraft.saves} onChange={event => setPostDraft(old => ({ ...old, saves: event.target.value }))} />
                    </label>
                  </div>
                </Editor>
              )}

              {posts.length === 0 ? (
                <Empty title="No posts logged" text="Add a post snapshot to track performance without waiting for API access." />
              ) : (
                <div className="owner-table-wrap">
                  <table className="owner-table">
                    <thead>
                      <tr>
                        <th>Post</th>
                        <th>Type</th>
                        <th>Likes</th>
                        <th>Comments</th>
                        <th>Reach</th>
                        <th>Saves</th>
                      </tr>
                    </thead>
                    <tbody>
                      {posts.map((post, index) => (
                        <tr key={`${post.caption}-${index}`}>
                          <td>
                            <div className="owner-cell-main">
                              <b>{post.caption || 'Untitled post'}</b>
                              <small>{post.posted_at ? formatDate(post.posted_at) : 'Date not set'}</small>
                            </div>
                          </td>
                          <td>{titleCase(post.media_type)}</td>
                          <td>{post.likes || 0}</td>
                          <td>{post.comments || 0}</td>
                          <td>{post.reach || 0}</td>
                          <td>{post.saves || 0}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>
          </div>
        </>
      );
    }

    if (tab === 'Direct Messages') {
      const integration = integrationFor('instagram');

      return (
        <Panel title="Direct messages" desc="Instagram DM inbox and assignment rules." icon={<MessageCircle size={17} />}>
          <div className="owner-kpis">
            <Kpi label="Account" value={integration?.account_name || 'Not connected'} hint="Business account" />
            <Kpi label="Open DMs" value="0" hint="Synced through Meta webhooks" />
            <Kpi label="Auto-route" value={integration?.config?.dm_auto_route ? 'On' : 'Off'} hint="Influencer enquiries" />
            <Kpi label="Response SLA" value={integration?.config?.dm_sla || '24h'} />
          </div>
          <Empty
            title="DM inbox is ready to connect"
            text="Connect the Instagram account with messaging permissions. Until then, use the influencer lookup and assignments tabs to keep creator work moving."
            action={<button type="button" className="btn btn-outline btn-sm" onClick={() => setTab('Influencer Lookup')}>Open influencer lookup</button>}
          />
        </Panel>
      );
    }

    if (tab === 'Influencer Lookup') {
      return (
        <Panel
          title="Influencer lookup"
          desc="Search the creator database by name, niche or location and assign them directly to campaign work."
          icon={<Search size={17} />}
          actions={
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setTab('Assignments')}>
              View assignments
            </button>
          }
        >
          <div className="owner-search">
            <Search size={15} />
            <input
              value={influencerQuery}
              onChange={event => setInfluencerQuery(event.target.value)}
              placeholder="Search by name, niche or city…"
            />
            <span>{filteredInfluencers.length} creators</span>
          </div>
          {filteredInfluencers.length === 0 ? (
            <Empty title="No influencers found" text="Add creators from the Influencers module or change the search." />
          ) : (
            <div className="owner-table-wrap">
              <table className="owner-table">
                <thead>
                  <tr>
                    <th>Creator</th>
                    <th>Niche</th>
                    <th>Audience</th>
                    <th>Engagement</th>
                    <th>Location</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredInfluencers.map(influencer => (
                    <tr key={influencer.influencer_id}>
                      <td>
                        <div className="owner-cell-main">
                          <b>{influencer.full_name}</b>
                          <small>{influencer.profile_url || influencer.email || '—'}</small>
                        </div>
                      </td>
                      <td>{influencer.niche || '—'}</td>
                      <td>{Number(influencer.audience_size || 0).toLocaleString('en-IN')}</td>
                      <td>{influencer.engagement_rate ? `${influencer.engagement_rate}%` : '—'}</td>
                      <td>{influencer.location || '—'}</td>
                      <td><Pill value={influencer.status} /></td>
                      <td>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => startAssignment(null, influencer.influencer_id)}>
                          Assign
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      );
    }

    return (
      <Panel
        title="Influencer assignments"
        desc="Track deliverables, fees and due dates for creator campaigns."
        icon={<Target size={17} />}
        actions={
          <button type="button" className="btn btn-primary btn-sm" onClick={() => startAssignment()} disabled={Boolean(assignmentDraft)}>
            <Plus size={13} /> New assignment
          </button>
        }
      >
        <div className="owner-kpis">
          <Kpi label="Active deliverables" value={assignments.filter(item => ['assigned', 'in_progress'].includes(item.status)).length} hint="Assigned or in progress" />
          <Kpi label="Awaiting approval" value={assignments.filter(item => item.status === 'submitted').length} hint="Creator submitted" />
          <Kpi label="Approved" value={assignments.filter(item => item.status === 'approved').length} hint="Ready for payout" />
          <Kpi label="Committed fees" value={formatMoney(assignments.reduce((sum, item) => sum + Number(item.fee_amount || 0), 0), true)} hint="All assignments" />
        </div>

        {assignmentDraft && (
          <Editor
            title={editingAssignmentId ? 'Edit assignment' : 'New assignment'}
            onCancel={() => { setAssignmentDraft(null); setEditingAssignmentId(null); }}
            onSave={saveAssignment}
            busy={busy}
            saveLabel={editingAssignmentId ? 'Update assignment' : 'Create assignment'}
          >
            <div className="owner-form">
              <label>Influencer *
                <select value={assignmentDraft.influencer_id} onChange={event => setAssignmentDraft(old => ({ ...old, influencer_id: event.target.value }))}>
                  <option value="">Select influencer</option>
                  {influencers.map(influencer => (
                    <option key={influencer.influencer_id} value={influencer.influencer_id}>
                      {influencer.full_name} {influencer.niche ? `· ${influencer.niche}` : ''}
                    </option>
                  ))}
                </select>
              </label>
              <label>Campaign
                <select value={assignmentDraft.campaign_id} onChange={event => setAssignmentDraft(old => ({ ...old, campaign_id: event.target.value }))}>
                  <option value="">No campaign</option>
                  {campaigns.map(campaign => (
                    <option key={campaign.campaign_id} value={campaign.campaign_id}>
                      {campaign.campaign_name}
                    </option>
                  ))}
                </select>
              </label>
              <label>Status
                <select value={assignmentDraft.status} onChange={event => setAssignmentDraft(old => ({ ...old, status: event.target.value }))}>
                  <option value="assigned">Assigned</option>
                  <option value="in_progress">In progress</option>
                  <option value="submitted">Submitted</option>
                  <option value="approved">Approved</option>
                  <option value="paid">Paid</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </label>
              <label className="full">Deliverable *
                <input value={assignmentDraft.deliverable} onChange={event => setAssignmentDraft(old => ({ ...old, deliverable: event.target.value }))} placeholder="e.g. 2 reels + 3 stories" />
              </label>
              <label>Due date
                <input type="date" value={assignmentDraft.due_date} onChange={event => setAssignmentDraft(old => ({ ...old, due_date: event.target.value }))} />
              </label>
              <label>Fee (₹)
                <input type="number" min="0" value={assignmentDraft.fee_amount} onChange={event => setAssignmentDraft(old => ({ ...old, fee_amount: event.target.value }))} />
              </label>
              <label className="full">Notes
                <textarea rows="3" value={assignmentDraft.notes} onChange={event => setAssignmentDraft(old => ({ ...old, notes: event.target.value }))} />
              </label>
            </div>
          </Editor>
        )}

        {assignments.length === 0 ? (
          <Empty
            title="No assignments yet"
            text="Assign a creator from Influencer Lookup or create one here."
            action={<button type="button" className="btn btn-primary btn-sm" onClick={() => startAssignment()}><Plus size={13} /> New assignment</button>}
          />
        ) : (
          <div className="owner-table-wrap">
            <table className="owner-table">
              <thead>
                <tr>
                  <th>Creator</th>
                  <th>Deliverable</th>
                  <th>Campaign</th>
                  <th>Due</th>
                  <th>Fee</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {assignments.map(record => (
                  <tr key={record.assignment_id}>
                    <td>
                      <div className="owner-cell-main">
                        <b>{record.influencer_name}</b>
                        <small>{Number(record.audience_size || 0).toLocaleString('en-IN')} audience</small>
                      </div>
                    </td>
                    <td>{record.deliverable}</td>
                    <td>{record.campaign_name || '—'}</td>
                    <td>{record.due_date ? formatDate(record.due_date) : '—'}</td>
                    <td>{record.fee_amount ? formatMoney(record.fee_amount) : '—'}</td>
                    <td>
                      <select
                        className="owner-inline-select"
                        value={record.status}
                        onChange={event => changeAssignmentStatus(record, event.target.value)}
                        disabled={busy}
                      >
                        <option value="assigned">Assigned</option>
                        <option value="in_progress">In progress</option>
                        <option value="submitted">Submitted</option>
                        <option value="approved">Approved</option>
                        <option value="paid">Paid</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </td>
                    <td>
                      <div className="owner-actions">
                        <button type="button" className="owner-icon-btn" title="Edit" onClick={() => startAssignment(record)}>
                          <Pencil size={13} />
                        </button>
                        <button type="button" className="owner-icon-btn danger" title="Delete" onClick={() => removeAssignment(record)}>
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    );
  };

  const renderFacebookTab = () => {
    if (tab === 'Page Inbox') {
      const integration = integrationFor('facebook');
      return (
        <Panel title="Facebook page inbox" desc="Messages from the connected page, ready for assignment." icon={<ThumbsUp size={17} />}>
          <div className="owner-kpis">
            <Kpi label="Page" value={integration?.account_name || 'Not connected'} hint={integration?.external_id || 'Add page ID in settings'} />
            <Kpi label="Open conversations" value="0" hint="Synced through Meta webhooks" />
            <Kpi label="Unread" value="0" />
            <Kpi label="Response SLA" value={integration?.config?.inbox_sla || '24h'} />
          </div>
          {integration?.status === 'connected' ? (
            <Empty title="No messages synced yet" text="Enable the page webhook to pull Messenger conversations into this inbox." />
          ) : (
            <Empty
              title="Connect the Facebook page"
              text="Connect a page so comments, Messenger conversations and lead forms share one owner workspace."
              action={<button type="button" className="btn btn-primary btn-sm" onClick={() => setTab('Page Insights')}>Open connection settings</button>}
            />
          )}
        </Panel>
      );
    }

    if (tab === 'Comments') {
      return (
        <Panel title="Comment moderation" desc="Track comments that need a reply, hide or escalation." icon={<MessageCircle size={17} />}>
          <div className="owner-kpis">
            <Kpi label="Awaiting reply" value="0" hint="Connect page to sync" />
            <Kpi label="Escalated" value="0" hint="Sensitive threads" />
            <Kpi label="Hidden" value="0" hint="Moderated comments" />
            <Kpi label="Keyword rules" value={integrationFor('facebook')?.config?.moderation_keywords ? 'Set' : 'Not set'} />
          </div>
          <Empty
            title="Moderation queue is empty"
            text="Once the page token is connected, comments can be filtered by keyword, assigned to a team member and replied to from here."
          />
          <form
            className="owner-form"
            onSubmit={event => {
              event.preventDefault();
              mergeConnectionConfig('facebook', {
                moderation_keywords: event.target.moderation_keywords.value
              }, 'Moderation keywords saved.');
            }}
          >
            <label className="full">Flag keywords
              <input
                name="moderation_keywords"
                defaultValue={integrationFor('facebook')?.config?.moderation_keywords || ''}
                placeholder="refund, complaint, fake, scam"
              />
            </label>
            <div className="owner-form-actions full">
              <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
                <Save size={13} /> Save keywords
              </button>
            </div>
          </form>
        </Panel>
      );
    }

    if (tab === 'Lead Ads') {
      return (
        <Panel
          title="Lead ads"
          desc="Leads captured from Facebook/Instagram lead forms, with a simple follow-up status."
          icon={<Target size={17} />}
          actions={
            <button type="button" className="btn btn-primary btn-sm" onClick={() => startLead()} disabled={Boolean(leadDraft)}>
              <Plus size={13} /> Add lead
            </button>
          }
        >
          <div className="owner-kpis">
            <Kpi label="Total leads" value={leads.length} />
            <Kpi label="New" value={leads.filter(item => item.status === 'new').length} hint="Need first contact" />
            <Kpi label="Qualified" value={leads.filter(item => item.status === 'qualified').length} />
            <Kpi label="Converted" value={leads.filter(item => item.status === 'converted').length} hint="Became clients" />
          </div>

          {leadDraft && (
            <Editor
              title={editingLeadId ? 'Edit lead' : 'New lead'}
              onCancel={() => { setLeadDraft(null); setEditingLeadId(null); }}
              onSave={saveLead}
              busy={busy}
              saveLabel={editingLeadId ? 'Update lead' : 'Add lead'}
            >
              <div className="owner-form">
                <label>Full name *
                  <input value={leadDraft.full_name} onChange={event => setLeadDraft(old => ({ ...old, full_name: event.target.value }))} />
                </label>
                <label>Email
                  <input type="email" value={leadDraft.email} onChange={event => setLeadDraft(old => ({ ...old, email: event.target.value }))} />
                </label>
                <label>Phone
                  <input value={leadDraft.phone} onChange={event => setLeadDraft(old => ({ ...old, phone: event.target.value }))} />
                </label>
                <label>Campaign
                  <input value={leadDraft.campaign_name} onChange={event => setLeadDraft(old => ({ ...old, campaign_name: event.target.value }))} placeholder="e.g. December retainer leads" />
                </label>
                <label>Form name
                  <input value={leadDraft.form_name} onChange={event => setLeadDraft(old => ({ ...old, form_name: event.target.value }))} />
                </label>
                <label>City
                  <input value={leadDraft.city} onChange={event => setLeadDraft(old => ({ ...old, city: event.target.value }))} />
                </label>
                <label>Status
                  <select value={leadDraft.status} onChange={event => setLeadDraft(old => ({ ...old, status: event.target.value }))}>
                    <option value="new">New</option>
                    <option value="contacted">Contacted</option>
                    <option value="qualified">Qualified</option>
                    <option value="converted">Converted</option>
                    <option value="lost">Lost</option>
                  </select>
                </label>
                <label className="full">Notes
                  <textarea rows="3" value={leadDraft.notes} onChange={event => setLeadDraft(old => ({ ...old, notes: event.target.value }))} />
                </label>
              </div>
            </Editor>
          )}

          {leads.length === 0 ? (
            <Empty title="No leads yet" text="Add a lead manually or connect lead ads to sync submissions automatically." />
          ) : (
            <div className="owner-table-wrap">
              <table className="owner-table">
                <thead>
                  <tr>
                    <th>Lead</th>
                    <th>Campaign / form</th>
                    <th>Contact</th>
                    <th>City</th>
                    <th>Received</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {leads.map(record => (
                    <tr key={record.lead_id}>
                      <td><b>{record.full_name}</b></td>
                      <td>
                        <div className="owner-cell-main">
                          <b>{record.campaign_name || '—'}</b>
                          <small>{record.form_name || 'No form'}</small>
                        </div>
                      </td>
                      <td>
                        <div className="owner-cell-main">
                          <b>{record.phone || '—'}</b>
                          <small>{record.email || '—'}</small>
                        </div>
                      </td>
                      <td>{record.city || '—'}</td>
                      <td>{formatDateTime(record.received_at)}</td>
                      <td>
                        <select
                          className="owner-inline-select"
                          value={record.status}
                          onChange={event => changeLeadStatus(record, event.target.value)}
                          disabled={busy}
                        >
                          <option value="new">New</option>
                          <option value="contacted">Contacted</option>
                          <option value="qualified">Qualified</option>
                          <option value="converted">Converted</option>
                          <option value="lost">Lost</option>
                        </select>
                      </td>
                      <td>
                        <div className="owner-actions">
                          <button type="button" className="owner-icon-btn" title="Edit" onClick={() => startLead(record)}>
                            <Pencil size={13} />
                          </button>
                          <button type="button" className="owner-icon-btn danger" title="Delete" onClick={() => removeLead(record)}>
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      );
    }

    const integration = integrationFor('facebook');

    return (
      <>
        <div className="owner-kpis">
          <Kpi label="Page followers" value={integration?.config?.followers || 0} hint="Manual snapshot" />
          <Kpi label="Reach (30d)" value={integration?.config?.reach_30d || 0} />
          <Kpi label="Leads (30d)" value={integration?.config?.leads_30d || 0} />
          <Kpi label="Engagement" value={`${integration?.config?.engagement_rate || 0}%`} />
        </div>
        <div className="owner-grid-2">
          <Panel title="Page connection" desc="Link the page used for Messenger, comments and lead forms." icon={<ThumbsUp size={17} />}>
            {renderConnectionCard('facebook', [
              { key: 'page_id', label: 'Page ID' },
              { key: 'ad_account_id', label: 'Ad account ID', placeholder: 'act_...' },
              { key: 'inbox_sla', label: 'Inbox response SLA', placeholder: '24h' }
            ], 'Meta app review is required for messaging and comment permissions.')}
          </Panel>
          <Panel title="Update page snapshot" desc="Keep headline metrics current until the Graph API sync is enabled." icon={<Eye size={17} />}>
            <form className="owner-form" onSubmit={saveFacebookMetrics}>
              <label>Followers
                <input type="number" name="followers" min="0" defaultValue={integration?.config?.followers || ''} />
              </label>
              <label>Reach (30 days)
                <input type="number" name="reach" min="0" defaultValue={integration?.config?.reach_30d || ''} />
              </label>
              <label>Leads (30 days)
                <input type="number" name="leads" min="0" defaultValue={integration?.config?.leads_30d || ''} />
              </label>
              <label>Engagement rate (%)
                <input type="number" name="engagement" min="0" step="0.01" defaultValue={integration?.config?.engagement_rate || ''} />
              </label>
              <div className="owner-form-actions full">
                <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
                  <Save size={13} /> Save snapshot
                </button>
              </div>
            </form>
          </Panel>
        </div>
      </>
    );
  };

  const renderSheetsTab = () => {
    if (tab === 'Connected Sheets') {
      return (
        <Panel
          title="Connected sheets"
          desc="Track the spreadsheets that feed candidates, employees, clients or leads."
          icon={<FileSpreadsheet size={17} />}
          actions={
            <button type="button" className="btn btn-primary btn-sm" onClick={() => startSheet()} disabled={Boolean(sheetDraft)}>
              <Plus size={13} /> Add connection
            </button>
          }
        >
          <div className="owner-kpis">
            <Kpi label="Connections" value={sheets.length} />
            <Kpi label="Active" value={sheets.filter(item => item.status === 'active').length} />
            <Kpi label="Paused" value={sheets.filter(item => item.status === 'paused').length} />
            <Kpi label="Last sync" value={sheets.length ? formatDateTime(sheets.reduce((latest, item) => (
              !latest || new Date(item.last_synced_at || 0) > new Date(latest) ? item.last_synced_at : latest
            ), null)) : '—'} />
          </div>

          {sheetDraft && (
            <Editor
              title={editingSheetId ? 'Edit sheet connection' : 'New sheet connection'}
              onCancel={() => { setSheetDraft(null); setEditingSheetId(null); }}
              onSave={saveSheet}
              busy={busy}
              saveLabel={editingSheetId ? 'Update connection' : 'Add connection'}
            >
              <div className="owner-form">
                <label>Connection name *
                  <input value={sheetDraft.name} onChange={event => setSheetDraft(old => ({ ...old, name: event.target.value }))} placeholder="e.g. Hiring tracker" />
                </label>
                <label>Spreadsheet ID *
                  <input value={sheetDraft.spreadsheet_id} onChange={event => setSheetDraft(old => ({ ...old, spreadsheet_id: event.target.value }))} placeholder="From the Google Sheets URL" />
                </label>
                <label>Sheet name
                  <input value={sheetDraft.sheet_name} onChange={event => setSheetDraft(old => ({ ...old, sheet_name: event.target.value }))} placeholder="Sheet1" />
                </label>
                <label>Target entity
                  <select value={sheetDraft.target_entity} onChange={event => setSheetDraft(old => ({ ...old, target_entity: event.target.value }))}>
                    <option value="candidates">Candidates</option>
                    <option value="employees">Employees</option>
                    <option value="clients">Clients</option>
                    <option value="leads">Leads</option>
                  </select>
                </label>
                <label>Sync frequency
                  <select value={sheetDraft.sync_frequency} onChange={event => setSheetDraft(old => ({ ...old, sync_frequency: event.target.value }))}>
                    <option value="manual">Manual</option>
                    <option value="hourly">Hourly</option>
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                  </select>
                </label>
                <label>Status
                  <select value={sheetDraft.status} onChange={event => setSheetDraft(old => ({ ...old, status: event.target.value }))}>
                    <option value="paused">Paused</option>
                    <option value="active">Active</option>
                    <option value="error">Error</option>
                  </select>
                </label>
              </div>
            </Editor>
          )}

          {sheets.length === 0 ? (
            <Empty title="No sheets connected" text="Add a spreadsheet and map its columns to start syncing records." />
          ) : (
            <div className="owner-table-wrap">
              <table className="owner-table">
                <thead>
                  <tr>
                    <th>Connection</th>
                    <th>Spreadsheet</th>
                    <th>Target</th>
                    <th>Frequency</th>
                    <th>Status</th>
                    <th>Last sync</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {sheets.map(record => (
                    <tr key={record.sheet_connection_id}>
                      <td>
                        <div className="owner-cell-main">
                          <b>{record.name}</b>
                          <small>{titleCase(record.target_entity)}</small>
                        </div>
                      </td>
                      <td>
                        <div className="owner-cell-main">
                          <b>{record.sheet_name}</b>
                          <small className="owner-code">{record.spreadsheet_id}</small>
                        </div>
                      </td>
                      <td>{titleCase(record.target_entity)}</td>
                      <td>{titleCase(record.sync_frequency)}</td>
                      <td><Pill value={record.status} /></td>
                      <td>
                        <div className="owner-cell-main">
                          <b>{record.last_synced_at ? formatDateTime(record.last_synced_at) : 'Never'}</b>
                          <small>{record.last_sync_rows || 0} rows</small>
                        </div>
                      </td>
                      <td>
                        <div className="owner-actions">
                          <button type="button" className="owner-icon-btn" title="Sync now" onClick={() => syncSheet(record)}>
                            <RefreshCw size={13} />
                          </button>
                          <button type="button" className="owner-icon-btn" title="Map columns" onClick={() => { startMapping(record); setTab('Sources & Mapping'); }}>
                            <Link2 size={13} />
                          </button>
                          <button type="button" className="owner-icon-btn" title="Edit" onClick={() => startSheet(record)}>
                            <Pencil size={13} />
                          </button>
                          <button type="button" className="owner-icon-btn danger" title="Delete" onClick={() => removeSheet(record)}>
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      );
    }

    if (tab === 'Sources & Mapping') {
      const selected = sheets.find(item => String(item.sheet_connection_id) === String(mappingSheetId));

      return (
        <Panel
          title="Sources & column mapping"
          desc="Choose a connected sheet, map its columns to record fields, then save the mapping."
          icon={<Link2 size={17} />}
          actions={
            <select className="owner-inline-select" value={mappingSheetId} onChange={event => {
              const record = sheets.find(item => String(item.sheet_connection_id) === event.target.value);
              if (record) startMapping(record);
              else { setMappingSheetId(''); setMappingRows([]); }
            }}>
              <option value="">Select a connection</option>
              {sheets.map(record => (
                <option key={record.sheet_connection_id} value={record.sheet_connection_id}>
                  {record.name} · {record.sheet_name}
                </option>
              ))}
            </select>
          }
        >
          {!selected ? (
            <Empty title="Pick a sheet connection" text="Choose a connection above to edit its column mapping." />
          ) : (
            <>
              <div className="owner-map-head">
                <div>
                  <b>{selected.name}</b>
                  <small>{selected.sheet_name} → {titleCase(selected.target_entity)}</small>
                </div>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setMappingRows(old => [...old, { source: '', target: '' }])}>
                  <Plus size={13} /> Add mapping
                </button>
              </div>
              {mappingRows.length === 0 ? (
                <Empty title="No mapping rows" text="Add a row for each sheet column you want to import." />
              ) : (
                <div className="owner-map-list">
                  <div className="owner-map-row owner-map-row-head">
                    <span>Sheet column</span>
                    <span>Record field</span>
                    <span />
                  </div>
                  {mappingRows.map((row, index) => (
                    <div className="owner-map-row" key={`mapping-${index}`}>
                      <input
                        value={row.source}
                        onChange={event => setMappingRows(old => old.map((item, itemIndex) =>
                          itemIndex === index ? { ...item, source: event.target.value } : item
                        ))}
                        placeholder="e.g. Candidate Name"
                      />
                      <select
                        value={row.target}
                        onChange={event => setMappingRows(old => old.map((item, itemIndex) =>
                          itemIndex === index ? { ...item, target: event.target.value } : item
                        ))}
                      >
                        <option value="">Select field</option>
                        {(TARGET_FIELDS[selected.target_entity] || []).map(field => (
                          <option key={field} value={field}>{field}</option>
                        ))}
                      </select>
                      <button type="button" className="owner-icon-btn danger" onClick={() => setMappingRows(old => old.filter((_, itemIndex) => itemIndex !== index))}>
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div className="owner-form-actions">
                <button type="button" className="btn btn-primary btn-sm" onClick={saveMapping} disabled={mappingSaving || mappingRows.length === 0}>
                  <Save size={13} /> {mappingSaving ? 'Saving…' : 'Save mapping'}
                </button>
              </div>
            </>
          )}
        </Panel>
      );
    }

    return (
      <Panel
        title="Sync history"
        desc="Every manual and scheduled sync attempt with row counts and messages."
        icon={<RefreshCw size={17} />}
        actions={
          <button type="button" className="btn btn-outline btn-sm" onClick={loadAll} disabled={loading}>
            <RefreshCw size={13} /> Refresh
          </button>
        }
      >
        {syncLogs.length === 0 ? (
          <Empty title="No syncs recorded" text="Run a sync from Connected Sheets to start the history." />
        ) : (
          <div className="owner-table-wrap">
            <table className="owner-table">
              <thead>
                <tr>
                  <th>Connection</th>
                  <th>Status</th>
                  <th>Rows</th>
                  <th>Message</th>
                  <th>Started</th>
                  <th>Finished</th>
                </tr>
              </thead>
              <tbody>
                {syncLogs.map(log => (
                  <tr key={log.sync_log_id}>
                    <td><b>{log.connection_name}</b></td>
                    <td><Pill value={log.status} /></td>
                    <td>{log.rows_synced}</td>
                    <td className="owner-clamp">{log.message || '—'}</td>
                    <td>{formatDateTime(log.started_at)}</td>
                    <td>{log.finished_at ? formatDateTime(log.finished_at) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    );
  };

  const renderHub = () => {
    if (hub === 'Tools & Subscriptions') {
      return (
        <OwnerTools
          authToken={authToken}
          authUser={authUser}
          toast={toast}
          tab={tab}
          onTabChange={setTab}
        />
      );
    }

    if (hub === 'WorkIndia Hiring') {
      if (tab === 'Import Candidates') return renderImportTab();
      if (tab === 'Requisitions / Jobs') return renderRequisitionsTab();
      if (tab === 'Pipeline') return renderPipelineTab();
      return renderCostTab();
    }

    if (hub === 'WhatsApp') return renderWhatsappTab();
    if (hub === 'Instagram') return renderInstagramTab();
    if (hub === 'Facebook') return renderFacebookTab();
    return renderSheetsTab();
  };

  return (
    <div className="owner-console">
      <div className="owner-hero">
        <div>
          <span className="owner-hero-badge"><ShieldCheck size={13} /> Owner only</span>
          <h2>Owner Console</h2>
          <p>Private workspace for hiring, messaging and growth channels. Nothing here is visible to employees.</p>
        </div>
        <div className="owner-hero-status">
          {heroStatus.map(item => {
            const Icon = item.icon;
            return (
              <span className={`owner-status-chip ${item.status}`} key={item.provider}>
                <Icon size={13} />
                {item.label || item.name}
                <StatusDot status={item.status} />
              </span>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="owner-alert">
          <CircleAlert size={15} /> {error}
          <button type="button" onClick={loadAll}>Retry</button>
        </div>
      )}

      <div className="owner-shell">
        <aside className="owner-hubs">
          {HUBS.map(item => {
            const Icon = item.icon;
            const integration = integrationFor(item.provider);
            return (
              <button
                type="button"
                key={item.name}
                className={`owner-hub ${hub === item.name ? 'active' : ''}`}
                onClick={() => setHub(item.name)}
              >
                <span className="owner-hub-icon"><Icon size={17} /></span>
                <span className="owner-hub-meta">
                  <b>{item.name}</b>
                  <small>{item.desc}</small>
                </span>
                <StatusDot status={integration?.status} />
              </button>
            );
          })}
        </aside>

        <div className="owner-content">
          <div className="owner-tabs">
            {currentHub.tabs.map(item => (
              <button
                type="button"
                key={item}
                className={tab === item ? 'active' : ''}
                onClick={() => setTab(item)}
              >
                {item}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="owner-loading">
              <RefreshCw size={16} /> Loading owner workspace…
            </div>
          ) : renderHub()}
        </div>
      </div>
    </div>
  );
}
