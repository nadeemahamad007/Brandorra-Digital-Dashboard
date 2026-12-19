import React, { useEffect, useMemo, useRef, useState } from 'react';
import Login from './components/Login';
import { InfluencersModule } from './influencers.jsx';
import {
  login as apiLogin,
  getProfile,
  getClients,
  createClient,
  updateClient,
  deleteClient,
  getRetainers,
  createRetainer,
  updateRetainer,
  deleteRetainer,
  renewRetainer,
  restoreRetainer,
  getRetainerHistory,
  getEmployees,
  createEmployee,
  updateEmployee,
  deleteEmployee,
  offboardEmployee,
  resetEmployeePassword,
  getDepartments,
  getCandidates,
  getCandidate,
  createCandidate,
  updateCandidate,
   deleteCandidate,
  getCandidateResumes,
  uploadCandidateResume,
  getResumePreview,
  downloadResume,
  getProjects,
  createProject,
  updateProject,
  deleteProject,
  getTasks,
  createProjectTask,
  updateTask,
  deleteTask,
  getCampaigns,
  getCampaign,
  createCampaign,
  updateCampaign,
  deleteCampaign,
  getContentCalendarEvents,
  createContentCalendarEvent,
  updateContentCalendarEvent,
  deleteContentCalendarEvent,
  getAttendanceRecords,
  checkInAttendance,
  checkOutAttendance,
  getLeaveRequests,
  createLeaveRequest,
  reviewLeaveRequest,
  cancelLeaveRequest,
  getInfluencers,
  getInfluencer,
  createInfluencer,
  updateInfluencer,
  deleteInfluencer,
  getPayrollRecords,
  getSalaryStructures,
  getAdvanceRequests,
  getMyPayslips,
  downloadPayslip,
  downloadPayrollPayslip,
  createPayrollRecord,
  updatePayrollRecord,
  submitPayrollForApproval,
  reviewPayrollRecord,
  markPayrollPaid,
  createSalaryStructure,
  updateSalaryStructure,
  deleteSalaryStructure,
  createAdvanceRequest,
  reviewAdvanceRequest,
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  lookupIfsc,
  getOwners,
  createOwner,
  promoteOwner,
  deleteOwner,
  changePassword,
  API_BASE_URL,
} from './services/api';
import { createRoot } from 'react-dom/client';
import { OwnerConsole } from './owner-console';
import { LayoutDashboard, Users, FolderKanban, CalendarDays, UserRound, Wallet, Clock3, BriefcaseBusiness, Megaphone, ChartNoAxesCombined, Settings, Search, Bell, ChevronDown,ChevronLeft, ChevronRight, Plus, ArrowUpRight, IndianRupee, CircleAlert, CheckCircle2, FileText, Upload, SlidersHorizontal, Menu, X, MoreHorizontal, Eye, Download, Filter, Camera, Pencil, Trash2, CalendarClock, Building2, ListTodo, ShieldCheck } from 'lucide-react';
import logo from './assets/brandorra-logo.jpeg';
import brandorraBanner from './assets/brandorra-banner.png';
import './styles.css';

const nav = [
  ['Dashboard',LayoutDashboard],['Clients & Retainers',Building2],['Projects & Campaigns',FolderKanban],['Content Calendar',CalendarDays],['Employees',Users],['Payroll',Wallet],['Attendance & Leave',Clock3],['Recruitment & Resumes',BriefcaseBusiness],['Influencers',Megaphone],['Reports & Analytics',ChartNoAxesCombined],['Settings',Settings]
];
const clients = [
  {name:'Zivora Fashion',service:'Social Media + Ads',retainer:'₹1,00,000',billing:'1st of month',manager:'Aman Gupta',status:'Active'},
  {name:'Urban Bites',service:'Content + SEO',retainer:'₹75,000',billing:'5th of month',manager:'Neha Singh',status:'Active'},
  {name:'FitLife',service:'Meta Ads',retainer:'₹50,000',billing:'10th of month',manager:'Ayan Khan',status:'Active'},
  {name:'TechNova',service:'Web/App Dev',retainer:'₹1,20,000',billing:'12th of month',manager:'Priya Kapoor',status:'Active'},
  {name:'HomeCraft',service:'Content + Shoots',retainer:'₹60,000',billing:'20th of month',manager:'Rohit Malhotra',status:'Onboarding'}
];
const initialCandidates = [
  {name:'Rahul P.',role:'Graphic Designer',experience:'3 yrs',ctc:'4.5 LPA',source:'LinkedIn',status:'Shortlisted',skills:'Photoshop, Illustrator, Figma',email:'rahul.p@example.com',phone:'+91 98765 43210'},
  {name:'Sneha K.',role:'Video Editor',experience:'2 yrs',ctc:'3.2 LPA',source:'Indeed',status:'Interview',skills:'Premiere Pro, After Effects',email:'sneha.k@example.com',phone:'+91 98765 43211'},
  {name:'Aditya M.',role:'Meta Ads Specialist',experience:'4 yrs',ctc:'6.0 LPA',source:'WorkIndia',status:'Trial Task',skills:'Meta Ads, Analytics, Excel',email:'aditya.m@example.com',phone:'+91 98765 43212'},
  {name:'Pooja S.',role:'Social Media Manager',experience:'3 yrs',ctc:'4.8 LPA',source:'Hirect',status:'Offer',skills:'Content strategy, Instagram',email:'pooja.s@example.com',phone:'+91 98765 43213'},
  {name:'Kunal R.',role:'Web Developer',experience:'2 yrs',ctc:'4.2 LPA',source:'LinkedIn',status:'New',skills:'React, JavaScript, CSS',email:'kunal.r@example.com',phone:'+91 98765 43214'}
];
const tasks = [
  {title:'Website UI Design',client:'TechNova',tag:'Web/App Dev',priority:'High',date:'28 Oct',stage:'Backlog'},
  {title:'Social Media Strategy',client:'Zivora Fashion',tag:'Social Media',priority:'Medium',date:'2 Nov',stage:'Backlog'},
  {title:'Reel Editing',client:'Urban Bites',tag:'Video Editing',priority:'High',date:'26 Oct',stage:'To Do'},
  {title:'Ad Creative Design',client:'FitLife',tag:'Meta Ads',priority:'Medium',date:'28 Oct',stage:'To Do'},
  {title:'Meta Ads Campaign',client:'TechNova',tag:'Meta Ads',priority:'High',date:'25 Oct',stage:'In Progress'},
  {title:'Product Shoot',client:'Urban Bites',tag:'Videography',priority:'Medium',date:'27 Oct',stage:'In Progress'},
  {title:'Graphic Designs',client:'FitLife',tag:'Design',priority:'Medium',date:'24 Oct',stage:'Client Review'},
  {title:'SEO Reports',client:'Urban Bites',tag:'SEO',priority:'Low',date:'23 Oct',stage:'Completed'}
];
const creators = [
  {handle:'@neha.lifestyle',category:'Fashion',location:'Mumbai',followers:'1.2M',er:'4.8%',rate:'₹25,000',status:'Contacted'},
  {handle:'@mumbaifoodie',category:'Food',location:'Mumbai',followers:'250K',er:'5.2%',rate:'₹35,000',status:'Negotiating'},
  {handle:'@travelwithkiran',category:'Travel',location:'Pune',followers:'180K',er:'4.1%',rate:'₹30,000',status:'Confirmed'},
  {handle:'@fit_ankit',category:'Fitness',location:'Indore',followers:'300K',er:'3.9%',rate:'₹40,000',status:'Contacted'}
];
const money = v => v;

// Payslip download name: Employee Name - Month Year - Company.pdf
const payslipDownloadName = (fullName, periodEnd) => {
  const safePart = (value) => String(value || '')
    .replace(/[<>:"/\\|?*\u0000-\u001F]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const monthLabel = (() => {
    const raw = String(periodEnd || '').slice(0, 10);
    if (!raw) return 'Payslip';
    const date = new Date(`${raw}T00:00:00`);
    if (Number.isNaN(date.getTime())) return 'Payslip';
    return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  })();

  return [
    safePart(fullName) || 'Employee',
    monthLabel,
    'Brandorra Digital'
  ].join(' - ') + '.pdf';
};
function Reports({ clientRecords = [], employeeRecords = [], candidateRecords = [], candidateDataLoaded = false, projectRecords = [], campaignRecords = [], calendarEvents = [], attendanceRecords = [], influencerRecords = [], retainerRecords = [], tasksState = [] }) {
  const safeCount = (items) => Array.isArray(items) ? items.length : 0;
  const metrics = [
    { label: 'Clients', value: safeCount(clientRecords), detail: 'Client records' },
    { label: 'Employees', value: safeCount(employeeRecords), detail: 'Employee records' },
    { label: 'Projects', value: safeCount(projectRecords), detail: 'Project records' },
    { label: 'Candidates', value: candidateDataLoaded ? safeCount(candidateRecords) : '—', detail: candidateDataLoaded ? 'Live records loaded' : 'Waiting for candidate data' },
    { label: 'Influencers', value: safeCount(influencerRecords), detail: 'Creator records' },
    { label: 'Attendance', value: safeCount(attendanceRecords), detail: 'Records in selected date range' },
    { label: 'Calendar events', value: safeCount(calendarEvents), detail: 'Scheduled content events' },
    { label: 'Tasks', value: safeCount(tasksState), detail: 'Project tasks' }
  ];

  const breakdown = (label, items) => {
    const rows = (Array.isArray(items) ? items : []).reduce((result, item) => {
      const key = String(item?.status || item?.hiring_status || 'Unspecified').replaceAll('_', ' ');
      result[key] = (result[key] || 0) + 1;
      return result;
    }, {});
    const entries = Object.entries(rows).sort((a, b) => b[1] - a[1]);
    if (!entries.length) return null;
    const max = Math.max(...entries.map((entry) => entry[1]), 1);
    return (
      <section key={label} style={{ background: '#fff', border: '1px solid #e8eaf0', borderRadius: '12px', padding: '18px', minWidth: 0 }}>
        <h3 style={{ margin: '0 0 16px', fontSize: '15px', textTransform: 'capitalize' }}>{label} status</h3>
        {entries.map(([name, count]) => (
          <div key={name} style={{ marginBottom: '13px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', marginBottom: '6px', fontSize: '13px', textTransform: 'capitalize' }}>
              <span>{name}</span><strong>{count}</strong>
            </div>
            <div style={{ height: '7px', background: '#edf0f7', borderRadius: '10px', overflow: 'hidden' }}>
              <div style={{ width: `${(count / max) * 100}%`, height: '100%', background: '#5865d8', borderRadius: '10px' }} />
            </div>
          </div>
        ))}
      </section>
    );
  };

  return (
    <div style={{ padding: '24px', display: 'grid', gap: '22px' }}>
      <div>
        <h2 style={{ margin: 0, fontSize: '24px' }}>Reports & Analytics</h2>
        <p style={{ color: '#73798a', margin: '7px 0 0' }}>Operational overview based on records currently loaded in the dashboard.</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '14px' }}>
        {metrics.map((metric) => (
          <div key={metric.label} style={{ background: '#fff', border: '1px solid #e8eaf0', borderRadius: '12px', padding: '18px' }}>
            <div style={{ color: '#73798a', fontSize: '13px' }}>{metric.label}</div>
            <div style={{ fontSize: '27px', fontWeight: 700, margin: '9px 0 5px', color: '#202437' }}>{metric.value}</div>
            <div style={{ color: '#8b90a0', fontSize: '11px' }}>{metric.detail}</div>
          </div>
        ))}
      </div>

      <div>
        <h3 style={{ margin: '0 0 12px', fontSize: '17px' }}>Status analysis</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px' }}>
          {breakdown('Projects', projectRecords)}
          {breakdown('Candidates', candidateDataLoaded ? candidateRecords : [])}
          {breakdown('Content calendar', calendarEvents)}
          {breakdown('Influencers', influencerRecords)}
        </div>
      </div>

      <div style={{ background: '#f5f6fb', border: '1px solid #e5e8f2', borderRadius: '10px', padding: '14px 16px', color: '#62697a', fontSize: '12px' }}>
        Report scope: live records loaded by the available dashboard modules. Payroll and financial totals are not included because Payroll reporting has not yet been connected.
      </div>
    </div>
  );
}




function SettingsPage({ authToken, authUser, toast, onLogout }) {
  const [owners, setOwners] = useState([]);
  const [ownersLoading, setOwnersLoading] = useState(false);
  const [ownerForm, setOwnerForm] = useState({
    fullName: '',
    email: '',
    password: '',
  });
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [savingOwner, setSavingOwner] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);


  const isOwner = (authUser?.roles || []).some(
    role => String(role).toLowerCase() === 'owner'
  );

  const isPrimaryOwner =
    isOwner &&
    String(authUser?.email || '').trim().toLowerCase() === 'digitalbrandorra@gmail.com';

  const loadOwners = async () => {
    if (!isOwner) return;
    setOwnersLoading(true);
    try {
      const result = await getOwners(authToken);
      setOwners(result.owners || []);
    } catch (error) {
      toast(error.message || 'Unable to load owner accounts.');
    } finally {
      setOwnersLoading(false);
    }
  };

  useEffect(() => {
    loadOwners();
  }, [authToken, isOwner]);



  const handleCreateOwner = async event => {
    event.preventDefault();

    if (ownerForm.password.length < 12) {
      toast('Owner password must contain at least 12 characters.');
      return;
    }

    setSavingOwner(true);
    try {
      await createOwner(authToken, ownerForm);
      setOwnerForm({ fullName: '', email: '', password: '' });
      toast('Owner account created successfully.');
      await loadOwners();
    } catch (error) {
      toast(error.message || 'Unable to create owner account.');
    } finally {
      setSavingOwner(false);
    }
  };
  const handleDeleteOwner = async owner => {
    const isPrimaryOwner =
      owner.email?.trim().toLowerCase() === 'digitalbrandorra@gmail.com';

    if (isPrimaryOwner) {
      toast('The primary Owner account is protected.');
      return;
    }

    if (String(owner.user_id) === String(authUser?.user_id)) {
      toast('You cannot deactivate your own account.');
      return;
    }

    const confirmed = window.confirm(
      `Deactivate Owner account for ${owner.full_name} (${owner.email})?`
    );

    if (!confirmed) return;

    try {
      await deleteOwner(authToken, owner.user_id);
      await loadOwners();
      toast('Owner account deactivated successfully.');
    } catch (error) {
      toast(error.message || 'Unable to deactivate Owner account.');
    }
  };
  const handleChangePassword = async event => {
    event.preventDefault();

    if (passwordForm.newPassword.length < 12) {
      toast('New password must contain at least 12 characters.');
      return;
    }

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      toast('New password and confirmation do not match.');
      return;
    }

    setSavingPassword(true);
    try {
      const result = await changePassword(authToken, {
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      setPasswordForm({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });
      toast(result.message || 'Password changed successfully.');
    } catch (error) {
      toast(error.message || 'Unable to change password.');
    } finally {
      setSavingPassword(false);
    }
  };

  const cardStyle = {
    background: '#fff',
    border: '1px solid #e8eaf0',
    borderRadius: '14px',
    padding: '22px',
    marginBottom: '20px',
  };

  const fieldStyle = {
    width: '100%',
    padding: '11px 12px',
    border: '1px solid #dfe3eb',
    borderRadius: '8px',
    marginTop: '7px',
    boxSizing: 'border-box',
    fontSize: '14px',
  };

  const roles = authUser?.roles || [];
  const permissions = authUser?.permissions || [];

  return (
    <div>
      <div className="section-title">
        <div>
          <h2>Settings</h2>
          <p>Manage your account, security and owner access.</p>
        </div>
      </div>

      <section style={cardStyle}>
        <h3>My Account</h3>
        <p className="muted">Your authenticated Brandorra account details.</p>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))',
          gap: '18px',
          marginTop: '18px'
        }}>
          <div>
            <small className="muted">Full name</small>
            <p><strong>{authUser?.fullName || 'Not available'}</strong></p>
          </div>
          <div>
            <small className="muted">Email address</small>
            <p><strong>{authUser?.email || 'Not available'}</strong></p>
          </div>
          <div>
            <small className="muted">Assigned roles</small>
            <p><strong>{roles.length ? roles.join(', ') : 'No role assigned'}</strong></p>
          </div>
        </div>
        <div style={{ marginTop: '14px' }}>
          <small className="muted">Assigned permissions</small>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px', marginTop: '10px' }}>
            {permissions.length ? permissions.map(permission => (
              <span key={permission} style={{
                background: '#f0f3fa',
                color: '#34415c',
                padding: '6px 9px',
                borderRadius: '6px',
                fontSize: '12px'
              }}>{permission}</span>
            )) : <span className="muted">Permission details are not available in this profile.</span>}
          </div>
        </div>
      </section>

      <section style={cardStyle}>
        <h3>Security & Password</h3>
        <p className="muted">Update your password using your current credentials.</p>
        <form onSubmit={handleChangePassword}>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))',
            gap: '15px',
            marginTop: '16px'
          }}>
            <label>Current password
              <input style={fieldStyle} type="password" required
                autoComplete="current-password"
                value={passwordForm.currentPassword}
                onChange={e => setPasswordForm({
                  ...passwordForm, currentPassword: e.target.value
                })} />
            </label>
            <label>New password
              <input style={fieldStyle} type="password" required minLength={12}
                autoComplete="new-password"
                value={passwordForm.newPassword}
                onChange={e => setPasswordForm({
                  ...passwordForm, newPassword: e.target.value
                })} />
            </label>
            <label>Confirm new password
              <input style={fieldStyle} type="password" required minLength={12}
                autoComplete="new-password"
                value={passwordForm.confirmPassword}
                onChange={e => setPasswordForm({
                  ...passwordForm, confirmPassword: e.target.value
                })} />
            </label>
          </div>
          <p className="muted" style={{ fontSize: '12px' }}>
            New password must contain at least 12 characters.
          </p>
          <button className="btn btn-primary" type="submit" disabled={savingPassword}>
            {savingPassword ? 'Updating...' : 'Change Password'}
          </button>
        </form>
      </section>

      {isOwner && (
        <section style={cardStyle}>
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            flexWrap: 'wrap'
          }}>
            <div>
              <h3>Owner Account Management</h3>
              <p className="muted">View active owners and create additional owner accounts.</p>
            </div>
            <button className="btn btn-outline" type="button"
              onClick={loadOwners} disabled={ownersLoading}>
              {ownersLoading ? 'Loading...' : 'Refresh Owners'}
            </button>
          </div>

          <form onSubmit={handleCreateOwner} style={{ marginTop: '18px' }}>
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit,minmax(190px,1fr))',
              gap: '14px'
            }}>
              <label>Full name
                <input style={fieldStyle} required minLength={2} maxLength={150}
                  value={ownerForm.fullName}
                  onChange={e => setOwnerForm({
                    ...ownerForm, fullName: e.target.value
                  })} />
              </label>
              <label>Email address
                <input style={fieldStyle} type="email" required
                  value={ownerForm.email}
                  onChange={e => setOwnerForm({
                    ...ownerForm, email: e.target.value
                  })} />
              </label>
              <label>Temporary password
                <input style={fieldStyle} type="password" required minLength={12}
                  value={ownerForm.password}
                  onChange={e => setOwnerForm({
                    ...ownerForm, password: e.target.value
                  })} />
              </label>
            </div>
            <p className="muted" style={{ fontSize: '12px' }}>
              Owner passwords must contain at least 12 characters.
            </p>
            <button className="btn btn-primary" type="submit" disabled={savingOwner}>
              {savingOwner ? 'Creating...' : 'Create Owner Account'}
            </button>
          </form>

          <h4 style={{ marginTop: '26px' }}>Active Owner Accounts</h4>
          {ownersLoading ? <p className="muted">Loading owner accounts...</p> :
            owners.length === 0 ? <p className="muted">No owner accounts found.</p> :
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: '12px' }}>
                <thead>
                  <tr>
                    <th style={{ textAlign: 'left', padding: '10px' }}>Name</th>
                    <th style={{ textAlign: 'left', padding: '10px' }}>Email</th>
                    <th style={{ textAlign: 'left', padding: '10px' }}>Created</th>
                    <th style={{ textAlign: 'left', padding: '10px' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {owners.map(owner => (
                    <tr key={owner.user_id}>
                      <td style={{ padding: '10px', borderTop: '1px solid #eee' }}>
                        {owner.full_name}
                      </td>
                      <td style={{ padding: '10px', borderTop: '1px solid #eee' }}>
                        {owner.email}
                      </td>
                      <td style={{ padding: '10px', borderTop: '1px solid #eee' }}>
                        {owner.created_at
                          ? new Date(owner.created_at).toLocaleDateString()
                          : ''}
                      </td>
                      <td style={{ padding: '10px', borderTop: '1px solid #eee' }}>
                        {owner.email?.trim().toLowerCase() === 'digitalbrandorra@gmail.com' ? (
                          <span className="muted">Protected primary Owner</span>
                        ) : String(owner.user_id) === String(authUser?.user_id) ? (
                          <span className="muted">Current account</span>
                        ) : (
                          <button
                            className="btn btn-outline"
                            type="button"
                            onClick={() => handleDeleteOwner(owner)}
                          >
                            Deactivate
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          }
        </section>
      )}

      <section style={cardStyle}>
<h3>Session</h3>
        <p className="muted">Sign out of your current Brandorra account.</p>
        <button className="btn btn-outline" type="button" onClick={onLogout}>
          Logout
        </button>
      </section>
    </div>
  );
}

const formatNotificationTime = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';

  const diffMinutes = Math.floor((Date.now() - date.getTime()) / 60000);
  if (diffMinutes < 1) return 'Just now';
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  if (diffMinutes < 24 * 60) return `${Math.floor(diffMinutes / 60)}h ago`;
  if (diffMinutes < 7 * 24 * 60) return `${Math.floor(diffMinutes / (24 * 60))}d ago`;

  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
};

const notificationIcon = (category) => {
  const key = String(category || '').toLowerCase();
  if (key === 'leave') return <CalendarDays size={15} />;
  if (key === 'attendance') return <Clock3 size={15} />;
  if (key === 'payroll') return <Wallet size={15} />;
  return <Bell size={15} />;
};

function App() {
  const [authToken, setAuthToken] = useState(
    () => localStorage.getItem('brandorra_auth_token') || ''
  );
  const [authUser, setAuthUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authInitializing, setAuthInitializing] = useState(true);
  const [authError, setAuthError] = useState('');

  // Restore the existing login session after refresh
  useEffect(() => {
    const savedToken = localStorage.getItem('brandorra_auth_token');

    if (!savedToken) {
      setAuthInitializing(false);
      return;
    }

    let cancelled = false;

    const restoreSession = async () => {
      try {
        const profile = await getProfile(savedToken);

        if (!cancelled) {
          setAuthToken(savedToken);
          setAuthUser(profile.user);
        }
      } catch (error) {
        localStorage.removeItem('brandorra_auth_token');

        if (!cancelled) {
          setAuthToken('');
          setAuthUser(null);
        }
      } finally {
        if (!cancelled) {
          setAuthInitializing(false);
        }
      }
    };

    restoreSession();

    return () => {
      cancelled = true;
    };
  }, []);

  const handleLogin = async (email, password) => {
    setAuthLoading(true);
    setAuthError('');

    try {
      const result = await apiLogin(email, password);
      const profile = await getProfile(result.token);

      localStorage.setItem('brandorra_auth_token', result.token);

      setAuthToken(result.token);
      setAuthUser(profile.user);
    } catch (error) {
      setAuthError(error.message || 'Unable to sign in. Please try again.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('brandorra_auth_token');

    setAuthToken('');
    setAuthUser(null);
    setAuthError('');
    setNotifications([]);
    setNotificationUnread(0);
    setNotificationsOpen(false);
    setActive('Dashboard');
  };

  const [notifications, setNotifications] = useState([]);
  const [notificationUnread, setNotificationUnread] = useState(0);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationsLoading, setNotificationsLoading] = useState(false);

  useEffect(() => {
    if (!authToken) {
      setNotifications([]);
      setNotificationUnread(0);
      return;
    }

    let cancelled = false;

    const load = async (showSpinner = false) => {
      if (showSpinner) setNotificationsLoading(true);

      try {
        const result = await getNotifications(authToken, 20);
        if (!cancelled) {
          setNotifications(Array.isArray(result.notifications) ? result.notifications : []);
          setNotificationUnread(Number(result.unread_count) || 0);
        }
      } catch {
        // Notifications are non-critical; keep the previous list on failure.
      } finally {
        if (!cancelled && showSpinner) setNotificationsLoading(false);
      }
    };

    load(true);
    const timer = setInterval(() => load(false), 45000);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [authToken]);

  const openNotification = async (notification) => {
    setNotificationsOpen(false);
    if (notification.tab) setActive(notification.tab);

    if (notification.is_read) return;

    setNotifications(prev => prev.map(item =>
      item.notification_id === notification.notification_id
        ? { ...item, is_read: true }
        : item
    ));
    setNotificationUnread(count => Math.max(0, count - 1));

    try {
      await markNotificationRead(authToken, notification.notification_id);
    } catch {
      // The badge will correct itself on the next poll.
    }
  };

  const markAllRead = async () => {
    setNotifications(prev => prev.map(item => ({ ...item, is_read: true })));
    setNotificationUnread(0);

    try {
      await markAllNotificationsRead(authToken);
    } catch {
      // The next poll restores the real state if the update failed.
    }
  };

  const [ifscStatus, setIfscStatus] = useState({
    employee: { loading: false, message: '' },
    payroll: { loading: false, message: '' }
  });
  const ifscRequests = useRef({ employee: '', payroll: '' });

  // Clears the lookup cache and hint for one form so the same IFSC can be
  // looked up again after the form is cancelled, saved or reopened.
  const resetIfscLookup = (target) => {
    ifscRequests.current[target] = '';
    setIfscStatus(old => ({
      ...old,
      [target]: { loading: false, message: '' }
    }));
  };

  // Fills the bank name and branch from the IFSC code. Runs once per code and
  // silently keeps manual values when the lookup fails.
  const runIfscLookup = async (target, rawCode, applyBankDetails) => {
    const code = String(rawCode || '').trim().toUpperCase();
    const update = patch => setIfscStatus(old => ({
      ...old,
      [target]: { ...old[target], ...patch }
    }));

    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(code)) {
      ifscRequests.current[target] = '';
      update({ loading: false, message: '' });
      return;
    }

    if (ifscRequests.current[target] === code) return;

    ifscRequests.current[target] = code;
    update({ loading: true, message: 'Looking up bank and branch…' });

    try {
      const data = await lookupIfsc(authToken, code);

      if (ifscRequests.current[target] !== code) return;

      const bankName = data.bank || '';
      const branchName = data.branch || '';

      if (target === 'employee') {
        setEmployeeForm(old => ({
          ...old,
          bank_name: bankName || old.bank_name,
          bank_branch: branchName || old.bank_branch
        }));
      } else if (typeof applyBankDetails === 'function') {
        // The payroll form lives inside the Payroll closure, so it passes its
        // own setter instead of relying on an out-of-scope reference.
        applyBankDetails(bankName, branchName);
      }

      update({
        loading: false,
        message: [bankName, branchName].filter(Boolean).join(' · ')
          || 'Bank details filled from IFSC.'
      });
    } catch (error) {
      if (ifscRequests.current[target] !== code) return;

      ifscRequests.current[target] = '';
      update({
        loading: false,
        message: error.message || 'IFSC lookup failed. Fill bank details manually.'
      });
    }
  };

  
const [clientRecords,setClientRecords] = useState([]);
const [retainerRecords, setRetainerRecords] = useState([]);
const [retainersLoading, setRetainersLoading] = useState(false);
const [retainersError, setRetainersError] = useState('');

const [clientsLoading,setClientsLoading] = useState(false);
const [clientsError,setClientsError] = useState('');
const [clientForm,setClientForm] = useState({client_name:'',company_name:'',contact_person:'',email:'',phone:'',industry:'',status:'prospect',notes:''});
 const [editingClientId, setEditingClientId] = useState(null);
 const [editingRetainerId, setEditingRetainerId] = useState(null);
 const [showArchivedRetainers, setShowArchivedRetainers] = useState(false);
 const [renewRetainerId, setRenewRetainerId] = useState(null);
 const [renewRetainerForm, setRenewRetainerForm] = useState({
   new_fee_amount: '',
   new_renewal_date: '',
   note: ''
 });
 const [retainerHistory, setRetainerHistory] = useState([]);
 const [retainerHistoryLoading, setRetainerHistoryLoading] = useState(false);

const makeEmptyRetainerForm = () => ({
  client_id: '',
  retainer_name: '',
  plan_name: '',
  service_scope: '',
  fee_amount: '',
  currency: 'INR',
  billing_frequency: 'monthly',
  start_date: '',
  end_date: '',
  renewal_date: '',
  auto_renew: false,
  payment_terms: '',
  account_manager: '',
  status: 'pending',
  notes: ''
});

const [retainerForm, setRetainerForm] = useState(makeEmptyRetainerForm);

// Employee management state
const [employeeRecords, setEmployeeRecords] = useState([]);
const [showOffboardedEmployees, setShowOffboardedEmployees] = useState(false);
const [departmentRecords, setDepartmentRecords] = useState([]);
const [employeesLoading, setEmployeesLoading] = useState(false);
const [employeesError, setEmployeesError] = useState('');
const [editingEmployeeId, setEditingEmployeeId] = useState(null);


const [employeeForm, setEmployeeForm] = useState({
  full_name: '',
  employee_code: '',
  work_email: '',
  phone: '',
  job_title: '',
  custom_job_title: '',
  department_id: '',
  employment_type: 'full_time',
  employment_status: 'active',
  joining_date: '',
  gender: '',
  pan_number: '',
  uan_number: '',
  esic_number: '',
  work_location: '',
  leaving_date: '',
  bank_account_holder_name: '',
  bank_name: '',
  bank_account_number: '',
  bank_ifsc_code: '',
  bank_branch: ''
});

// Influencer management state
const [influencerRecords, setInfluencerRecords] = useState([]);
const [influencersLoading, setInfluencersLoading] = useState(false);
const [influencersError, setInfluencersError] = useState('');
useEffect(() => {
  if (!authToken) return;

  let cancelled = false;

  const loadEmployees = async () => {
    setEmployeesLoading(true);
    setEmployeesError('');

    try {
      const result = await getEmployees(authToken);

      if (!cancelled) {
        setEmployeeRecords(result.employees || []);
      }
    } catch (error) {
      if (!cancelled) {
        setEmployeesError(
          error.message || 'Unable to load employees.'
        );
      }
    } finally {
      if (!cancelled) {
        setEmployeesLoading(false);
      }
    }
  };

  loadEmployees();

  return () => {
    cancelled = true;
  };
}, [authToken]);

 
  // Load clients from the backend
  useEffect(() => {
    if (!authToken) return;

    let cancelled = false;

    const loadClients = async () => {
      setClientsLoading(true);
      setClientsError('');

      try {
        const result = await getClients(authToken);

        if (!cancelled) {
          setClientRecords(result.clients || []);
        }
      } catch (error) {
        if (!cancelled) {
          setClientsError(error.message || 'Unable to load clients.');
        }
      } finally {
        if (!cancelled) {
          setClientsLoading(false);
        }
      }
    };

    loadClients();

    return () => {
      cancelled = true;
    };
  }, [authToken]);

  // Load influencers from the backend
  useEffect(() => {
    if (!authToken) return;

    let cancelled = false;

    const loadInfluencers = async () => {
      setInfluencersLoading(true);
      setInfluencersError('');

      try {
        const result = await getInfluencers(authToken);

        if (!cancelled) {
          setInfluencerRecords(result.influencers || []);
        }
      } catch (error) {
        if (!cancelled) {
          setInfluencersError(error.message || 'Unable to load influencers.');
        }
      } finally {
        if (!cancelled) {
          setInfluencersLoading(false);
        }
      }
    };

    loadInfluencers();

    return () => {
      cancelled = true;
    };
  }, [authToken]);


  useEffect(() => {
    if (!authToken) return;
    let cancelled = false;

    const loadRetainers = async () => {
      setRetainersLoading(true);
      setRetainersError('');

      try {
        const result = await getRetainers(
          authToken,
          showArchivedRetainers ? { includeArchived: 1 } : {}
        );
        if (!cancelled) {
          setRetainerRecords(result.retainers || []);
        }
      } catch (error) {
        if (!cancelled) {
          setRetainersError(error.message || 'Unable to load retainers.');
        }
      } finally {
        if (!cancelled) setRetainersLoading(false);
      }
    };

    loadRetainers();

    return () => {
      cancelled = true;
    };
  }, [authToken, showArchivedRetainers]);

  
useEffect(() => {
  if (!authToken) return;

  let cancelled = false;

  const loadCandidates = async () => {
    try {
      const result = await getCandidates(authToken);

      if (!cancelled) {
        const sourceDisplayMap = {
          linkedin: 'LinkedIn',
          indeed: 'Indeed',
          workindia: 'WorkIndia',
          hirect: 'Hirect',
          referral: 'Referral',
          website: 'Direct Application',
          other: 'Other',
        };

        const statusDisplayMap = {
          new_application: 'New',
          screened: 'Screened',
          shortlisted: 'Shortlisted',
          interview_scheduled: 'Interview',
          trial_task_assigned: 'Trial Task',
          offer_extended: 'Offer',
          hired: 'Hired',
          rejected: 'Rejected',
        };

        const mappedCandidates = (result.candidates || []).map(
          (candidate) => ({
            ...candidate,
            id: candidate.candidate_id,
            name: candidate.full_name || '',
            role: candidate.current_job_title || candidate.applied_for || '',
            experience: candidate.experience_years != null
              ? `${candidate.experience_years} yrs`
              : '',
            ctc: candidate.expected_ctc != null
              ? String(candidate.expected_ctc)
              : '',
            skills: candidate.core_skills || '',
            source: sourceDisplayMap[candidate.source_platform] || 'Other',
            status: statusDisplayMap[candidate.hiring_status] || 'New',
          })
        );

        setCandidateRecords(mappedCandidates);
        setCandidateDataLoaded(true);
      }
    } catch (error) {
      console.error('Unable to load candidates:', error);

      if (!cancelled) {
        toast('Unable to load candidates from the server.');
      }
    }
  };

  loadCandidates();

  return () => {
    cancelled = true;
  };
}, [authToken]);


  const [active,setActive] = useState('Dashboard'); const [query,setQuery] = useState(''); const [globalQuery,setGlobalQuery] = useState(''); const [mobileOpen,setMobileOpen] = useState(false); const [modal,setModal] = useState(''); 
  const [createdEmployeeCredentials, setCreatedEmployeeCredentials] = useState(null);
  const [candidateRecords,setCandidateRecords] = useState(initialCandidates); const [candidateDataLoaded,setCandidateDataLoaded] = useState(false); 
  const [resumeRecords, setResumeRecords] = useState([]);
  const [resumeLoading, setResumeLoading] = useState(false);
  const [resumeError, setResumeError] = useState('');
  const [resumePreviewUrl, setResumePreviewUrl] = useState('');
  const [selectedCandidate,setSelectedCandidate] = useState(initialCandidates[0]); const [candidateSource,setCandidateSource] = useState('All sources'); const [candidateStatus,setCandidateStatus] = useState('All statuses'); const [clientFilter,setClientFilter] = useState('All clients'); const [tasksState,setTasksState] = useState([]); const [projectRecords,setProjectRecords] = useState([]); const [tasksLoading,setTasksLoading] = useState(false); const [taskSaving,setTaskSaving] = useState(false); const [taskForm,setTaskForm] = useState({project_id:'',title:'',workstream:'',description:'',priority:'medium',due_date:''}); const [projectForm,setProjectForm] = useState({project_name:'',description:'',status:'planning',priority:'medium',start_date:'',due_date:''});
  const [editingProjectId, setEditingProjectId] = useState(null);
  const [campaignRecords,setCampaignRecords] = useState([]);
  const [calendarEvents, setCalendarEvents] = useState([]);
  const [calendarLoading, setCalendarLoading] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(() => new Date());
  const [calendarForm, setCalendarForm] = useState({
    title: '', description: '', content_type: 'Post', platform: '',
    status: 'planned', scheduled_at: '', location: '', client_id: '', project_id: ''
  });
  const [editingCalendarId, setEditingCalendarId] = useState(null);

  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [attendanceLoading, setAttendanceLoading] = useState(false);
  const [leaveLoading, setLeaveLoading] = useState(false);
  const [attendanceError, setAttendanceError] = useState('');
  const [leaveError, setLeaveError] = useState('');
  const [attendanceActionLoading, setAttendanceActionLoading] = useState('');
  const [leaveSaving, setLeaveSaving] = useState(false);
  const [leaveFormOpen, setLeaveFormOpen] = useState(false);
  const [attendanceFrom, setAttendanceFrom] = useState(
    () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
  );
  const [attendanceTo, setAttendanceTo] = useState(
    () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
  );
  const [leaveForm, setLeaveForm] = useState({
    leave_type: 'Casual Leave',
    start_date: '',
    end_date: '',
    reason: '',
  });
  const [campaignsLoading,setCampaignsLoading] = useState(false);
  const [campaignForm,setCampaignForm] = useState({campaign_name:'',project_id:'',client_id:'',campaign_type:'',description:'',budget_amount:'',currency:'INR',start_date:'',end_date:'',status:'planning'});
  const [editingCampaignId, setEditingCampaignId] = useState(null); const [notice,setNotice] = useState(''); const [uploadedResume,setUploadedResume] = useState(null); const [candidateForm,setCandidateForm] = useState({name:'',role:'',experience:'',ctc:'',source:'LinkedIn',status:'New',skills:'',email:'',phone:''});
  const [clientRetainerTab, setClientRetainerTab] = useState('clients');
  useEffect(() => {
  if (!authToken || !selectedCandidate?.id) {
    setResumeRecords([]);
    setResumeError('');
    return;
  }

  // Clear any popup-blocked preview when the selected candidate changes.
  setResumePreviewUrl((previousUrl) => {
    if (previousUrl) URL.revokeObjectURL(previousUrl);
    return '';
  });

  let cancelled = false;

  const loadResumeRecords = async () => {
    setResumeLoading(true);
    setResumeError('');

    try {
      const result = await getCandidateResumes(
        authToken,
        selectedCandidate.id
      );

      if (!cancelled) {
        setResumeRecords(result.resumes || []);
      }
    } catch (error) {
      if (!cancelled) {
        setResumeRecords([]);
        setResumeError(error.message || 'Unable to load resume history.');
      }
    } finally {
      if (!cancelled) {
        setResumeLoading(false);
      }
    }
  };

  loadResumeRecords();

  return () => {
    cancelled = true;
  };
}, [authToken, selectedCandidate?.id]);

  
useEffect(() => {
  if (!authToken) return;

  let cancelled = false;

  const loadCandidates = async () => {
    try {
      const result = await getCandidates(authToken);

      if (!cancelled) {
        const sourceDisplayMap = {
          linkedin: 'LinkedIn',
          indeed: 'Indeed',
          workindia: 'WorkIndia',
          hirect: 'Hirect',
          referral: 'Referral',
          website: 'Direct Application',
          other: 'Other',
        };

        const statusDisplayMap = {
          new_application: 'New',
          screened: 'Screened',
          shortlisted: 'Shortlisted',
          interview_scheduled: 'Interview',
          trial_task_assigned: 'Trial Task',
          offer_extended: 'Offer',
          hired: 'Hired',
          rejected: 'Rejected',
        };

        const mappedCandidates = (result.candidates || []).map(
          (candidate) => ({
            ...candidate,
            id: candidate.candidate_id,
            name: candidate.full_name || '',
            role: candidate.current_job_title || candidate.applied_for || '',
            experience: candidate.experience_years != null
              ? `${candidate.experience_years} yrs`
              : '',
            ctc: candidate.expected_ctc != null
              ? String(candidate.expected_ctc)
              : '',
            skills: candidate.core_skills || '',
            source: sourceDisplayMap[candidate.source_platform] || 'Other',
            status: statusDisplayMap[candidate.hiring_status] || 'New',
          })
        );

        setCandidateRecords(mappedCandidates);
        setCandidateDataLoaded(true);
      }
    } catch (error) {
      console.error('Unable to load candidates:', error);

      if (!cancelled) {
        toast('Unable to load candidates from the server.');
      }
    }
  };

  loadCandidates();

  return () => {
    cancelled = true;
  };
}, [authToken]);


 const filteredCandidates = useMemo(()=>candidateRecords.filter(c=>(candidateSource==='All sources'||c.source===candidateSource)&&(candidateStatus==='All statuses'||c.status===candidateStatus)&&`${c.name} ${c.role} ${c.skills} ${c.source} ${c.email} ${c.experience}`.toLowerCase().includes(query.toLowerCase())),[candidateRecords,candidateSource,candidateStatus,query]);
 const filteredClients = useMemo(()=>clientRecords.filter(c=>(clientFilter==="All clients"||c.status===clientFilter)&&`${c.client_name||""} ${c.company_name||""} ${c.contact_person||""} ${c.email||""} ${c.industry||""}`.toLowerCase().includes(query.toLowerCase())),[clientRecords,query,clientFilter]);
const filteredProjects = projectRecords.filter(p=>`${p.project_name||""} ${p.client_name||""} ${p.description||""} ${p.status||""} ${p.priority||""}`.toLowerCase().includes(query.trim().toLowerCase()));
const filteredRetainers = retainerRecords.filter(r=>`${r.client_name||""} ${r.retainer_name||""} ${r.plan_name||""} ${r.service_scope||""} ${r.account_manager||""} ${r.payment_terms||""} ${r.renewal_date||""} ${r.fee_amount??""} ${r.currency||""} ${r.billing_frequency||""} ${r.status||""}`.toLowerCase().includes(query.trim().toLowerCase()));
 const toast = msg => {setNotice(msg); setTimeout(()=>setNotice(''),2600)};
 const refreshClients = async () => {
   const result = await getClients(authToken);
   setClientRecords(result.clients || []);
 };
 const refreshRetainers = async () => {
   const result = await getRetainers(
     authToken,
     showArchivedRetainers ? { includeArchived: 1 } : {}
   );
   setRetainerRecords(result.retainers || []);
 };

 const refreshCalendarEvents = async () => {
   if (!authToken) return;
   setCalendarLoading(true);
   try {
     const result = await getContentCalendarEvents(authToken);
     setCalendarEvents(result.events || []);
   } catch (error) {
     toast(error.message || 'Unable to load calendar events.');
   } finally {
     setCalendarLoading(false);
   }
 };

 useEffect(() => {
   refreshCalendarEvents();
 }, [authToken]);

 const refreshCampaigns = async () => {
   if (!authToken) return;
   setCampaignsLoading(true);
   try {
     const result = await getCampaigns(authToken);
     setCampaignRecords(result.campaigns || []);
   } catch (error) {
     toast(error.message || 'Unable to load campaigns.');
   } finally {
     setCampaignsLoading(false);
   }
 };
 const refreshProjectsAndTasks = async () => {
   if (!authToken) return;
   setTasksLoading(true);
   try {
     const [projectResult, taskResult] = await Promise.all([
       getProjects(authToken),
       getTasks(authToken)
     ]);
     setProjectRecords(projectResult.projects || []);
     const stageLabels = {backlog:'Backlog',to_do:'To Do',in_progress:'In Progress',client_review:'Client Review',completed:'Completed'};
     setTasksState((taskResult.tasks || []).map(task => ({
       ...task,
       id: task.task_id,
       tag: task.workstream || 'General',
       client: task.client_name || task.project_name || 'No client',
       priority: task.priority ? task.priority.charAt(0).toUpperCase() + task.priority.slice(1) : 'Medium',
       date: task.due_date || '',
       stage: stageLabels[task.stage] || 'Backlog'
     })));
   } catch (error) {
     toast(error.message || 'Unable to load projects and tasks.');
   } finally {
     setTasksLoading(false);
   }
 };

 useEffect(() => {
   if (authToken) { refreshProjectsAndTasks(); refreshCampaigns(); }
   else {
     setProjectRecords([]);
     setTasksState([]);
     setCampaignRecords([]);
   }
 }, [authToken]);
 const openEditProject = project => {
   setEditingProjectId(project.project_id);
   setProjectForm({
     project_name: project.project_name || '',
     description: project.description || '',
     status: project.status || 'planning',
     priority: project.priority || 'medium',
     start_date: project.start_date ? String(project.start_date).slice(0, 10) : '',
     due_date: project.due_date ? String(project.due_date).slice(0, 10) : ''
   });
   setModal('Edit project');
 };
 const openEditCampaign = campaign => {
   setEditingCampaignId(campaign.campaign_id);
   setCampaignForm({
     campaign_name: campaign.campaign_name || '',
     project_id: campaign.project_id ? String(campaign.project_id) : '',
     client_id: campaign.client_id ? String(campaign.client_id) : '',
     campaign_type: campaign.campaign_type || '',
     description: campaign.description || '',
     budget_amount: campaign.budget_amount != null ? String(campaign.budget_amount) : '',
     currency: campaign.currency || 'INR',
     start_date: campaign.start_date ? String(campaign.start_date).slice(0, 10) : '',
     end_date: campaign.end_date ? String(campaign.end_date).slice(0, 10) : '',
     status: campaign.status || 'planning'
   });
   setModal('Edit campaign');
 };
 const openEditClient = client => {
   setEditingClientId(client.client_id);
   setClientForm({
     client_name: client.client_name || '',
     company_name: client.company_name || '',
     contact_person: client.contact_person || '',
     email: client.email || '',
     phone: client.phone || '',
     industry: client.industry || '',
     status: client.status || 'prospect',
     notes: client.notes || ''
   });
   setModal('Edit client');
 };
 const removeClient = async client => {
   if (!window.confirm(`Delete client "${client.client_name}"? This action cannot be undone.`)) return;
   try {
     await deleteClient(authToken, client.client_id);
     await refreshClients();
     await refreshRetainers();
     toast('Client deleted successfully.');
   } catch (error) {
     toast(error.message || 'Unable to delete client. Check linked retainers and permissions.');
   }
 };
 const openEditRetainer = retainer => {
   setEditingRetainerId(retainer.retainer_id);
   setRetainerForm({
     client_id: String(retainer.client_id || ''),
     retainer_name: retainer.retainer_name || '',
     plan_name: retainer.plan_name || '',
     service_scope: retainer.service_scope || '',
     fee_amount: retainer.fee_amount ?? '',
     currency: retainer.currency || 'INR',
     billing_frequency: retainer.billing_frequency || 'monthly',
     start_date: retainer.start_date ? String(retainer.start_date).slice(0, 10) : '',
     end_date: retainer.end_date ? String(retainer.end_date).slice(0, 10) : '',
     renewal_date: retainer.renewal_date ? String(retainer.renewal_date).slice(0, 10) : '',
     auto_renew: Boolean(retainer.auto_renew),
     payment_terms: retainer.payment_terms || '',
     account_manager: retainer.account_manager || '',
     status: retainer.status || 'pending',
     notes: retainer.notes || ''
   });
   setModal('Edit retainer');
 };
 const removeRetainer = async retainer => {
   if (!window.confirm(`Archive retainer "${retainer.retainer_name || retainer.client_name}"? It will be hidden from active records, but its renewal history is kept.`)) return;
   try {
     await deleteRetainer(authToken, retainer.retainer_id);
     await refreshRetainers();
     toast('Retainer archived. History retained.');
   } catch (error) {
     toast(error.message || 'Unable to archive retainer.');
   }
 };
 const restoreRetainerRecord = async retainer => {
   try {
     await restoreRetainer(authToken, retainer.retainer_id);
     await refreshRetainers();
     toast('Retainer restored from archive.');
   } catch (error) {
     toast(error.message || 'Unable to restore retainer.');
   }
 };
 const loadRetainerHistory = async retainerId => {
   setRetainerHistoryLoading(true);
   try {
     const result = await getRetainerHistory(authToken, retainerId);
     setRetainerHistory(result.history || []);
   } catch (error) {
     setRetainerHistory([]);
     toast(error.message || 'Unable to load retainer history.');
   } finally {
     setRetainerHistoryLoading(false);
   }
 };
 const openRenewRetainer = retainer => {
   setRenewRetainerId(retainer.retainer_id);
   setRenewRetainerForm({
     new_fee_amount: retainer.fee_amount ?? '',
     new_renewal_date: retainer.renewal_date
       ? String(retainer.renewal_date).slice(0, 10)
       : '',
     note: ''
   });
   setRetainerHistory([]);
   setModal('Renew retainer');
   loadRetainerHistory(retainer.retainer_id);
 };
 const submitRenewRetainer = async () => {
   if (!renewRetainerId) return;
   try {
     const payload = {
       note: renewRetainerForm.note.trim() || null
     };
     if (renewRetainerForm.new_fee_amount !== '' && renewRetainerForm.new_fee_amount !== null) {
       payload.new_fee_amount = renewRetainerForm.new_fee_amount;
     }
     if (renewRetainerForm.new_renewal_date) {
       payload.new_renewal_date = renewRetainerForm.new_renewal_date;
     }
     await renewRetainer(authToken, renewRetainerId, payload);
     await refreshRetainers();
     toast('Retainer renewed and history saved.');
     if (renewRetainerId) await loadRetainerHistory(renewRetainerId);
   } catch (error) {
     toast(error.message || 'Unable to renew retainer.');
   }
 };
 const removeProject = async project => {
   if (!window.confirm(`Delete project "${project.project_name}"? This action cannot be undone.`)) return;
   try {
     await deleteProject(authToken, project.project_id);
     await refreshProjectsAndTasks();
     toast('Project deleted successfully.');
   } catch (error) {
     toast(error.message || 'Unable to delete project. Check linked tasks, campaigns and permissions.');
   }
 };
 const removeCampaign = async campaign => {
   if (!window.confirm(`Delete campaign "${campaign.campaign_name}"? This action cannot be undone.`)) return;
   try {
     await deleteCampaign(authToken, campaign.campaign_id);
     await refreshCampaigns();
     toast('Campaign deleted successfully.');
   } catch (error) {
     toast(error.message || 'Unable to delete campaign. Check linked influencer assignments and permissions.');
   }
 };
 const removeTask = async task => {
   if (!window.confirm(`Delete task "${task.title}"? This action cannot be undone.`)) return;
   try {
     await deleteTask(authToken, task.task_id);
     await refreshProjectsAndTasks();
     toast('Task deleted successfully.');
   } catch (error) {
     toast(error.message || 'Unable to delete task.');
   }
 };
 const moveTask = async (taskId, stage) => {
   const stageCodes = {'Backlog':'backlog','To Do':'to_do','In Progress':'in_progress','Client Review':'client_review','Completed':'completed'};
   try {
     await updateTask(authToken, taskId, {stage: stageCodes[stage]});
     await refreshProjectsAndTasks();
     toast('Task stage updated.');
   } catch (error) {
     toast(error.message || 'Unable to update task stage.');
   }
 };
 const isOwnerUser = (authUser?.roles || []).some(role => String(role).toLowerCase() === 'owner');
 const visibleNav = isOwnerUser
   ? [...nav.slice(0, nav.length - 1), ['Owner Console', ShieldCheck], nav[nav.length - 1]]
   : nav;
 const Sidebar = () => <aside className={`sidebar ${mobileOpen?'open':''}`}><div className="brand"><img src={logo} alt="Brandorra Digital banner"/><button className="close-mobile" onClick={()=>setMobileOpen(false)}><X size={18}/></button></div><nav>{visibleNav.map(([label,Icon])=><button key={label} className={`nav-item ${active===label?'active':''}`} onClick={()=>{setActive(label);setMobileOpen(false);setQuery('')}}><Icon size={17}/><span>{label}</span></button>)}</nav><div className="user-card"><div className="avatar">{(authUser?.fullName || "User").split(" ").map(part=>part[0]).join("").slice(0,2).toUpperCase()}</div><div><b>{authUser?.fullName}</b><small style={{ display: "inline-block", marginTop: "3px", padding: "2px 8px", borderRadius: "6px", background: "rgba(255,255,255,0.12)", color: "#e5e7eb", fontWeight: 700, textTransform: "capitalize", letterSpacing: "0.2px" }}>{(authUser?.roles || []).map(role => String(role).charAt(0).toUpperCase() + String(role).slice(1).toLowerCase()).join(" | ") || "User"}</small></div><button className="text-btn" onClick={handleLogout}>Logout</button></div></aside>;
  const makeGlobalSearchResults = (records, module, titleFields) =>
    (records || []).map(record => {
      const title = titleFields.map(field => record?.[field]).find(value => value != null && String(value).trim());
      return {
        title: String(title || "Untitled record"),
        module,
        searchable: Object.values(record || {}).map(value => String(value ?? "")).join(" ").toLowerCase()
      };
    }).filter(item => item.searchable.includes(globalQuery.trim().toLowerCase()));

  const globalSearchResults = globalQuery.trim().length < 2 ? [] : [
    ...makeGlobalSearchResults(clientRecords, "Clients & Retainers", ["client_name", "name", "company_name"]),
    ...makeGlobalSearchResults(retainerRecords, "Clients & Retainers", ["retainer_name", "client_name", "name"]),
    ...makeGlobalSearchResults(projectRecords, "Projects & Campaigns", ["project_name", "name", "title"]),
    ...makeGlobalSearchResults(campaignRecords, "Projects & Campaigns", ["campaign_name", "name", "title"]),
    ...makeGlobalSearchResults(calendarEvents, "Content Calendar", ["title", "event_name"]),
    ...makeGlobalSearchResults(employeeRecords, "Employees", ["full_name", "employee_name", "name"]),
    ...makeGlobalSearchResults(candidateRecords, "Recruitment & Resumes", ["name", "full_name", "candidate_name"]),
    ...makeGlobalSearchResults(influencerRecords, "Influencers", ["handle", "full_name", "name"])
  ].slice(0, 8);

  const Header = () => <header className="topbar">
    <button className="icon-btn menu-toggle" onClick={() => setMobileOpen(!mobileOpen)}><Menu size={19}/></button>
    <div className="global-search" style={{ position: "relative" }}>
      <Search size={16}/>
      <input value={globalQuery} onChange={e => setGlobalQuery(e.target.value)} placeholder="Search clients, projects, employees, candidates..."/>
      <kbd>Ctrl + K</kbd>
      {globalQuery.trim().length >= 2 && <div className="global-search-results" style={{ position: "absolute", top: "calc(100% + 8px)", left: 0, right: 0, zIndex: 1000, background: "var(--card, #fff)", border: "1px solid var(--border, #ddd)", borderRadius: "10px", boxShadow: "0 8px 24px rgba(0,0,0,.12)", maxHeight: "320px", overflowY: "auto", padding: "6px" }}>
        {globalSearchResults.length ? globalSearchResults.map((result, index) => <button key={`${result.module}-${result.title}-${index}`} type="button" onClick={() => { setActive(result.module); setQuery(""); setGlobalQuery(""); setMobileOpen(false); }} style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", width: "100%", padding: "10px 12px", border: 0, background: "transparent", cursor: "pointer", textAlign: "left", borderRadius: "6px" }}>
          <strong>{result.title}</strong>
          <small>{result.module}</small>
        </button>) : <div style={{ padding: "12px", fontSize: "13px" }}>No matching records found.</div>}
      </div>}
    </div>
    <div className="top-actions">
      <div className="notif-wrap">
        <button
          className="icon-btn notif-btn"
          type="button"
          onClick={() => setNotificationsOpen(open => !open)}
          aria-label="Notifications"
          aria-expanded={notificationsOpen}
        >
          <Bell size={18}/>
          {notificationUnread > 0 && <i/>}
        </button>
        {notificationsOpen && (
          <>
            <button
              type="button"
              className="notif-backdrop"
              aria-label="Close notifications"
              onClick={() => setNotificationsOpen(false)}
            />
            <div className="notif-panel" role="dialog" aria-label="Notifications">
              <div className="notif-head">
                <div>
                  <b>Notifications</b>
                  <small>{notificationUnread > 0 ? `${notificationUnread} unread` : 'All caught up'}</small>
                </div>
                {notificationUnread > 0 && (
                  <button type="button" className="notif-mark-all" onClick={markAllRead}>
                    Mark all read
                  </button>
                )}
              </div>
              <div className="notif-list">
                {notificationsLoading && notifications.length === 0 ? (
                  <div className="notif-empty">Loading notifications…</div>
                ) : notifications.length ? (
                  notifications.map(item => (
                    <button
                      key={item.notification_id}
                      type="button"
                      className={`notif-item ${item.is_read ? '' : 'unread'}`}
                      onClick={() => openNotification(item)}
                    >
                      <span className={`notif-icon ${String(item.category || 'general').toLowerCase()}`}>
                        {notificationIcon(item.category)}
                      </span>
                      <span className="notif-copy">
                        <b>{item.title}</b>
                        {item.body && <small>{item.body}</small>}
                        <em>{formatNotificationTime(item.created_at)}</em>
                      </span>
                    </button>
                  ))
                ) : (
                  <div className="notif-empty">You are all caught up.</div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
      <div className="date-pill"><CalendarDays size={15}/> <span>{new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</span></div>
      <div className="avatar" role="button" tabIndex={0} aria-label="Open account settings" onClick={() => setActive("Settings")} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") setActive("Settings"); }}>{(authUser?.fullName || "User").split(" ").map(part => part[0]).join("").slice(0,2).toUpperCase()}</div>
    </div>
  </header>;
 const KPI=({icon:Icon,label,value,sub,color='blue',alert=false})=><div className={`kpi ${alert?'kpi-alert':''}`}><div className={`kpi-icon ${color}`}><Icon size={20}/></div><div className="kpi-content"><span>{label}</span><strong>{value}</strong><small className={alert?'danger':'positive'}>{sub}</small></div></div>;
 const SectionTitle=({title,desc,action, onAction})=><div className="section-title"><div><h2>{title}</h2>{desc&&<p>{desc}</p>}</div>{action&&<button className="btn btn-primary" onClick={onAction}><Plus size={15}/>{action}</button>}</div>;
 const Table=({headers,children})=><div className="table-wrap"><table><thead><tr>{headers.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{children}</tbody></table></div>;
 const Status=({children})=><span className={'status '+String(children).toLowerCase().replace(/[^a-z]+/g,'-')}>{children}</span>;
 const dashboardCurrency = (amount, currency = 'INR') =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency', currency, maximumFractionDigits: 0
  }).format(Number(amount) || 0);

const dashboardActiveClients = clientRecords.filter(c =>
  String(c.status || '').toLowerCase() === 'active'
);

const dashboardActiveRetainers = retainerRecords.filter(r =>
  String(r.status || '').toLowerCase() === 'active'
);

const dashboardActiveCampaigns = campaignRecords.filter(c =>
  String(c.status || '').toLowerCase() === 'active'
);

const dashboardUpcomingEvents = calendarEvents
  .filter(e => e.scheduled_at && new Date(e.scheduled_at) >= new Date())
  .sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at))
  .slice(0, 5);

const dashboardRetainerTotals = Object.entries(
  dashboardActiveRetainers.reduce((totals, r) => {
    const currency = r.currency || 'INR';
    totals[currency] = (totals[currency] || 0) + Number(r.fee_amount || 0);
    return totals;
  }, {})
);

const dashboardBudgetTotals = Object.entries(
  dashboardActiveCampaigns.reduce((totals, c) => {
    const currency = c.currency || 'INR';
    totals[currency] = (totals[currency] || 0) + Number(c.budget_amount || 0);
    return totals;
  }, {})
);

const dashboardAmountLabel = totals =>
  totals.length
    ? totals.map(([currency, amount]) => dashboardCurrency(amount, currency)).join(' · ')
    : 'No records';

const dashboardServiceGroups = Object.entries(
  dashboardActiveCampaigns.reduce((groups, c) => {
    const type = c.campaign_type || 'Unspecified';
    groups[type] = (groups[type] || 0) + 1;
    return groups;
  }, {})
).sort((a, b) => b[1] - a[1]);

const Dashboard = () => <>
  <div className="welcome-row">
    <div className="welcome-text">
      <p className="eyebrow">
        {new Date().toLocaleDateString('en-IN', {
          weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
        }).toUpperCase()}
      </p>
      <h1>Welcome back, {authUser?.fullName || 'there'} <span className="wave">!</span></h1>
      <p className="muted">{String(authUser?.email || "").trim().toLowerCase() === "digitalbrandorra@gmail.com" ? "Let's continue building Brandorra's success. Lead with purpose, support the team, and keep Brandorra moving forward." : (authUser?.roles || []).some(role => String(role).toLowerCase() === "employee") ? "Let's make today productive. Stay focused, collaborate, and deliver great work together." : "Here's what's happening at Brandorra today."}</p>
      <button className="btn btn-outline dashboard-refresh"
        onClick={async () => {
          try {
            await Promise.all([
              refreshClients(),
              refreshRetainers(),
              refreshProjectsAndTasks(),
              refreshCampaigns(),
              refreshCalendarEvents()
            ]);
            toast('Dashboard data refreshed.');
          } catch (error) {
            toast(error.message || 'Unable to refresh dashboard.');
          }
        }}>
        <ChartNoAxesCombined size={16}/> Refresh overview
      </button>
    </div>
    <div className="brandorra-promo-banner">
      <img src={brandorraBanner} alt="Brandorra Digital banner"/>
    </div>
  </div>

  <div className="kpi-grid">
    <KPI icon={Users} label="Active Clients"
      value={dashboardActiveClients.length}
      sub={`${clientRecords.length} total client records`}/>
    <KPI icon={IndianRupee} label="Active Retainer Value"
      value={dashboardAmountLabel(dashboardRetainerTotals)}
      sub={`${dashboardActiveRetainers.length} active retainers`} color="orange"/>
    <KPI icon={ChartNoAxesCombined} label="Active Campaigns"
      value={dashboardActiveCampaigns.length}
      sub={`${campaignRecords.length} total campaigns`} color="cyan"/>
    <KPI icon={Wallet} label="Campaign Budgets"
      value={dashboardAmountLabel(dashboardBudgetTotals)}
      sub="Recorded active campaign budgets" color="purple"/>
    <KPI icon={Users} label="Active Employees"
      value={employeeRecords.filter(e => String(e.employment_status || '').toLowerCase() === 'active').length}
      sub={`${employeeRecords.length} total employee records`} color="blue"/>
    <KPI icon={CalendarDays} label="Upcoming Events"
      value={dashboardUpcomingEvents.length}
      sub="Scheduled future calendar events" color="pink"/>
  </div>

  <div className="dashboard-grid">
    <div className="panel revenue-panel">
      <div className="panel-head">
        <div>
          <h3>Active Retainer Summary</h3>
          <p>Actual active retainer values grouped by currency</p>
        </div>
      </div>
      {dashboardRetainerTotals.length ? dashboardRetainerTotals.map(([currency, amount]) =>
        <div className="event-row" key={currency}>
          <div className="event-info"><b>{currency}</b><small>Active retainer value</small></div>
          <strong>{dashboardCurrency(amount, currency)}</strong>
        </div>
      ) : <div className="empty-state">No active retainer records found.</div>}
      <div className="helper-note">
        Payment collections and outstanding balances will be displayed once payment transaction tracking is integrated.
      </div>
    </div>

    <div className="panel service-panel">
      <div className="panel-head">
        <div>
          <h3>Campaigns by Service</h3>
          <p>Distribution from active campaign records</p>
        </div>
        <button className="text-btn" onClick={() => setActive('Projects & Campaigns')}>View all</button>
      </div>
      <div className="service-legend">
        {dashboardServiceGroups.length ? dashboardServiceGroups.map(([name, count]) =>
          <div key={name}>
            <span>{name}</span><b>{count}</b>
          </div>
        ) : <div className="empty-state">No active campaigns found.</div>}
      </div>
    </div>

    <div className="panel events-panel">
      <div className="panel-head">
        <div>
          <h3>Upcoming Shoots & Events</h3>
          <p>Future events from the content calendar</p>
        </div>
        <button className="text-btn" onClick={() => setActive('Content Calendar')}>View all</button>
      </div>
      {dashboardUpcomingEvents.length ? dashboardUpcomingEvents.map(event => {
        const eventDate = new Date(event.scheduled_at);
        return <div className="event-row" key={event.event_id || event.id || event.scheduled_at}>
          <div className="event-date">
            <b>{eventDate.toLocaleDateString('en-IN', {day:'2-digit'})}</b>
            <small>{eventDate.toLocaleDateString('en-IN', {month:'short'}).toUpperCase()}</small>
          </div>
          <div className="event-info">
            <b>{event.title || 'Calendar event'}</b>
            <small>{event.location || event.content_type || 'Scheduled event'}</small>
          </div>
          <span className="event-count">
            {eventDate.toLocaleDateString('en-IN', {day:'numeric', month:'short'})}
          </span>
        </div>;
      }) : <div className="empty-state">No upcoming calendar events found.</div>}
    </div>
  </div>
</>;

const Retainers = () => (
  <>
    <SectionTitle
  title="Retainer Management"
  desc="Client subscriptions & retainers: fees, renewal dates, terms and renewal history."
  action="Add retainer"
  onAction={() => {
    setEditingRetainerId(null);
    setRetainerForm(makeEmptyRetainerForm());
    setModal('Add retainer');
  }}
/>

    {retainersError && (
      <div className="helper-note">
        <CircleAlert size={15} /> {retainersError}
      </div>
    )}

    {retainersLoading ? (
      <div className="panel empty-state">
        Loading retainers from database...
      </div>
    ) : (
      <div className="panel">
        <div className="toolbar">
          <div className="search-field">
            <Search size={15}/>
            <input placeholder="Search retainer, plan, manager, client..." value={query} onChange={e=>setQuery(e.target.value)}/>
          </div>
          <label className="owner-check" style={{display:'inline-flex',alignItems:'center',gap:'6px',fontSize:'12px',color:'#56637b',whiteSpace:'nowrap'}}>
            <input
              type="checkbox"
              checked={showArchivedRetainers}
              onChange={e=>setShowArchivedRetainers(e.target.checked)}
            />
            Show archived
          </label>
        </div>
        <Table
          headers={[
            'Client',
            'Retainer / Plan',
            'Fee',
            'Billing',
            'Period',
            'Next renewal',
            'Status',
            'Actions'
          ]}
        >
          {filteredRetainers.map(r => (
            <tr key={r.retainer_id}>
              <td><b>{r.client_name || '—'}</b></td>
              <td>
                <b>{r.retainer_name || '—'}</b>
                {r.plan_name && <small style={{display:'block',color:'#8792a6'}}>{r.plan_name}</small>}
                {r.account_manager && <small style={{display:'block',color:'#8792a6'}}>AM: {r.account_manager}</small>}
              </td>
              <td>{r.fee_amount != null && r.fee_amount !== '' ? `${r.currency || 'INR'} ${r.fee_amount}` : '—'}</td>
              <td>
                {r.billing_frequency || '—'}
                {r.payment_terms && <small style={{display:'block',color:'#8792a6'}}>{r.payment_terms}</small>}
              </td>
              <td>{r.start_date || '—'} → {r.end_date || '—'}</td>
              <td>
                {r.renewal_date || '—'}
                <small style={{display:'block',color:'#8792a6'}}>Auto-renew: {r.auto_renew ? 'Yes' : 'No'}</small>
              </td>
              <td><Status>{r.archived_at ? 'Archived' : r.status}</Status></td>
              <td>
                <div className="table-actions">
                  {!r.archived_at && (
                    <button className="icon-btn" title="Edit retainer" onClick={() => openEditRetainer(r)}><Pencil size={15}/></button>
                  )}
                  {!r.archived_at && (
                    <button className="icon-btn" title="Renew retainer & view history" onClick={() => openRenewRetainer(r)}><CalendarClock size={15}/></button>
                  )}
                  {!r.archived_at ? (
                    <button className="icon-btn" title="Archive retainer (keeps history)" onClick={() => removeRetainer(r)}><Trash2 size={15}/></button>
                  ) : (
                    <button className="icon-btn" title="Restore retainer" onClick={() => restoreRetainerRecord(r)}><CheckCircle2 size={15}/></button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </Table>

        {filteredRetainers.length === 0 && (
          <div className="empty-state">
            <Building2 size={24} />
            <b>No retainers found</b>
            <span>No retainer records are currently available.</span>
          </div>
        )}
      </div>
    )}
  </>
);

const Clients = () => (
  <>
    <SectionTitle
      title="Clients & Retainers"
      desc="Manage client profiles, company details and onboarding."
      action={clientRetainerTab === 'clients' ? 'Add client' : undefined}
      onAction={() => {
        setEditingClientId(null);
        setClientForm({client_name:'',company_name:'',contact_person:'',email:'',phone:'',industry:'',status:'prospect',notes:''});
        setModal('Add client');
      }}
    />

    <div className="toolbar">
      <button
        className={`btn ${clientRetainerTab === 'clients' ? 'btn-primary' : 'btn-outline'}`}
        onClick={() => setClientRetainerTab('clients')}
      >
        Clients
      </button>

      <button
        className={`btn ${clientRetainerTab === 'retainers' ? 'btn-primary' : 'btn-outline'}`}
        onClick={() => setClientRetainerTab('retainers')}
      >
        Retainers
      </button>
    </div>

    {clientRetainerTab === 'clients' && (
      <>
        <div className="toolbar">
          <div className="search-field">
            <Search size={15} />
            <input
              placeholder="Search clients..."
              value={query}
              onChange={e => setQuery(e.target.value)}
            />
          </div>

          <select
            value={clientFilter}
            onChange={e => setClientFilter(e.target.value)}
          >
            <option>All clients</option>
            <option value="prospect">Prospect</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="archived">Archived</option>
          </select>
        </div>

        {clientsError && (
          <div className="helper-note">
            <CircleAlert size={15} /> {clientsError}
          </div>
        )}

        {clientsLoading ? (
          <div className="panel empty-state">
            Loading clients from database...
          </div>
        ) : (
          <div className="panel">
            <Table headers={[
              'Client / Brand',
              'Company',
              'Contact person',
              'Industry',
              'Email',
              'Status',
              'Actions'
            ]}>
              {filteredClients.map(c => (
                <tr key={c.client_id}>
                  <td>
                    <div className="client-name">
                      <span className="client-logo">
                        {(c.client_name || 'C')[0].toUpperCase()}
                      </span>
                      <b>{c.client_name}</b>
                    </div>
                  </td>
                  <td>{c.company_name || '—'}</td>
                  <td>{c.contact_person || '—'}</td>
                  <td>{c.industry || '—'}</td>
                  <td>{c.email || '—'}</td>
                  <td><Status>{c.status}</Status></td>
                  <td>
                    <div className="table-actions">
                      <button className="icon-btn" title="Edit client" onClick={() => openEditClient(c)}><Pencil size={15}/></button>
                      <button className="icon-btn" title="Delete client" onClick={() => removeClient(c)}><Trash2 size={15}/></button>
                    </div>
                  </td>
                </tr>
              ))}
            </Table>

            {filteredClients.length === 0 && (
              <div className="empty-state">
                <Building2 size={24} />
                <b>No clients found</b>
                <span>
                  {clientsError
                    ? 'Check your access or backend connection.'
                    : 'No matching client records are available.'}
                </span>
              </div>
            )}
          </div>
        )}
      </>
    )}

    {clientRetainerTab === 'retainers' && <Retainers />}
  </>
);


  const Projects=()=> <>
  <div className="section-title">
    <div><h2>Projects & Campaigns</h2><p>Manage projects and track tasks across the agency workflow.</p></div>
    <div className="section-actions">
      <button className="btn btn-outline" onClick={()=>{setEditingProjectId(null);setProjectForm({project_name:'',description:'',status:'planning',priority:'medium',start_date:'',due_date:''});setModal('Add project')}}>Add project</button>
      <button className="btn btn-primary" onClick={()=>setModal('Add task')} disabled={projectRecords.length===0}>Add task</button>
    </div>
  </div>
  <div className="panel">
    <div className="panel-head"><div><h3>Projects</h3><p>Live records from the projects database</p></div><span className="muted small">{filteredProjects.length} of {projectRecords.length} projects</span></div><div className="toolbar"><div className="search-field"><Search size={15}/><input placeholder="Search projects..." value={query} onChange={e=>setQuery(e.target.value)}/></div></div>
    {projectRecords.length===0?<p className="empty-state">No projects yet. Create your first project to get started.</p>:
      <div className="table-wrap"><table><thead><tr><th>Project</th><th>Status</th><th>Priority</th><th>Due date</th><th>Actions</th></tr></thead><tbody>
      {filteredProjects.map(p=><tr key={p.project_id}><td><b>{p.project_name}</b><div className="muted small">{p.client_name||p.description||'No client assigned'}</div></td><td><Status>{p.status}</Status></td><td>{p.priority}</td><td>{p.due_date || 'Not set'}</td><td><div className="table-actions"><button className="text-btn" onClick={()=>openEditProject(p)}><Pencil size={14}/> Edit</button><button className="text-btn" onClick={()=>removeProject(p)}><Trash2 size={14}/> Delete</button></div></td></tr>)}
      </tbody></table></div>}
  </div>
  <div className="toolbar"><b>Task Kanban</b><div className="toolbar-spacer"/><span className="muted small">Move tasks using the stage menu</span></div>
  {tasksLoading?<p className="muted">Loading projects and tasks...</p>:<div className="kanban">{['Backlog','To Do','In Progress','Client Review','Completed'].map(stage=><div className="kanban-col" key={stage}><div className="kanban-head"><b>{stage}</b><span>{tasksState.filter(t=>t.stage===stage).length}</span></div>{tasksState.filter(t=>t.stage===stage).map(t=><div className="task-card" key={t.task_id}><div className="task-tag">{t.tag}</div><b>{t.title}</b><small>{t.client}</small><div className="task-bottom"><Status>{t.priority}</Status><small>{t.date||'No due date'}</small></div><div className="task-actions"><select aria-label={`Move ${t.title}`} value={t.stage} onChange={e=>moveTask(t.task_id,e.target.value)}>{['Backlog','To Do','In Progress','Client Review','Completed'].map(s=><option key={s}>{s}</option>)}</select><button className="text-btn" onClick={()=>removeTask(t)} title="Delete task"><Trash2 size={14}/> Delete</button></div></div>)}</div>)}</div>}
  {!tasksLoading&&tasksState.length===0&&<p className="empty-state">No tasks yet. Add a task to populate your Kanban board.</p>}

  <div className="panel">
    <div className="panel-head">
      <div><h3>Campaigns</h3><p>Live campaign records linked to projects and clients</p></div>
      <button className="btn btn-primary" onClick={()=>setModal('Add campaign')}>Add campaign</button>
    </div>
    {campaignsLoading?<p className="muted">Loading campaigns...</p>:campaignRecords.length===0?
      <p className="empty-state">No campaigns yet. Create your first campaign.</p>:
      <div className="table-wrap"><table>
        <thead><tr><th>Campaign</th><th>Project</th><th>Client</th><th>Budget</th><th>Status</th><th>Dates</th><th>Actions</th></tr></thead>
        <tbody>{campaignRecords.map(c=><tr key={c.campaign_id}>
          <td><b>{c.campaign_name}</b><div className="muted small">{c.campaign_type||'General campaign'}</div></td>
          <td>{c.project_name||'—'}</td>
          <td>{c.client_name||'—'}</td>
          <td>{c.budget_amount != null ? `${c.currency || 'INR'} ${Number(c.budget_amount).toLocaleString('en-IN')}` : '—'}</td>
          <td><Status>{c.status}</Status></td>
          <td>
  {c.start_date ? String(c.start_date).slice(0, 10) : '—'}
  {' – '}
  {c.end_date ? String(c.end_date).slice(0, 10) : '—'}
</td>
          <td><div className="table-actions"><button className="text-btn" onClick={()=>openEditCampaign(c)}><Pencil size={14}/> Edit</button><button className="text-btn" onClick={()=>removeCampaign(c)}><Trash2 size={14}/> Delete</button></div></td>
        </tr>)}</tbody>
      </table></div>}
  </div></>;
  const Calendar = () => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const start = new Date(year, month, 1 - firstDay.getDay());
    const days = Array.from({ length: 42 }, (_, i) => {
      const date = new Date(start);
      date.setDate(start.getDate() + i);
      return date;
    });
    const monthLabel = calendarMonth.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
    const normalizedCalendarQuery = query.trim().toLowerCase();
    const filteredCalendarEvents = calendarEvents.filter(event =>
      `${event.title || ""} ${event.description || ""} ${event.platform || ""} ${event.content_type || ""} ${event.status || ""} ${event.location || ""}`
        .toLowerCase().includes(normalizedCalendarQuery)
    );

    const openEdit = event => {
      const d = new Date(event.scheduled_at);
      const localDateTime = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
      setCalendarForm({
        title: event.title || '', description: event.description || '',
        content_type: event.content_type || 'Post', platform: event.platform || '',
        status: event.status || 'planned', scheduled_at: localDateTime,
        location: event.location || '',
        client_id: event.client_id ? String(event.client_id) : '',
        project_id: event.project_id ? String(event.project_id) : ''
      });
      setEditingCalendarId(event.event_id);
      setModal('Edit event');
    };

    return <>
      <SectionTitle title="Content & Media Calendar"
        desc="Manage publishing schedules, shoots and creative delivery."
        action="Add event" onAction={() => {
          setCalendarForm({
            title: '', description: '', content_type: 'Post', platform: '',
            status: 'planned', scheduled_at: '', location: '', client_id: '', project_id: ''
          });
          setEditingCalendarId(null);
          setModal('Add event');
        }} />
      <div className="toolbar inner-toolbar">
        <div className="search-field">
          <Search size={15}/>
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search calendar events..."
          />
        </div>
      </div>

      <div className="panel calendar-panel">
        <div className="panel-head">
          <div><h3>{monthLabel}</h3><p>{calendarLoading ? 'Loading events...' : calendarEvents.length + ' saved calendar events'}</p></div>
          <div className="calendar-controls">
            <button className="btn btn-outline" aria-label="Previous month"
            onClick={() => setCalendarMonth(new Date(year, month - 1, 1))}>
            <ChevronLeft size={18}/>
            </button>
            <button className="btn btn-outline"
            onClick={() => setCalendarMonth(new Date())}>
              Today
            </button>
            <button className="btn btn-outline" aria-label="Next month"
            onClick={() => setCalendarMonth(new Date(year, month + 1, 1))}>
            <ChevronRight size={18}/>
            </button>
          </div>
        </div>
        <div className="calendar-grid">
          {['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(day => <div className="calendar-day head" key={day}>{day}</div>)}
          {days.map(date => {
            const dayEvents = filteredCalendarEvents.filter(event => new Date(event.scheduled_at).toDateString() === date.toDateString());
            const isToday = date.toDateString() === new Date().toDateString();
            return <div className={`calendar-day ${date.getMonth() !== month ? 'faded' : ''}`} key={date.toISOString()}>
              <span style={isToday ? {
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                minWidth: '28px',
                height: '28px',
                borderRadius: '50%',
                background: '#315EFB',
                color: '#FFFFFF',
                fontWeight: 700
                } : undefined}>
                {date.getDate()}
              </span>
              {dayEvents.map(event => <div className="cal-event-wrap" key={event.event_id}>
                <button className="cal-event pink-event" title={event.title} onClick={() => openEdit(event)}>{event.title}</button>
                <button className="icon-btn" title="Delete event" onClick={async () => {
                  if (!window.confirm('Delete this calendar event?')) return;
                  try {
                    await deleteContentCalendarEvent(authToken, event.event_id);
                    await refreshCalendarEvents();
                    toast('Calendar event deleted.');
                  } catch (error) { toast(error.message || 'Unable to delete event.'); }
                }}><Trash2 size={12}/></button>
              </div>)}
            </div>;
          })}
        </div>
      </div>
    </>;
  };
 const People = () => (
  <>
    <SectionTitle
      title="Employee Management"
      desc="Employee directory, workload and secure document vault."
      action="Add employee"
      onAction={() => {
        resetIfscLookup('employee');
        setModal('Add employee');
      }}
    />

    
<div className="toolbar">
  <div className="search-field">
    <Search size={15} />
    <input
      placeholder="Search employees..."
      value={query}
      onChange={e => setQuery(e.target.value)}
    />
  </div>

  <label className="toolbar-filter">
    <input
      type="checkbox"
      checked={showOffboardedEmployees}
      onChange={e => setShowOffboardedEmployees(e.target.checked)}
    />
    Include offboarded employees
  </label>
</div>


    {employeesLoading && (
      <div className="empty-state">Loading employees...</div>
    )}

    {employeesError && (
      <div className="empty-state">{employeesError}</div>
    )}

    {!employeesLoading && !employeesError && (
      <div className="panel">
        <Table headers={[
  'Employee',
  'Job title',
  'Work email',
  'Joining date',
  'Status',
  'Actions'
]}>
          
{employeeRecords
  .filter(employee =>
    showOffboardedEmployees ||
    ['active', 'on_leave'].includes(employee.employment_status)
  )
  .filter(employee =>
    [
      employee.full_name,
      employee.employee_code,
      employee.job_title,
      employee.work_email
    ].join(' ').toLowerCase().includes(query.toLowerCase())
  )
  .map(employee => (
    <tr key={employee.employee_id}>
      <td>
        <div className="client-name">
          <span className="avatar small-avatar">
            {employee.full_name
              ?.split(' ')
              .map(part => part[0])
              .join('')
              .slice(0, 2)}
          </span>
          <b>{employee.full_name}</b>
        </div>
        <small className="subline">
          {employee.employee_code || 'No employee code'}
        </small>
      </td>

      <td>{employee.job_title || '—'}</td>
      <td>{employee.work_email || '—'}</td>

      <td>
        {employee.joining_date
          ? String(employee.joining_date).slice(0, 10)
          : '—'}
      </td>

      <td>
        <Status>
          {employee.employment_status?.replaceAll('_', ' ') || 'Unknown'}
        </Status>
      </td>

      <td>
        <div className="action-buttons">
          <button
            className="text-btn"
            onClick={() => {
  resetIfscLookup('employee');
  setEditingEmployeeId(employee.employee_id);

  setEmployeeForm({
    full_name: employee.full_name || '',
    employee_code: employee.employee_code || '',
    work_email: employee.work_email || '',
    phone: employee.phone || '',
    job_title: employee.job_title || '',
    custom_job_title: '',
    department_id: employee.department_id || '',
    employment_type: employee.employment_type || 'full_time',
    employment_status: employee.employment_status || 'active',
    joining_date: employee.joining_date
      ? String(employee.joining_date).slice(0, 10)
      : '',
    gender: employee.gender || '',
    pan_number: employee.pan_number || '',
    uan_number: employee.uan_number || '',
    esic_number: employee.esic_number || '',
    work_location: employee.work_location || '',
    leaving_date: employee.leaving_date
      ? String(employee.leaving_date).slice(0, 10)
      : '',
    bank_account_holder_name: employee.bank_account_holder_name || '',
    bank_name: employee.bank_name || '',
    bank_account_number: employee.bank_account_number || '',
    bank_ifsc_code: employee.bank_ifsc_code || '',
    bank_branch: employee.bank_branch || ''
  });

  setModal('Edit employee');
}}
          >
            Edit
          </button>

         
<button
  className="text-btn"
  onClick={async () => {
    if (!window.confirm(`Reset password for ${employee.full_name}?`)) return;

    try {
      const result = await resetEmployeePassword(
        authToken,
        employee.employee_id
      );

      if (!result.temporaryPassword) {
        throw new Error('Temporary password was not returned.');
      }

      setCreatedEmployeeCredentials({
        email: result.user?.email || employee.work_email || '',
        temporaryPassword: result.temporaryPassword,
      });

      setModal('Employee Login Credentials');
    } catch (error) {
      toast(error.message || 'Unable to reset password.');
    }
  }}
>
  Reset Password
</button>


<button
  className="text-btn"
  onClick={async () => {
    if (!window.confirm(
      `Are you sure you want to offboard ${employee.full_name}? Their login will be disabled and employment history preserved.`
    )) return;

    const employmentStatus = window.prompt(
      'Enter employment status: resigned or terminated',
      'resigned'
    );

    if (!employmentStatus) return;

    const normalizedStatus = employmentStatus.trim().toLowerCase();

    if (!['resigned', 'terminated'].includes(normalizedStatus)) {
      toast('Please enter resigned or terminated.');
      return;
    }

    try {
      await offboardEmployee(
        authToken,
        employee.employee_id,
        normalizedStatus,
        'Offboarded by owner'
      );

      const result = await getEmployees(authToken);
      setEmployeeRecords(result.employees || []);

      toast('Employee offboarded successfully. Login access revoked.');
    } catch (error) {
      toast(error.message || 'Unable to offboard employee.');
    }
  }}
>
  Delete
</button>


                

        </div>
      </td>
    </tr>
  ))}

        </Table>

        {employeeRecords.filter(employee =>
          [
            employee.full_name,
            employee.employee_code,
            employee.job_title,
            employee.work_email
          ].join(' ').toLowerCase().includes(query.toLowerCase())
        ).length === 0 && (
          <div className="empty-state">
            <Users size={24} />
            <b>No employees found</b>
            <span>Add an employee or try another search.</span>
          </div>
        )}
      </div>
    )}

    <p className="helper-note">
      <CircleAlert size={15} />
      Employee records are loaded from the connected backend.
      Document vault integration remains a separate task.
    </p>
  </>
);
   const Payroll = () => {
  const permissions = authUser?.permissions || [];
  const canView = permissions.includes('payroll.view');
  const canManage = permissions.includes('payroll.manage');
  const canViewOwnPayslips = permissions.includes('payroll.own_payslip');
  const isPrimaryOwner =
    Boolean(authUser?.is_primary_owner) ||
    String(authUser?.email || '').trim().toLowerCase() === 'digitalbrandorra@gmail.com';

  const [payrollRecords, setPayrollRecords] = useState([]);
  const [myPayslips, setMyPayslips] = useState([]);
  const [payrollLoading, setPayrollLoading] = useState(false);
  const [payrollError, setPayrollError] = useState('');
  const [showPayrollForm, setShowPayrollForm] = useState(false);
const [editingPayrollId, setEditingPayrollId] = useState(null);
const [payrollSaving, setPayrollSaving] = useState(false);
const [payrollForm, setPayrollForm] = useState({
  employee_id: '',
  period_start: '',
  period_end: '',
  gross_pay: '',
  bonus: '0',
  deductions: '0',
  bank_account_holder_name: '',
  bank_name: '',
  bank_account_number: '',
  bank_ifsc_code: '',
  bank_branch: '',
  pf_enabled: false,
  pf_amount: '0',
  tax_enabled: false,
  tax_amount: '0',
  single_deduction_enabled: false,
  single_deduction_amount: '0',
  currency: 'INR'
});
const [downloadingPayslipId, setDownloadingPayslipId] = useState(null);
const [downloadingPayrollPdfId, setDownloadingPayrollPdfId] = useState(null);
const [payrollStructure, setPayrollStructure] = useState(null);
  const [salaryStructures, setSalaryStructures] = useState([]);
  const [salarySearch, setSalarySearch] = useState('');
  const [salaryStatusFilter, setSalaryStatusFilter] = useState('all');

  const filteredSalaryStructures = salaryStructures.filter(record => {
    const search = salarySearch.trim().toLowerCase();
    const matchesSearch = !search ||
      [record.full_name, record.employee_code]
        .some(value => String(value || '').toLowerCase().includes(search));
    const matchesStatus = salaryStatusFilter === 'all' ||
      (salaryStatusFilter === 'active' ? record.is_active : !record.is_active);
    return matchesSearch && matchesStatus;
  });

  const activeSalaryCount = salaryStructures.filter(record => record.is_active).length;

  const monthlyFixedPayroll = salaryStructures
    .filter(record => record.is_active)
    .reduce((total, record) => {
      let items = record.other_earnings || [];
      let deductions = record.recurring_deductions || [];
      try { if (typeof items === 'string') items = JSON.parse(items); } catch { items = []; }
      try { if (typeof deductions === 'string') deductions = JSON.parse(deductions); } catch { deductions = []; }

      const allowances = (Array.isArray(items) ? items : [])
        .filter(item => (item.type || 'fixed') === 'fixed')
        .reduce((sum, item) => sum + Number(item.amount || 0), 0);

      const fixedDeductions = (Array.isArray(deductions) ? deductions : [])
        .filter(item => (item.type || 'fixed') === 'fixed')
        .reduce((sum, item) => sum + Number(item.amount || 0), 0);

      return total + Number(record.basic_salary || 0) +
        Number(record.hra || 0) + allowances - fixedDeductions;
    }, 0);
  const [salaryFormOpen, setSalaryFormOpen] = useState(false);
  const [editingSalaryId, setEditingSalaryId] = useState(null);
  const [salarySaving, setSalarySaving] = useState(false);

  const [salaryForm, setSalaryForm] = useState({
    employee_id: '',
    basic_salary: '',
    hra: '0',
    currency: 'INR',
    effective_from: '',
    effective_to: '',
    is_active: true,
    other_earnings: [
      { name: 'Dearness Allowance', amount: '0', type: 'fixed' },
      { name: 'Conveyance Allowance', amount: '0', type: 'fixed' },
      { name: 'Medical Allowance', amount: '0', type: 'fixed' },
      { name: 'Special Allowance', amount: '0', type: 'fixed' }
    ],
    recurring_deductions: [
      { name: 'Employee PF', amount: '0', type: 'fixed' },
      { name: 'Professional Tax', amount: '0', type: 'fixed' }
    ]
  });

  const loadPayroll = async () => {
    if (!authToken) return;

    setPayrollLoading(true);
    setPayrollError('');

    try {
      const requests = [];

      if (canView) {
        requests.push(getPayrollRecords(authToken));
      } else {
        requests.push(Promise.resolve({ records: [] }));
      }

      if (canViewOwnPayslips) {
        requests.push(getMyPayslips(authToken));
      } else {
        requests.push(Promise.resolve({ payslips: [] }));
      }

            if (canManage) {
        requests.push(getSalaryStructures(authToken));
      } else {
        requests.push(Promise.resolve({ records: [] }));
      }

      const [payrollResult, payslipResult, salaryResult] = await Promise.all(requests);

      setPayrollRecords(payrollResult.records || []);
      setMyPayslips(payslipResult.payslips || []);
      setSalaryStructures(salaryResult.records || []);
    } catch (error) {
      setPayrollError(error.message || 'Unable to load payroll information.');
    } finally {
      setPayrollLoading(false);
    }
  };

  useEffect(() => {
    loadPayroll();
  }, [authToken, canView, canViewOwnPayslips]);
    const resetPayrollForm = () => {
    setPayrollForm({
      employee_id: '',
      period_start: '',
      period_end: '',
      gross_pay: '',
      days_worked: '',
      bonus: '0',
      deductions: '0',
      bank_account_holder_name: '',
      bank_name: '',
      bank_account_number: '',
      bank_ifsc_code: '',
      bank_branch: '',
      pf_enabled: false,
      pf_amount: '0',
      tax_enabled: false,
      tax_amount: '0',
      single_deduction_enabled: false,
      single_deduction_amount: '0',
      currency: 'INR'
    });
    setEditingPayrollId(null);
    setShowPayrollForm(false);
    setPayrollStructure(null);
    resetIfscLookup('payroll');
  };

  const handlePayrollWorkflowDecision = async (record, decision) => {
    if (!authToken || !record?.payroll_id) return;
    try {
      const res = await fetch(`${API_BASE_URL}/api/payroll/${record.payroll_id}/review`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ decision }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Unable to ${decision} payroll record.`);
      toast(`Payroll record marked ${decision}.`);
      await loadPayroll();
    } catch (error) {
      toast(error.message || 'Unable to update payroll approval.');
    }
  };

  const handlePayrollMarkPaid = async (record) => {
    if (!authToken || !record?.payroll_id) return;
    try {
      const res = await fetch(`${API_BASE_URL}/api/payroll/${record.payroll_id}/payment`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ payment_method: 'bank_transfer' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Unable to mark payroll as paid.');
      toast('Payroll record marked as paid.');
      await loadPayroll();
    } catch (error) {
      toast(error.message || 'Unable to mark payroll as paid.');
    }
  };

  const handlePayrollDelete = async (record) => {
    if (!authToken || !record?.payroll_id) return;
    if (!window.confirm(`Delete payroll record #${record.payroll_id} for ${record.full_name || 'employee'}?`)) {
      return;
    }
    try {
      const res = await fetch(`${API_BASE_URL}/api/payroll/${record.payroll_id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Unable to delete payroll record.');
      toast('Payroll record deleted.');
      await loadPayroll();
    } catch (error) {
      toast(error.message || 'Unable to delete payroll record.');
    }
  };

  const handlePayrollPdfDownload = async (record) => {
    if (!authToken || !record?.payroll_id) return;

    const payrollId = record.payroll_id;
    setDownloadingPayrollPdfId(payrollId);

    try {
      const blob = await downloadPayrollPayslip(authToken, payrollId);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const period = String(record.period_end || '').slice(0, 10);
      link.href = url;
      link.download = payslipDownloadName(record.full_name || record.employee_name, period);
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast('Payroll PDF download started.');
    } catch (error) {
      toast(error.message || 'Unable to download payroll PDF.');
    } finally {
      setDownloadingPayrollPdfId(null);
    }
  };

  const handleOwnPayslipDownload = async (payslip) => {
    const pid = payslip?.payslip_version_id;
    if (!authToken || !pid) return;
    setDownloadingPayslipId(pid);
    try {
      const blob = await downloadPayslip(authToken, pid);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = payslipDownloadName(
        payslip.full_name || authUser?.fullName,
        payslip.period_end
      );
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast('Payslip PDF download started.');
    } catch (error) {
      toast(error.message || 'Unable to download payslip PDF.');
    } finally {
      setDownloadingPayslipId(null);
    }
  };

  // Build a payroll amount summary from the employee's active salary structure.
  const parseStructureItems = (value) => {
    if (typeof value === 'string') {
      try {
        value = JSON.parse(value);
      } catch {
        value = [];
      }
    }
    return Array.isArray(value) ? value : [];
  };

  const buildStructureSummary = (structure) => {
    if (!structure) return null;

    const earnings = parseStructureItems(structure.other_earnings)
      .filter(item => (item.type || 'fixed') === 'fixed')
      .map(item => ({
        name: String(item.name || 'Allowance'),
        amount: Number(item.amount || 0)
      }))
      .filter(item => item.amount > 0);

    const deductions = parseStructureItems(structure.recurring_deductions)
      .filter(item => (item.type || 'fixed') === 'fixed')
      .map(item => ({
        name: String(item.name || 'Deduction'),
        amount: Number(item.amount || 0)
      }))
      .filter(item => item.amount > 0);

    const basic = Number(structure.basic_salary || 0);
    const hra = Number(structure.hra || 0);
    const gross = basic + hra + earnings.reduce((sum, item) => sum + item.amount, 0);
    const deductionTotal = deductions.reduce((sum, item) => sum + item.amount, 0);

    return {
      id: structure.salary_structure_id,
      basic,
      hra,
      earnings,
      deductions,
      gross,
      deductionTotal,
      currency: structure.currency || 'INR',
      effective_from: structure.effective_from,
      effective_to: structure.effective_to
    };
  };

  const findSalaryStructureFor = (employeeId, referenceDate) => {
    if (!employeeId) return null;
    const date = String(referenceDate || '').slice(0, 10);

    const candidates = salaryStructures.filter(structure => {
      if (String(structure.employee_id) !== String(employeeId)) return false;
      if (structure.is_active === false) return false;
      if (!date) return true;

      const from = String(structure.effective_from || '').slice(0, 10);
      const to = String(structure.effective_to || '').slice(0, 10);
      if (from && from > date) return false;
      if (to && to < date) return false;
      return true;
    });

    candidates.sort((a, b) =>
      String(b.effective_from || '').localeCompare(String(a.effective_from || ''))
    );
    return candidates[0] || null;
  };

  // Salary is paid for the days worked in the period, so the structure totals
  // are prorated before they reach the payroll record.
  const payrollPeriodDayCount = (start, end) => {
    if (!start || !end) return 0;
    const startDate = new Date(`${String(start).slice(0, 10)}T00:00:00`);
    const endDate = new Date(`${String(end).slice(0, 10)}T00:00:00`);
    const days = Math.floor((endDate - startDate) / 86400000) + 1;
    return Number.isFinite(days) && days >= 1 ? days : 0;
  };

  const payrollPaidDayCount = (form, periodDays = payrollPeriodDayCount(form.period_start, form.period_end)) => {
    const entered = Number(form.days_worked);
    if (form.days_worked === '' || !Number.isFinite(entered) || entered < 0) return periodDays;
    return periodDays ? Math.min(entered, periodDays) : entered;
  };

  const proratedStructureGross = (summary, form) => {
    if (!summary) return '';
    const periodDays = payrollPeriodDayCount(form.period_start, form.period_end);
    const paidDays = payrollPaidDayCount(form, periodDays);
    const factor = periodDays > 0 ? Math.min(paidDays, periodDays) / periodDays : 1;
    return Math.round(Number(summary.gross || 0) * factor * 100) / 100;
  };

  // Pre-fill bank details from the employee's most recent payroll when creating
  // a new record. Gross pay and deductions come from the salary structure.
  const handlePayrollEmployeeChange = (employeeId) => {
    const summary = !editingPayrollId && employeeId
      ? buildStructureSummary(
          findSalaryStructureFor(employeeId, payrollForm.period_end || payrollForm.period_start)
        )
      : null;

    setPayrollStructure(summary);

    setPayrollForm(old => {
      const next = { ...old, employee_id: employeeId };

      if (!editingPayrollId && employeeId) {
        const employee = employeeRecords.find(
          item => String(item.employee_id) === String(employeeId)
        );

        const previous = payrollRecords
          .filter(record => String(record.employee_id) === String(employeeId))
          .sort((a, b) => String(b.period_end || '').localeCompare(String(a.period_end || '')))[0];

        // Employee bank master wins, then the last payroll snapshot, then the
        // employee name for the account holder.
        const firstFilled = (...values) =>
          values.find(value => value && String(value).trim()) || '';

        next.bank_account_holder_name = firstFilled(
          employee?.bank_account_holder_name,
          previous?.bank_account_holder_name,
          employee?.full_name
        );
        next.bank_name = firstFilled(employee?.bank_name, previous?.bank_name);
        next.bank_account_number = firstFilled(
          employee?.bank_account_number,
          previous?.bank_account_number
        );
        next.bank_ifsc_code = firstFilled(
          employee?.bank_ifsc_code,
          previous?.bank_ifsc_code
        );
        next.bank_branch = firstFilled(
          employee?.bank_branch,
          previous?.bank_branch
        );

        if (summary) {
          next.gross_pay = String(proratedStructureGross(summary, next));
          next.currency = summary.currency;
        } else {
          next.gross_pay = '';
        }
      }

      return next;
    });
  };

  const handlePayrollPeriodChange = (field, value) => {
    const nextStart = field === 'period_start' ? value : payrollForm.period_start;
    const nextEnd = field === 'period_end' ? value : payrollForm.period_end;

    const summary = !editingPayrollId && payrollForm.employee_id
      ? buildStructureSummary(
          findSalaryStructureFor(payrollForm.employee_id, nextEnd || nextStart)
        )
      : null;

    if (!editingPayrollId) setPayrollStructure(summary);

    setPayrollForm(old => {
      const next = { ...old, [field]: value };

      if (nextStart && nextEnd) {
        const days = payrollPeriodDayCount(nextStart, nextEnd);
        if (days) {
          next.days_worked = String(Math.min(days, 31));
        }
      }

      if (!editingPayrollId && payrollForm.employee_id) {
        if (summary) {
          next.gross_pay = String(proratedStructureGross(summary, next));
          next.currency = summary.currency;
        } else {
          next.gross_pay = '';
        }
      }

      return next;
    });
  };

  const handlePayrollDaysChange = (value) => {
    setPayrollForm(old => {
      const next = { ...old, days_worked: value };

      if (!editingPayrollId && payrollStructure) {
        next.gross_pay = String(proratedStructureGross(payrollStructure, next));
      }

      return next;
    });
  };

  const applyStructureToPayroll = () => {
    if (!payrollStructure) return;
    setPayrollForm(old => ({
      ...old,
      gross_pay: String(proratedStructureGross(payrollStructure, old)),
      currency: payrollStructure.currency || old.currency
    }));
  };

  const handlePayrollEdit = (record) => {
    resetIfscLookup('payroll');
    setEditingPayrollId(record.payroll_id);
    setPayrollStructure(null);
    const existingDeductions = Number(record.deductions ?? 0);

    const employeeMaster = employeeRecords.find(
      employee => String(employee.employee_id) === String(record.employee_id)
    );
    const firstFilled = (...values) =>
      values.find(value => value && String(value).trim()) || '';

    setPayrollForm({
      employee_id: String(record.employee_id || ''),
      period_start: String(record.period_start || '').slice(0, 10),
      period_end: String(record.period_end || '').slice(0, 10),
      gross_pay: String(record.gross_pay ?? ''),
      days_worked: record.days_worked === null || record.days_worked === undefined
        ? '' : String(record.days_worked),
      bonus: String(record.bonus ?? 0),
      deductions: String(existingDeductions),
      bank_account_holder_name: firstFilled(record.bank_account_holder_name, employeeMaster?.bank_account_holder_name),
      bank_name: firstFilled(record.bank_name, employeeMaster?.bank_name),
      bank_account_number: firstFilled(record.bank_account_number, employeeMaster?.bank_account_number),
      bank_ifsc_code: firstFilled(record.bank_ifsc_code, employeeMaster?.bank_ifsc_code),
      bank_branch: firstFilled(record.bank_branch, employeeMaster?.bank_branch),
      pf_enabled: false,
      pf_amount: '0',
      tax_enabled: false,
      tax_amount: '0',
      single_deduction_enabled: existingDeductions > 0,
      single_deduction_amount: existingDeductions > 0 ? String(existingDeductions) : '0',
      currency: record.currency || 'INR'
    });
    setShowPayrollForm(true);
  };

  const handlePayrollSave = async (event) => {
    event.preventDefault();

    if (!payrollForm.employee_id || !payrollForm.period_start ||
        !payrollForm.period_end || !payrollForm.gross_pay) {
      toast('Complete all required payroll fields.');
      return;
    }

    if (payrollForm.period_end < payrollForm.period_start) {
      toast('The payroll period end date cannot precede its start date.');
      return;
    }

    const grossPay = Number(payrollForm.gross_pay);
    const bonus = Number(payrollForm.bonus || 0);
    const pfDeduction = payrollForm.pf_enabled ? Number(payrollForm.pf_amount || 0) : 0;
    const taxDeduction = payrollForm.tax_enabled ? Number(payrollForm.tax_amount || 0) : 0;
    const singleDeduction = payrollForm.single_deduction_enabled ? Number(payrollForm.single_deduction_amount || 0) : 0;
    const payPeriodDays = payrollPeriodDayCount(payrollForm.period_start, payrollForm.period_end);
    const payableDays = payrollPaidDayCount(payrollForm, payPeriodDays);
    const prorationFactor = payPeriodDays > 0
      ? Math.min(payableDays, payPeriodDays) / payPeriodDays
      : 1;
    const structureDeduction = Math.round(
      Number(payrollStructure?.deductionTotal || 0) * prorationFactor * 100
    ) / 100;
    const deductions = structureDeduction + pfDeduction + taxDeduction + singleDeduction;

    if (![grossPay, bonus, deductions].every(Number.isFinite) ||
        grossPay < 0 || bonus < 0 || deductions < 0) {
      toast('Enter valid non-negative payroll amounts.');
      return;
    }

    if (deductions > grossPay + bonus) {
      toast('Deductions cannot exceed gross pay plus bonus.');
      return;
    }

    const daysWorked = String(payrollForm.days_worked || '').trim();
    if (daysWorked !== '' && (!Number.isFinite(Number(daysWorked)) ||
        Number(daysWorked) < 0 || Number(daysWorked) > 31)) {
      toast('Days worked must be between 0 and 31.');
      return;
    }

    const bankAccountHolder = String(payrollForm.bank_account_holder_name || '').trim();
    const bankName = String(payrollForm.bank_name || '').trim();
    const bankAccountNumber = String(payrollForm.bank_account_number || '').trim();
    const bankIfscCode = String(payrollForm.bank_ifsc_code || '').trim().toUpperCase();
    const bankBranch = String(payrollForm.bank_branch || '').trim();

    if (!bankAccountHolder || !bankName || !bankAccountNumber || !bankIfscCode) {
      toast('Enter the account holder name, bank name, account number and IFSC code.');
      return;
    }

    if (!/^\d{6,34}$/.test(bankAccountNumber)) {
      toast('Bank account number must contain 6 to 34 digits.');
      return;
    }

    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(bankIfscCode)) {
      toast('Enter a valid IFSC code (for example HDFC0001234).');
      return;
    }

    const payload = {
      employee_id: Number(payrollForm.employee_id),
      period_start: payrollForm.period_start,
      period_end: payrollForm.period_end,
      gross_pay: grossPay,
      days_worked: String(payrollForm.days_worked).trim() === ''
        ? null : Number(payrollForm.days_worked),
      bonus,
      deductions,
      bank_account_holder_name: bankAccountHolder,
      bank_name: bankName,
      bank_account_number: bankAccountNumber,
      bank_ifsc_code: bankIfscCode,
      bank_branch: bankBranch || null,
      currency: payrollForm.currency
    };

    setPayrollSaving(true);

    try {
      if (editingPayrollId) {
        await updatePayrollRecord(authToken, editingPayrollId, payload);
        toast('Payroll record updated successfully.');
      } else {
        await createPayrollRecord(authToken, payload);
        toast('Payroll record created successfully.');
      }

      resetPayrollForm();
      await loadPayroll();
    } catch (error) {
      toast(error.message || 'Unable to save payroll record.');
    } finally {
      setPayrollSaving(false);
    }
  };

  const handlePayrollSubmit = async (record) => {
    if (!window.confirm('Submit this payroll record for approval?')) return;

    try {
      await submitPayrollForApproval(authToken, record.payroll_id);
      toast('Payroll record submitted for approval.');
      await loadPayroll();
    } catch (error) {
      toast(error.message || 'Unable to submit payroll record.');
    }
  };
    const defaultSalaryEarnings = () => [
    { name: 'Dearness Allowance', amount: '0', type: 'fixed' },
    { name: 'Conveyance Allowance', amount: '0', type: 'fixed' },
    { name: 'Medical Allowance', amount: '0', type: 'fixed' },
    { name: 'Special Allowance', amount: '0', type: 'fixed' }
  ];

  const defaultSalaryDeductions = () => [
    { name: 'Employee PF', amount: '0', type: 'fixed' },
    { name: 'Professional Tax', amount: '0', type: 'fixed' }
  ];

  const normalizeSalaryItems = (items, defaults) => {
    let parsed = items;

    if (typeof parsed === 'string') {
      try {
        parsed = JSON.parse(parsed);
      } catch {
        parsed = [];
      }
    }

    if (!Array.isArray(parsed)) return defaults();

    return parsed.map((item) => ({
      name: String(item.name || ''),
      amount: String(item.amount ?? '0'),
      type: item.type === 'variable' ? 'variable' : 'fixed'
    }));
  };

  const resetSalaryForm = () => {
    setSalaryForm({
      employee_id: '',
      basic_salary: '',
      hra: '0',
      currency: 'INR',
      effective_from: '',
      effective_to: '',
      is_active: true,
      other_earnings: defaultSalaryEarnings(),
      recurring_deductions: defaultSalaryDeductions()
    });
    setEditingSalaryId(null);
    setSalaryFormOpen(false);
  };

  const handleSalaryEdit = (record) => {
    setEditingSalaryId(record.salary_structure_id);
    setSalaryForm({
      employee_id: String(record.employee_id || ''),
      basic_salary: String(record.basic_salary ?? ''),
      hra: String(record.hra ?? 0),
      currency: record.currency || 'INR',
      effective_from: String(record.effective_from || '').slice(0, 10),
      effective_to: String(record.effective_to || '').slice(0, 10),
      is_active: record.is_active !== false,
      other_earnings: normalizeSalaryItems(record.other_earnings, defaultSalaryEarnings),
      recurring_deductions: normalizeSalaryItems(record.recurring_deductions, defaultSalaryDeductions)
    });
    setSalaryFormOpen(true);
  };

  const handleSalaryDelete = async (record) => {
    if (!authToken || !record?.salary_structure_id) return;
    if (!window.confirm(`Delete the salary structure for ${record.full_name || 'this employee'}?`)) {
      return;
    }
    try {
      await deleteSalaryStructure(authToken, record.salary_structure_id);
      toast('Salary structure deleted.');
      await loadPayroll();
    } catch (error) {
      toast(error.message || 'Unable to delete salary structure.');
    }
  };

  const handleSalarySave = async (event) => {
    event.preventDefault();

    const basicSalary = Number(salaryForm.basic_salary);
    const hra = Number(salaryForm.hra || 0);

    if (!editingSalaryId && !salaryForm.employee_id) {
      toast('Select an employee.');
      return;
    }

    if (!salaryForm.effective_from ||
        !Number.isFinite(basicSalary) || basicSalary < 0 ||
        !Number.isFinite(hra) || hra < 0) {
      toast('Enter a valid effective date and non-negative salary amounts.');
      return;
    }

    if (salaryForm.effective_to &&
        salaryForm.effective_to < salaryForm.effective_from) {
      toast('The end date cannot precede the effective date.');
      return;
    }

    const validateItems = (items) => {
      if (!Array.isArray(items)) return false;

      return items.every((item) =>
        String(item.name || '').trim().length > 0 &&
        String(item.name).trim().length <= 100 &&
        Number.isFinite(Number(item.amount)) &&
        Number(item.amount) >= 0 &&
        ['fixed', 'variable'].includes(item.type)
      );
    };

    if (!validateItems(salaryForm.other_earnings) ||
        !validateItems(salaryForm.recurring_deductions)) {
      toast('Check all compensation item names and amounts.');
      return;
    }

    const serializeItems = (items) => items.map((item) => ({
      name: String(item.name).trim(),
      amount: Number(item.amount),
      type: item.type
    }));

    const payload = {
      basic_salary: basicSalary,
      hra,
      currency: salaryForm.currency,
      other_earnings: serializeItems(salaryForm.other_earnings),
      recurring_deductions: serializeItems(salaryForm.recurring_deductions)
    };

    if (editingSalaryId) {
      payload.effective_to = salaryForm.effective_to || null;
      payload.is_active = salaryForm.is_active;
    } else {
      payload.employee_id = Number(salaryForm.employee_id);
      payload.effective_from = salaryForm.effective_from;
    }

    setSalarySaving(true);

    try {
      if (editingSalaryId) {
        await updateSalaryStructure(authToken, editingSalaryId, payload);
        toast('Salary structure updated.');
      } else {
        await createSalaryStructure(authToken, payload);
        toast('Salary structure created.');
      }

      resetSalaryForm();
      await loadPayroll();
    } catch (error) {
      toast(error.message || 'Unable to save salary structure.');
    } finally {
      setSalarySaving(false);
    }
  };
  const formatMoney = (amount, currency = 'INR') => {
    const value = Number(amount || 0);

    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      maximumFractionDigits: 2
    }).format(value);
  };

  const formatDate = (value) => {
    if (!value) return '—';

    const raw = String(value);
    if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);

    const date = new Date(raw);
    if (Number.isNaN(date.getTime())) return raw.slice(0, 10);

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const paidRecords = payrollRecords.filter(
    record => record.payment_status === 'paid'
  );

  const pendingRecords = payrollRecords.filter(
    record => ['draft', 'submitted'].includes(record.approval_status)
  );

  const totalPayroll = payrollRecords.reduce(
    (sum, record) => sum + Number(record.net_pay || 0),
    0
  );

  // Values shown in the payroll form follow the days worked in the period.
  const payrollFormPeriodDays = payrollPeriodDayCount(payrollForm.period_start, payrollForm.period_end);
  const payrollFormPaidDays = payrollPaidDayCount(payrollForm, payrollFormPeriodDays);
  const payrollFormProration = payrollFormPeriodDays > 0
    ? Math.min(payrollFormPaidDays, payrollFormPeriodDays) / payrollFormPeriodDays
    : 1;
  const proratedStructureValue = (amount) => formatMoney(
    Math.round(Number(amount || 0) * payrollFormProration * 100) / 100,
    payrollStructure?.currency || payrollForm.currency
  );

  if (!canView && !canViewOwnPayslips) {
    return (
      <>
        <SectionTitle
          title="Payroll & Compensation"
          desc="Payroll access is restricted by your assigned permissions."
        />
        <div className="panel">
          <p>You do not currently have permission to view payroll records or personal payslips.</p>
        </div>
      </>
    );
  }

  return (
    <>
      <SectionTitle
        title="Payroll & Compensation"
        desc="Salary structures, payroll runs and payslips in one workspace."
        action="Refresh"
        onAction={loadPayroll}
      />

      {payrollError && (
        <div className="panel">
          <p className="danger">{payrollError}</p>
        </div>
      )}

      {canView && (
        <>
          <div className="payroll-kpis">
            <KPI
              icon={Users}
              label="Payroll Records"
              value={payrollRecords.length}
              sub="Records returned by the API"
            />
            <KPI
              icon={Wallet}
              label="Total Net Payroll"
              value={formatMoney(totalPayroll)}
              sub="Across returned payroll records"
              color="purple"
            />
            <KPI
              icon={CheckCircle2}
              label="Paid Records"
              value={paidRecords.length}
              sub="Marked as paid"
              color="cyan"
            />
            <KPI
              icon={CircleAlert}
              label="Pending Records"
              value={pendingRecords.length}
              sub="Draft or submitted for review"
              color="pink"
              alert
            />
          </div>

          <section className="panel payroll-panel">
            <header className="payroll-panel-head">
              <div className="payroll-panel-title">
                <span className="payroll-panel-icon blue"><Users size={18} /></span>
                <div>
                  <h3>Payroll Records</h3>
                  <p>Every payroll run with its approval and payment state.</p>
                </div>
              </div>
              <div className="payroll-panel-meta">
                <span className="payroll-pill">
                  {payrollRecords.length} record{payrollRecords.length === 1 ? '' : 's'}
                </span>
                {payrollLoading && <span className="muted small">Loading…</span>}
              </div>
            </header>

            {payrollLoading && payrollRecords.length === 0 ? (
              <div className="payroll-empty">
                <span className="payroll-empty-icon"><Wallet size={22} /></span>
                <b>Loading payroll records…</b>
                <span>Fetching the latest data from the payroll API.</span>
              </div>
            ) : payrollRecords.length === 0 ? (
              <div className="payroll-empty">
                <span className="payroll-empty-icon"><Wallet size={22} /></span>
                <b>No payroll records yet</b>
                <span>Use Payroll Management below to create the first payroll run.</span>
              </div>
            ) : (
              <Table
                headers={[
                  'Employee',
                  'Period',
                  'Days',
                  'Gross Pay',
                  'Bonus',
                  'Deductions',
                  'Net Pay',
                  'Approval',
                  'Payment',
                  'Actions'
                ]}
              >
                {payrollRecords.map(record => (
                  <tr key={record.payroll_id}>
                    <td>
                      <div className="payroll-person">
                        <b>{record.full_name || 'Unknown employee'}</b>
                        <small>{record.employee_code || `EMP-${record.employee_id}`}</small>
                      </div>
                    </td>
                    <td>
                      <div className="payroll-period">
                        <b>{formatDate(record.period_start)}</b>
                        <small>to {formatDate(record.period_end)}</small>
                      </div>
                    </td>
                    <td>
                      {record.days_worked === null || record.days_worked === undefined
                        ? '—'
                        : Number(record.days_worked)}
                    </td>
                    <td>{formatMoney(record.gross_pay, record.currency)}</td>
                    <td>{formatMoney(record.bonus, record.currency)}</td>
                    <td>{formatMoney(record.deductions, record.currency)}</td>
                    <td className="payroll-net">{formatMoney(record.net_pay, record.currency)}</td>
                    <td><Status>{record.approval_status || 'draft'}</Status></td>
                    <td><Status>{record.payment_status || 'unknown'}</Status></td>
                    <td>
                      <div className="payroll-actions">
                        <button
                          className="btn btn-outline btn-sm"
                          type="button"
                          disabled={downloadingPayrollPdfId === record.payroll_id}
                          onClick={() => handlePayrollPdfDownload(record)}
                        >
                          <Download size={13} />{' '}
                          {downloadingPayrollPdfId === record.payroll_id ? 'Downloading...' : 'PDF'}
                        </button>
                        {canManage && (
                          <>
                            {['draft', 'rejected'].includes(record.approval_status) &&
                              record.payment_status !== 'paid' && (
                                <>
                                  <button
                                    className="btn btn-outline btn-sm"
                                    type="button"
                                    onClick={() => handlePayrollEdit(record)}
                                  >
                                    Edit
                                  </button>
                                  <button
                                    className="btn btn-primary btn-sm"
                                    type="button"
                                    onClick={() => handlePayrollSubmit(record)}
                                  >
                                    Submit
                                  </button>
                                </>
                              )}
                            {isPrimaryOwner && record.approval_status !== 'approved' && (
                              <button
                                className="btn btn-outline btn-sm"
                                type="button"
                                onClick={() => handlePayrollWorkflowDecision(record, 'approved')}
                              >
                                Approve
                              </button>
                            )}
                            {isPrimaryOwner &&
                              record.approval_status !== 'rejected' &&
                              record.payment_status !== 'paid' && (
                                <button
                                  className="btn btn-outline btn-sm"
                                  type="button"
                                  onClick={() => handlePayrollWorkflowDecision(record, 'rejected')}
                                >
                                  Reject
                                </button>
                              )}
                            {record.approval_status === 'approved' &&
                              record.payment_status !== 'paid' && (
                                <button
                                  className="btn btn-outline btn-sm"
                                  type="button"
                                  onClick={() => handlePayrollMarkPaid(record)}
                                >
                                  Mark Paid
                                </button>
                              )}
                            <button
                              className="btn btn-outline btn-sm btn-danger-outline"
                              type="button"
                              onClick={() => handlePayrollDelete(record)}
                            >
                              Delete
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </Table>
            )}
          </section>
        </>
      )}

      {canViewOwnPayslips && (
        <section className="panel payroll-panel">
          <header className="payroll-panel-head">
            <div className="payroll-panel-title">
              <span className="payroll-panel-icon purple"><FileText size={18} /></span>
              <div>
                <h3>My Payslips</h3>
                <p>Payslips released to your account.</p>
              </div>
            </div>
            <span className="payroll-pill">
              {myPayslips.length} payslip{myPayslips.length === 1 ? '' : 's'}
            </span>
          </header>

          {myPayslips.length === 0 ? (
            <div className="payroll-empty">
              <span className="payroll-empty-icon"><FileText size={22} /></span>
              <b>No payslips available yet</b>
              <span>Payslips appear here once a payroll run is marked as paid.</span>
            </div>
          ) : (
            <Table headers={['Payslip', 'Period', 'Net Pay', 'Status', 'Actions']}>
              {myPayslips.map((payslip, index) => {
                const pid = payslip.payslip_version_id;
                return (
                  <tr key={pid || index}>
                    <td>
                      <div className="payroll-person">
                        <b>{payslip.payslip_number || `Payslip ${index + 1}`}</b>
                        <small>{formatDate(payslip.period_end)}</small>
                      </div>
                    </td>
                    <td>
                      <div className="payroll-period">
                        <b>{formatDate(payslip.period_start)}</b>
                        <small>to {formatDate(payslip.period_end)}</small>
                      </div>
                    </td>
                    <td className="payroll-net">{formatMoney(payslip.net_pay, payslip.currency)}</td>
                    <td><Status>{payslip.payment_status || 'paid'}</Status></td>
                    <td>
                      <div className="payroll-actions">
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          disabled={!pid || downloadingPayslipId === pid}
                          onClick={() => handleOwnPayslipDownload(payslip)}
                        >
                          <Download size={13} />{' '}
                          {downloadingPayslipId === pid ? 'Downloading...' : 'Download'}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </Table>
          )}
        </section>
      )}

      {canManage && (
  <section className="panel payroll-panel">
    <header className="payroll-panel-head">
      <div className="payroll-panel-title">
        <span className="payroll-panel-icon green"><Wallet size={18} /></span>
        <div>
          <h3>Payroll Management</h3>
          <p>Create, review and release payroll runs.</p>
        </div>
      </div>
      <button
        className="btn btn-primary btn-sm"
        type="button"
        onClick={() => {
          resetPayrollForm();
          setShowPayrollForm(true);
        }}
      >
        <Plus size={14} /> Create Payroll
      </button>
    </header>

    {showPayrollForm && (
      <form onSubmit={handlePayrollSave} className="payroll-editor">
        <div className="payroll-editor-title">
          <h4>{editingPayrollId ? 'Edit Payroll Record' : 'New Payroll Record'}</h4>
          <span className="payroll-pill">{editingPayrollId ? 'Editing' : 'Draft'}</span>
        </div>

        <div className="payroll-form-section">
          <div className="payroll-form-section-head">
            <h4>Bank Account Details</h4>
            <p>Auto-filled from the employee profile. Saved with this payroll run and printed on the payslip for payroll managers.</p>
          </div>

          <div className="form-grid">
            <label>
              Account Holder Name
              <input
                type="text"
                maxLength="150"
                value={payrollForm.bank_account_holder_name}
                onChange={e => setPayrollForm(old => ({
                  ...old,
                  bank_account_holder_name: e.target.value
                }))}
                placeholder="Name as printed on the bank account"
                required
              />
            </label>

            <label>
              Bank Name
              <input
                type="text"
                maxLength="150"
                value={payrollForm.bank_name}
                onChange={e => setPayrollForm(old => ({
                  ...old,
                  bank_name: e.target.value
                }))}
                placeholder="e.g. HDFC Bank"
                required
              />
            </label>

            <label>
              Account Number
              <input
                type="text"
                inputMode="numeric"
                maxLength="34"
                pattern="[0-9]{6,34}"
                value={payrollForm.bank_account_number}
                onChange={e => setPayrollForm(old => ({
                  ...old,
                  bank_account_number: e.target.value.replace(/[^0-9]/g, '').slice(0, 34)
                }))}
                placeholder="6 to 34 digits"
                required
              />
            </label>

            <label>
              IFSC Code
              <input
                type="text"
                maxLength="11"
                pattern="[A-Za-z]{4}0[A-Za-z0-9]{6}"
                value={payrollForm.bank_ifsc_code}
                onKeyDown={e => {
                  // Enter in the IFSC field should never submit/save the payroll form.
                  if (e.key === 'Enter') e.preventDefault();
                }}
                onChange={e => {
                  const value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 11);
                  setPayrollForm(old => ({ ...old, bank_ifsc_code: value }));
                  runIfscLookup('payroll', value, (bankName, branchName) => {
                    setPayrollForm(old => ({
                      ...old,
                      bank_name: bankName || old.bank_name,
                      bank_branch: branchName || old.bank_branch
                    }));
                  });
                }}
                placeholder="e.g. HDFC0001234"
                required
              />
              {ifscStatus.payroll.message && (
                <small className="field-hint">{ifscStatus.payroll.message}</small>
              )}
            </label>

            <label>
              Branch Name (optional)
              <input
                type="text"
                maxLength="150"
                value={payrollForm.bank_branch}
                onChange={e => setPayrollForm(old => ({
                  ...old,
                  bank_branch: e.target.value
                }))}
                placeholder="e.g. Andheri West"
              />
            </label>
          </div>
        </div>

        <div className="payroll-form-section">
          <div className="payroll-form-section-head">
            <h4>Payroll Details</h4>
            <p>Employee, pay period and gross amounts for this run.</p>
          </div>

          {!editingPayrollId && payrollForm.employee_id && (
            payrollStructure ? (
              <div className="payroll-structure-box">
                <div className="payroll-structure-head">
                  <span className="payroll-panel-icon blue"><Wallet size={15} /></span>
                  <div>
                    <b>Salary structure applied</b>
                    <small>
                      Effective from {formatDate(payrollStructure.effective_from)}
                      {payrollStructure.effective_to
                        ? ` to ${formatDate(payrollStructure.effective_to)}`
                        : ''} · {formatMoney(
                          payrollFormPeriodDays
                            ? Math.round((payrollStructure.gross / payrollFormPeriodDays) * 100) / 100
                            : payrollStructure.gross,
                          payrollStructure.currency
                        )} per day · paying {payrollFormPaidDays || payrollFormPeriodDays} of {payrollFormPeriodDays || '—'} days
                    </small>
                  </div>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={applyStructureToPayroll}
                  >
                    Re-apply
                  </button>
                </div>
                <div className="payroll-structure-grid">
                  <span>Basic Salary<b>{proratedStructureValue(payrollStructure.basic)}</b></span>
                  <span>HRA<b>{proratedStructureValue(payrollStructure.hra)}</b></span>
                  {payrollStructure.earnings.map((item, index) => (
                    <span key={`${item.name}-${index}`}>
                      {item.name}
                      <b>{proratedStructureValue(item.amount)}</b>
                    </span>
                  ))}
                  <span>Recurring deductions<b>{proratedStructureValue(payrollStructure.deductionTotal)}</b></span>
                  <span className="total">Gross pay<b>{proratedStructureValue(payrollStructure.gross)}</b></span>
                </div>
              </div>
            ) : (
              <div className="payroll-structure-note">
                <CircleAlert size={14} />
                <span>
                  No active salary structure for this employee for the selected period.
                  Add a structure to auto-fill gross pay, or enter the amount manually.
                </span>
              </div>
            )
          )}

          <div className="form-grid">
          <label>
            Employee
            <select
              value={payrollForm.employee_id}
              onChange={e => handlePayrollEmployeeChange(e.target.value)}
              required
            >
              <option value="">Select active employee</option>
              {employeeRecords
                .filter(employee => employee.employment_status === 'active')
                .map(employee => (
                  <option
                    key={employee.employee_id}
                    value={employee.employee_id}
                  >
                    {employee.full_name} ({employee.employee_code})
                  </option>
                ))}
            </select>
          </label>

          <label>
            Currency
            <select
              value={payrollForm.currency}
              onChange={e => setPayrollForm(old => ({
                ...old,
                currency: e.target.value
              }))}
            >
              <option value="INR">INR</option>
              <option value="USD">USD</option>
            </select>
          </label>

          <label>
            Period Start
            <input
              type="date"
              value={payrollForm.period_start}
              onChange={e => handlePayrollPeriodChange('period_start', e.target.value)}
              required
            />
          </label>

          <label>
            Period End
            <input
              type="date"
              value={payrollForm.period_end}
              onChange={e => handlePayrollPeriodChange('period_end', e.target.value)}
              min={payrollForm.period_start || undefined}
              required
            />
          </label>

          <label>
            Gross Pay
            <input
              type="number"
              min="0"
              step="0.01"
              value={payrollForm.gross_pay}
              onChange={e => setPayrollForm(old => ({
                ...old,
                gross_pay: e.target.value
              }))}
              required
            />
            {payrollStructure && (
              <small className="field-hint">
                Filled from the salary structure and prorated for days worked. Adjust only for exceptions.
              </small>
            )}
          </label>

          <label>
            Days Worked
            <input
              type="number"
              min="0"
              max="31"
              step="0.5"
              value={payrollForm.days_worked}
              onChange={e => handlePayrollDaysChange(e.target.value)}
              placeholder="e.g. 30"
            />
            {payrollStructure && payrollFormPeriodDays > 0 && (
              <small className="field-hint">
                Pay period has {payrollFormPeriodDays} days. Pay is calculated for the days entered.
              </small>
            )}
          </label>

          <label>
            Bonus
            <input
              type="number"
              min="0"
              step="0.01"
              value={payrollForm.bonus}
              onChange={e => setPayrollForm(old => ({
                ...old,
                bonus: e.target.value
              }))}
            />
          </label>

          <div className="payroll-deductions" style={{ gridColumn: '1 / -1' }}>
            <small className="muted">
              Optional Owner Deductions (unticked / 0 by default; no automatic tax or statutory deductions):
            </small>

            {payrollStructure?.deductionTotal > 0 && (
              <div className="payroll-structure-deduction">
                <span>Salary structure deductions (prorated)</span>
                <b>{proratedStructureValue(payrollStructure.deductionTotal)}</b>
              </div>
            )}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', marginTop: '8px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <input
                  type="checkbox"
                  checked={Boolean(payrollForm.pf_enabled)}
                  onChange={e => setPayrollForm(old => ({
                    ...old,
                    pf_enabled: e.target.checked,
                    pf_amount: e.target.checked ? old.pf_amount : '0'
                  }))}
                />
                <span>PF Deduction</span>
                {payrollForm.pf_enabled && (
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={payrollForm.pf_amount}
                    onChange={e => setPayrollForm(old => ({ ...old, pf_amount: e.target.value }))}
                    style={{ width: '110px' }}
                  />
                )}
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <input
                  type="checkbox"
                  checked={Boolean(payrollForm.tax_enabled)}
                  onChange={e => setPayrollForm(old => ({
                    ...old,
                    tax_enabled: e.target.checked,
                    tax_amount: e.target.checked ? old.tax_amount : '0'
                  }))}
                />
                <span>Tax Deduction</span>
                {payrollForm.tax_enabled && (
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={payrollForm.tax_amount}
                    onChange={e => setPayrollForm(old => ({ ...old, tax_amount: e.target.value }))}
                    style={{ width: '110px' }}
                  />
                )}
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <input
                  type="checkbox"
                  checked={Boolean(payrollForm.single_deduction_enabled)}
                  onChange={e => setPayrollForm(old => ({
                    ...old,
                    single_deduction_enabled: e.target.checked,
                    single_deduction_amount: e.target.checked ? old.single_deduction_amount : '0'
                  }))}
                />
                <span>Single Manual Deduction</span>
                {payrollForm.single_deduction_enabled && (
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={payrollForm.single_deduction_amount}
                    onChange={e => setPayrollForm(old => ({ ...old, single_deduction_amount: e.target.value }))}
                    style={{ width: '110px' }}
                  />
                )}
              </label>
            </div>
          </div>
        </div>
      </div>

        <div className="modal-actions">
          <button
            className="btn btn-outline"
            type="button"
            onClick={resetPayrollForm}
            disabled={payrollSaving}
          >
            Cancel
          </button>
          <button
            className="btn btn-primary"
            type="submit"
            disabled={payrollSaving}
          >
            {payrollSaving ? 'Saving...' : 'Save Payroll'}
          </button>
        </div>
      </form>
    )}
  </section>
)}
      {canManage && (
        <section className="panel payroll-panel">
          <header className="payroll-panel-head">
            <div className="payroll-panel-title">
              <span className="payroll-panel-icon amber"><CircleAlert size={18} /></span>
              <div>
                <h3>Salary Structures</h3>
                <p>Fixed pay, allowances and recurring deductions per employee.</p>
              </div>
            </div>
            <button
              className="btn btn-primary btn-sm"
              type="button"
              onClick={() => {
                resetSalaryForm();
                setSalaryFormOpen(true);
              }}
            >
              <Plus size={14} /> Add Salary Structure
            </button>
          </header>

          <div className="payroll-stats">
            <div className="payroll-stat">
              <span>Active structures</span>
              <b>{activeSalaryCount}</b>
            </div>
            <div className="payroll-stat">
              <span>Total structures</span>
              <b>{salaryStructures.length}</b>
            </div>
            <div className="payroll-stat">
              <span>Estimated monthly fixed net</span>
              <b>{formatMoney(monthlyFixedPayroll, 'INR')}</b>
            </div>
          </div>
          {salaryFormOpen && (
            <form onSubmit={handleSalarySave} className="salary-editor payroll-editor">
              <div className="panel-head">
                <div>
                  <h3>{editingSalaryId ? 'Edit Compensation Structure' : 'Create Compensation Structure'}</h3>
                  <p>Configure fixed pay, variable earnings and recurring deductions.</p>
                </div>
                <Status>{editingSalaryId ? 'Editing' : 'New structure'}</Status>
              </div>

              <div className="form-grid">
                <label>
                  Employee
                  <select
                    value={salaryForm.employee_id}
                    onChange={e => setSalaryForm(old => ({
                      ...old, employee_id: e.target.value
                    }))}
                    disabled={Boolean(editingSalaryId)}
                    required
                  >
                    <option value="">Select active employee</option>
                    {employeeRecords
                      .filter(employee => employee.employment_status === 'active')
                      .map(employee => (
                        <option key={employee.employee_id} value={employee.employee_id}>
                          {employee.full_name} ({employee.employee_code})
                        </option>
                      ))}
                  </select>
                </label>

                <label>
                  Currency
                  <select
                    value={salaryForm.currency}
                    onChange={e => setSalaryForm(old => ({
                      ...old, currency: e.target.value
                    }))}
                  >
                    <option value="INR">INR - Indian Rupee</option>
                    <option value="USD">USD - US Dollar</option>
                  </select>
                </label>

                <label>
                  Basic Salary (monthly)
                  <input
                    type="number" min="0" step="0.01"
                    value={salaryForm.basic_salary}
                    onChange={e => setSalaryForm(old => ({
                      ...old, basic_salary: e.target.value
                    }))}
                    required
                  />
                </label>

                <label>
                  House Rent Allowance (monthly)
                  <input
                    type="number" min="0" step="0.01"
                    value={salaryForm.hra}
                    onChange={e => setSalaryForm(old => ({
                      ...old, hra: e.target.value
                    }))}
                  />
                </label>

                <label>
                  Effective From
                  <input
                    type="date"
                    value={salaryForm.effective_from}
                    onChange={e => setSalaryForm(old => ({
                      ...old, effective_from: e.target.value
                    }))}
                    required
                  />
                </label>

                {editingSalaryId && (
                  <>
                    <label>
                      Effective To
                      <input
                        type="date"
                        value={salaryForm.effective_to}
                        onChange={e => setSalaryForm(old => ({
                          ...old, effective_to: e.target.value
                        }))}
                      />
                    </label>
                    <label>
                      Structure Status
                      <select
                        value={salaryForm.is_active ? 'true' : 'false'}
                        onChange={e => setSalaryForm(old => ({
                          ...old, is_active: e.target.value === 'true'
                        }))}
                      >
                        <option value="true">Active</option>
                        <option value="false">Inactive</option>
                      </select>
                    </label>
                  </>
                )}
              </div>

              <div className="salary-section" style={{ marginTop: 24 }}>
                <div className="panel-head">
                  <div>
                    <h4>Additional Earnings</h4>
                    <p>Allowances, incentives, bonuses and other compensation.</p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => setSalaryForm(old => ({
                      ...old,
                      other_earnings: [
                        ...old.other_earnings,
                        { name: '', amount: '0', type: 'fixed' }
                      ]
                    }))}
                  >
                    + Add earning
                  </button>
                </div>

                {salaryForm.other_earnings.map((item, index) => (
                  <div
                    key={`earning-${index}`}
                    className="form-grid"
                    style={{ alignItems: 'end', marginBottom: 12 }}
                  >
                    <label>
                      Earning name
                      <input
                        value={item.name}
                        placeholder="e.g. Transport allowance"
                        onChange={e => setSalaryForm(old => ({
                          ...old,
                          other_earnings: old.other_earnings.map((row, i) =>
                            i === index ? { ...row, name: e.target.value } : row
                          )
                        }))}
                        required
                      />
                    </label>
                    <label>
                      Monthly amount
                      <input
                        type="number" min="0" step="0.01"
                        value={item.amount}
                        onChange={e => setSalaryForm(old => ({
                          ...old,
                          other_earnings: old.other_earnings.map((row, i) =>
                            i === index ? { ...row, amount: e.target.value } : row
                          )
                        }))}
                        required
                      />
                    </label>
                    <label>
                      Earning type
                      <select
                        value={item.type}
                        onChange={e => setSalaryForm(old => ({
                          ...old,
                          other_earnings: old.other_earnings.map((row, i) =>
                            i === index ? { ...row, type: e.target.value } : row
                          )
                        }))}
                      >
                        <option value="fixed">Fixed</option>
                        <option value="variable">Variable</option>
                      </select>
                    </label>
                    <button
                      type="button"
                      className="btn btn-outline"
                      aria-label={`Remove earning ${index + 1}`}
                      onClick={() => setSalaryForm(old => ({
                        ...old,
                        other_earnings: old.other_earnings.filter((_, i) => i !== index)
                      }))}
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>

              <div className="salary-section" style={{ marginTop: 24 }}>
                <div className="panel-head">
                  <div>
                    <h4>Recurring Deductions</h4>
                    <p>Configure recurring employee deductions. Statutory calculations will be handled separately.</p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => setSalaryForm(old => ({
                      ...old,
                      recurring_deductions: [
                        ...old.recurring_deductions,
                        { name: '', amount: '0', type: 'fixed' }
                      ]
                    }))}
                  >
                    + Add deduction
                  </button>
                </div>

                {salaryForm.recurring_deductions.map((item, index) => (
                  <div
                    key={`deduction-${index}`}
                    className="form-grid"
                    style={{ alignItems: 'end', marginBottom: 12 }}
                  >
                    <label>
                      Deduction name
                      <input
                        value={item.name}
                        placeholder="e.g. Employee contribution"
                        onChange={e => setSalaryForm(old => ({
                          ...old,
                          recurring_deductions: old.recurring_deductions.map((row, i) =>
                            i === index ? { ...row, name: e.target.value } : row
                          )
                        }))}
                        required
                      />
                    </label>
                    <label>
                      Monthly amount
                      <input
                        type="number" min="0" step="0.01"
                        value={item.amount}
                        onChange={e => setSalaryForm(old => ({
                          ...old,
                          recurring_deductions: old.recurring_deductions.map((row, i) =>
                            i === index ? { ...row, amount: e.target.value } : row
                          )
                        }))}
                        required
                      />
                    </label>
                    <label>
                      Deduction type
                      <select
                        value={item.type}
                        onChange={e => setSalaryForm(old => ({
                          ...old,
                          recurring_deductions: old.recurring_deductions.map((row, i) =>
                            i === index ? { ...row, type: e.target.value } : row
                          )
                        }))}
                      >
                        <option value="fixed">Fixed</option>
                        <option value="variable">Variable</option>
                      </select>
                    </label>
                    <button
                      type="button"
                      className="btn btn-outline"
                      aria-label={`Remove deduction ${index + 1}`}
                      onClick={() => setSalaryForm(old => ({
                        ...old,
                        recurring_deductions: old.recurring_deductions.filter((_, i) => i !== index)
                      }))}
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>

              <div
                className="salary-summary-grid"
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
                  gap: 12,
                  marginTop: 24
                }}
              >
                <div className="stat-card">
                  <span>Fixed monthly earnings</span>
                  <h3>
                    {formatMoney(
                      Number(salaryForm.basic_salary || 0) +
                      Number(salaryForm.hra || 0) +
                      salaryForm.other_earnings
                        .filter(item => item.type === 'fixed')
                        .reduce((sum, item) => sum + Number(item.amount || 0), 0),
                      salaryForm.currency
                    )}
                  </h3>
                </div>
                <div className="stat-card">
                  <span>Variable earnings</span>
                  <h3>
                    {formatMoney(
                      salaryForm.other_earnings
                        .filter(item => item.type === 'variable')
                        .reduce((sum, item) => sum + Number(item.amount || 0), 0),
                      salaryForm.currency
                    )}
                  </h3>
                </div>
                <div className="stat-card">
                  <span>Recurring deductions</span>
                  <h3>
                    {formatMoney(
                      salaryForm.recurring_deductions
                        .filter(item => item.type === 'fixed')
                        .reduce((sum, item) => sum + Number(item.amount || 0), 0),
                      salaryForm.currency
                    )}
                  </h3>
                </div>
                <div className="stat-card">
                  <span>Estimated fixed net / month</span>
                  <h3>
                    {formatMoney(
                      Number(salaryForm.basic_salary || 0) +
                      Number(salaryForm.hra || 0) +
                      salaryForm.other_earnings
                        .filter(item => item.type === 'fixed')
                        .reduce((sum, item) => sum + Number(item.amount || 0), 0) -
                      salaryForm.recurring_deductions
                        .filter(item => item.type === 'fixed')
                        .reduce((sum, item) => sum + Number(item.amount || 0), 0),
                      salaryForm.currency
                    )}
                  </h3>
                </div>
                <div className="stat-card">
                  <span>Annual fixed earnings estimate</span>
                  <h3>
                    {formatMoney(
                      (Number(salaryForm.basic_salary || 0) +
                      Number(salaryForm.hra || 0) +
                      salaryForm.other_earnings
                        .filter(item => item.type === 'fixed')
                        .reduce((sum, item) => sum + Number(item.amount || 0), 0)) * 12,
                      salaryForm.currency
                    )}
                  </h3>
                </div>
              </div>

              <p className="muted" style={{ marginTop: 12 }}>
                Estimates exclude variable earnings, employer contributions, attendance adjustments and statutory tax calculations. Annual fixed earnings are not a complete CTC calculation.
              </p>

              <div className="modal-actions">
                <button
                  className="btn btn-outline"
                  type="button"
                  onClick={resetSalaryForm}
                  disabled={salarySaving}
                >
                  Cancel
                </button>
                <button
                  className="btn btn-primary"
                  type="submit"
                  disabled={salarySaving}
                >
                  {salarySaving ? 'Saving...' : 'Save Compensation Structure'}
                </button>
              </div>
            </form>
          )}
          <div className="payroll-filters">
            <div className="payroll-search">
              <Search size={15} />
              <input
                type="search"
                placeholder="Search employee name or code..."
                value={salarySearch}
                onChange={e => setSalarySearch(e.target.value)}
                aria-label="Search salary structures"
              />
            </div>
            <select value={salaryStatusFilter} onChange={e => setSalaryStatusFilter(e.target.value)} aria-label="Filter salary structure status">
              <option value="all">All structures</option>
              <option value="active">Active only</option>
              <option value="inactive">Inactive only</option>
            </select>
          </div>

          {filteredSalaryStructures.length === 0 ? (
            <div className="payroll-empty">
              <span className="payroll-empty-icon"><CircleAlert size={22} /></span>
              <b>No salary structures found</b>
              <span>
                {salaryStructures.length === 0
                  ? 'Add a salary structure to start building the payroll run.'
                  : 'No structures match the current search and status filter.'}
              </span>
            </div>
          ) : (
            <Table headers={[
              'Employee', 'Basic Salary', 'HRA', 'Fixed Allowances',
              'Variable Earnings', 'Recurring Deductions',
              'Estimated Fixed Net', 'Effective From', 'Effective To',
              'Status', 'Actions'
            ]}>
              {filteredSalaryStructures.map(record => {
                const parseItems = value => {
                  if (typeof value === 'string') {
                    try { value = JSON.parse(value); } catch { value = []; }
                  }
                  return Array.isArray(value) ? value : [];
                };

                const earnings = parseItems(record.other_earnings);
                const deductions = parseItems(record.recurring_deductions);

                const fixedAllowances = earnings
                  .filter(item => (item.type || 'fixed') === 'fixed')
                  .reduce((sum, item) => sum + Number(item.amount || 0), 0);

                const variableEarnings = earnings
                  .filter(item => item.type === 'variable')
                  .reduce((sum, item) => sum + Number(item.amount || 0), 0);

                const fixedDeductions = deductions
                  .filter(item => (item.type || 'fixed') === 'fixed')
                  .reduce((sum, item) => sum + Number(item.amount || 0), 0);

                const fixedNet = Number(record.basic_salary || 0) +
                  Number(record.hra || 0) + fixedAllowances - fixedDeductions;

                return (
                  <tr key={record.salary_structure_id}>
                    <td>
                      <div className="payroll-person">
                        <b>{record.full_name || 'Employee'}</b>
                        <small>{record.employee_code || `EMP-${record.employee_id}`}</small>
                      </div>
                    </td>
                    <td>{formatMoney(record.basic_salary, record.currency)}</td>
                    <td>{formatMoney(record.hra, record.currency)}</td>
                    <td>{formatMoney(fixedAllowances, record.currency)}</td>
                    <td>{formatMoney(variableEarnings, record.currency)}</td>
                    <td>{formatMoney(fixedDeductions, record.currency)}</td>
                    <td className="payroll-net">{formatMoney(fixedNet, record.currency)}</td>
                    <td>{formatDate(record.effective_from)}</td>
                    <td>{record.effective_to ? formatDate(record.effective_to) : 'Open-ended'}</td>
                    <td><Status>{record.is_active ? 'Active' : 'Inactive'}</Status></td>
                    <td>
                      <div className="payroll-actions">
                        <button className="btn btn-outline btn-sm" type="button" onClick={() => handleSalaryEdit(record)}>
                          Edit
                        </button>
                        <button
                          className="btn btn-outline btn-sm btn-danger-outline"
                          type="button"
                          onClick={() => handleSalaryDelete(record)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </Table>
          )}
        </section>
      )}

    </>
  );
};
const refreshAttendance = async () => {
   if (!authToken) return;
   setAttendanceLoading(true);
   setAttendanceError('');
   try {
     const result = await getAttendanceRecords(authToken, {
       from: attendanceFrom,
       to: attendanceTo,
     });
     setAttendanceRecords(result.attendance || []);
   } catch (error) {
     setAttendanceError(error.message || 'Unable to load attendance.');
   } finally {
     setAttendanceLoading(false);
   }
 };

 const refreshLeaveRequests = async () => {
   if (!authToken) return;
   setLeaveLoading(true);
   setLeaveError('');
   try {
     const result = await getLeaveRequests(authToken);
     setLeaveRequests(result.leave_requests || []);
   } catch (error) {
     setLeaveError(error.message || 'Unable to load leave requests.');
   } finally {
     setLeaveLoading(false);
   }
 };

 useEffect(() => {
   refreshAttendance();
 }, [authToken, attendanceFrom, attendanceTo]);

 useEffect(() => {
   refreshLeaveRequests();
 }, [authToken]);
const runAttendanceAction = async (action) => {
  if (!authToken || attendanceActionLoading) return;

  setAttendanceActionLoading(action);

  try {
    if (action === 'check-in') {
      await checkInAttendance(authToken);
      toast('Check-in recorded successfully.');
    } else {
      await checkOutAttendance(authToken);
      toast('Check-out recorded successfully.');
    }

    await refreshAttendance();
  } catch (error) {
    toast(error.message || 'Attendance action failed.');
  } finally {
    setAttendanceActionLoading('');
  }
};

const submitLeaveRequest = async () => {
  if (!authToken) return;

  if (
    !leaveForm.leave_type ||
    !leaveForm.start_date ||
    !leaveForm.end_date ||
    !leaveForm.reason.trim()
  ) {
    toast('Complete all leave request fields.');
    return;
  }

  if (leaveForm.end_date < leaveForm.start_date) {
    toast('End date cannot be before start date.');
    return;
  }

  setLeaveSaving(true);

  try {
    await createLeaveRequest(authToken, {
      ...leaveForm,
      reason: leaveForm.reason.trim(),
    });

    setLeaveForm({
      leave_type: 'Casual Leave',
      start_date: '',
      end_date: '',
      reason: '',
    });

    setLeaveFormOpen(false);
    toast('Leave request submitted.');
    await refreshLeaveRequests();
  } catch (error) {
    toast(error.message || 'Unable to submit leave request.');
  } finally {
    setLeaveSaving(false);
  }
};

const decideLeaveRequest = async (id, decision) => {
  if (!authToken) return;

  try {
    await reviewLeaveRequest(authToken, id, decision);
    toast(`Leave request ${decision === 'approve' ? 'approved' : 'rejected'}.`);
    await refreshLeaveRequests();
  } catch (error) {
    toast(error.message || 'Unable to review leave request.');
  }
};

const withdrawLeaveRequest = async (id) => {
  if (!authToken) return;

  try {
    await cancelLeaveRequest(authToken, id);
    toast('Leave request cancelled.');
    await refreshLeaveRequests();
  } catch (error) {
    toast(error.message || 'Unable to cancel leave request.');
  }
};

 const Attendance = () => {
   const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
   const presentCount = attendanceRecords.filter(r =>
     String(r.attendance_status || '').toLowerCase() === 'present'
   ).length;
   const pendingCount = leaveRequests.filter(r =>
     String(r.request_status || '').toLowerCase() === 'pending'
   ).length;

    const attendanceSearch = query.trim().toLowerCase();
    const filteredAttendanceRecords = attendanceRecords.filter(record =>
      `${record.full_name || ''} ${record.employee_code || ''} ${record.employee_id || ''} ${record.attendance_date || ''} ${record.attendance_status || ''} ${record.check_in || ''} ${record.check_out || ''}`
        .toLowerCase().includes(attendanceSearch)
    );
    const filteredLeaveRequests = leaveRequests.filter(request =>
      `${request.leave_request_id || ''} ${request.employee_name || ''} ${request.employee_id || ''} ${request.leave_type || ''} ${request.start_date || ''} ${request.end_date || ''} ${request.reason || 'No reason provided'} ${request.request_status || ''}`
        .toLowerCase().includes(attendanceSearch)
    );

   return <>
     <SectionTitle
       title="Attendance & Leave"
       desc="Live attendance records, employee check-in/out and leave management."
       action="Request leave"
       onAction={() => setLeaveFormOpen(true)}
     />

     <div className="kpi-grid three">
       <KPI icon={CheckCircle2} label="Present" value={String(presentCount)}
         sub="In selected date range" color="cyan"/>
       <KPI icon={Clock3} label="Attendance records" value={String(attendanceRecords.length)}
         sub="Records returned by server" color="orange"/>
       <KPI icon={CircleAlert} label="Pending leave" value={String(pendingCount)}
         sub="Awaiting review" color="pink" alert={pendingCount > 0}/>
     </div>

      <div className="toolbar inner-toolbar">
        <div className="search-field">
          <Search size={15}/>
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search attendance and leave records..."
          />
        </div>
      </div>

     <div className="panel">
       <div className="panel-head">
         <div>
           <h3>My attendance and daily records</h3>
           <p>Attendance data is loaded from the server.</p>
         </div>
         <div className="modal-actions">
           <button className="btn btn-outline"
             disabled={!!attendanceActionLoading}
             onClick={() => runAttendanceAction('check-in')}>
             {attendanceActionLoading === 'check-in' ? 'Checking in...' : 'Check in'}
           </button>
           <button className="btn btn-primary"
             disabled={!!attendanceActionLoading}
             onClick={() => runAttendanceAction('check-out')}>
             {attendanceActionLoading === 'check-out' ? 'Checking out...' : 'Check out'}
           </button>
         </div>
       </div>

       <div className="form-grid">
         <label>From date
           <input type="date" value={attendanceFrom}
             onChange={e => setAttendanceFrom(e.target.value)}/>
         </label>
         <label>To date
           <input type="date" value={attendanceTo}
             onChange={e => setAttendanceTo(e.target.value)}/>
         </label>
       </div>

       {attendanceLoading && <p className="helper-note">Loading attendance...</p>}
       {attendanceError && <p className="helper-note">{attendanceError}</p>}

       {!attendanceLoading && !attendanceError && (
         <Table headers={['Employee','Date','Check in','Check out','Status']}>
           {filteredAttendanceRecords.map(record => (
             <tr key={record.attendance_id}>
               <td>
                 <b>{record.full_name || record.employee_code ||
                   `Employee #${record.employee_id}`}</b>
               </td>
               <td>{String(record.attendance_date || '').slice(0,10) || '—'}</td>
               <td>{record.check_in
                 ? new Date(record.check_in).toLocaleTimeString()
                 : '—'}</td>
               <td>{record.check_out
                 ? new Date(record.check_out).toLocaleTimeString()
                 : '—'}</td>
               <td><Status>{record.attendance_status || 'Not marked'}</Status></td>
             </tr>
           ))}
         </Table>
       )}
       {!attendanceLoading && !attendanceError && attendanceRecords.length === 0 &&
         <p className="helper-note">No attendance records found for this date range.</p>}
     </div>

     {leaveFormOpen && <div className="panel">
       <div className="panel-head">
         <div><h3>Submit leave request</h3>
           <p>Submit your dates and reason for approval.</p></div>
         <button className="btn btn-outline" onClick={() => setLeaveFormOpen(false)}>
           Close
         </button>
       </div>
       <div className="form-grid">
         <label>Leave type
           <select value={leaveForm.leave_type}
             onChange={e => setLeaveForm(old => ({...old, leave_type:e.target.value}))}>
             <option>Casual Leave</option>
             <option>Sick Leave</option>
             <option>Annual Leave</option>
             <option>Unpaid Leave</option>
             <option>Emergency Leave</option>
             <option>Other</option>
           </select>
         </label>
         <label>Start date
           <input type="date" value={leaveForm.start_date}
             onChange={e => setLeaveForm(old => ({...old, start_date:e.target.value}))}/>
         </label>
         <label>End date
           <input type="date" value={leaveForm.end_date}
             min={leaveForm.start_date || undefined}
             onChange={e => setLeaveForm(old => ({...old, end_date:e.target.value}))}/>
         </label>
         <label className="full-form-field">Reason
           <textarea value={leaveForm.reason}
             onChange={e => setLeaveForm(old => ({...old, reason:e.target.value}))}
             placeholder="Explain the reason for your leave"/>
         </label>
       </div>
       <div className="modal-actions">
         <button className="btn btn-primary" disabled={leaveSaving}
           onClick={submitLeaveRequest}>
           {leaveSaving ? 'Submitting...' : 'Submit request'}
         </button>
       </div>
     </div>}

     <div className="panel">
       <div className="panel-head">
         <div><h3>Leave requests</h3>
           <p>Request history and review workflow.</p></div>
         <button className="btn btn-outline" onClick={refreshLeaveRequests}>
           Refresh
         </button>
       </div>
       {leaveLoading && <p className="helper-note">Loading leave requests...</p>}
       {leaveError && <p className="helper-note">{leaveError}</p>}
       {!leaveLoading && !leaveError && (
         <Table headers={['Request ID','Employee','Leave type','Start date','End date','Reason','Status','Action']}>
           {filteredLeaveRequests.map(request => (
  <tr key={request.leave_request_id}>
    <td>#{request.leave_request_id}</td>

    <td>
      <div style={{
        fontSize: '14px',
        fontWeight: 700,
        color: '#263B63'
      }}>
        {request.employee_name || 'Unknown employee'}
      </div>

      <div style={{
        fontSize: '11px',
        color: '#98A2B3',
        marginTop: '4px'
      }}>
        Employee ID: {request.employee_id}
      </div>
    </td>
               <td>{request.leave_type}</td>
               <td>{String(request.start_date || '').slice(0,10)}</td>
               <td>{String(request.end_date || '').slice(0,10)}</td>
               <td>{request.reason || 'No reason provided'}</td>
               <td><Status>{request.request_status || 'pending'}</Status></td>
               <td>
                 {request.request_status === 'pending' ? <>
                   <button className="text-btn"
                     onClick={() => decideLeaveRequest(request.leave_request_id, 'approve')}>
                     Approve
                   </button>
                   {' '}
                   <button className="text-btn"
                     onClick={() => decideLeaveRequest(request.leave_request_id, 'reject')}>
                     Reject
                   </button>
                   {' '}
                   <button className="text-btn"
                     onClick={() => withdrawLeaveRequest(request.leave_request_id)}>
                     Cancel
                   </button>
                 </> : '—'}
               </td>
             </tr>
           ))}
         </Table>
       )}
       {!leaveLoading && !leaveError && leaveRequests.length === 0 &&
         <p className="helper-note">No leave requests found.</p>}
     </div>
   </>;
 };

 const handleResumePreview = async (resume) => {
  if (resume.mime_type !== 'application/pdf') {
    toast('Only PDF files can be previewed. Please download this file.');
    return;
  }

  // Open the tab immediately so browsers treat it as part of the click.
  const previewTab = window.open('', '_blank');

  try {
    const blob = await getResumePreview(authToken, resume.resume_id);
    const url = URL.createObjectURL(blob);

    if (previewTab) {
      previewTab.location.href = url;
      setTimeout(() => URL.revokeObjectURL(url), 5 * 60 * 1000);
      setResumePreviewUrl((previousUrl) => {
        if (previousUrl) URL.revokeObjectURL(previousUrl);
        return '';
      });
      return;
    }

    // Popup blocked: show the PDF inline as a fallback.
    setResumePreviewUrl((previousUrl) => {
      if (previousUrl) URL.revokeObjectURL(previousUrl);
      return url;
    });
    toast('Popup blocked. Resume is shown below — allow popups to open it in a new tab.');
  } catch (error) {
    if (previewTab) previewTab.close();
    toast(error.message || 'Unable to preview resume.');
  }
};

const handleResumeDownload = async (resume) => {
  try {
    const blob = await downloadResume(authToken, resume.resume_id);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = resume.original_filename || 'resume';
    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('Resume download started.');
  } catch (error) {
    toast(error.message || 'Unable to download resume.');
  }
};
const Recruitment=()=> <><SectionTitle title="Recruitment & Resume Management" desc="Source candidates, manage resumes and track hiring from application to offer." action="Add candidate" onAction={()=>{setCandidateForm({name:'',role:'',experience:'',ctc:'',source:'LinkedIn',status:'New',skills:'',email:'',phone:''});setUploadedResume(null);setModal('Add candidate')}}/>
 <div className="source-cards">
  {['All sources','WorkIndia','Indeed','LinkedIn','Hirect','Direct Application','Referral'].map(s=>{const count=s==='All sources'?candidateRecords.length:candidateRecords.filter(c=>c.source===s).length;return <button key={s} className={`source-card ${candidateSource===s?'selected':''}`} onClick={()=>setCandidateSource(s)}><span className="source-icon"><BriefcaseBusiness size={17}/></span><b>{count}</b><small>{s==='All sources'?'All platforms':s}</small><em>{s==='All sources'?'Candidates':'Applications'}</em></button>})}</div><div className="kpi-grid three"><KPI icon={FileText} label="Resumes Available" value={candidateRecords.length} sub="Candidate records"/><KPI icon={CheckCircle2} label="Screened" value={candidateRecords.filter(c=>['Shortlisted','Interview','Trial Task','Offer','Hired'].includes(c.status)).length} sub="Ready for next stage" color="cyan"/><KPI icon={CalendarDays} label="Interviews Scheduled" value={candidateRecords.filter(c=>c.status==='Interview').length} sub="Candidates in interview" color="orange"/><KPI icon={ListTodo} label="Trial Tasks" value={candidateRecords.filter(c=>c.status==='Trial Task').length} sub="Assigned to candidates" color="purple"/><KPI icon={Wallet} label="Offers Extended" value={candidateRecords.filter(c=>c.status==='Offer').length} sub="Awaiting response" color="pink"/></div><div className="panel"><div className="panel-head"><div><h3>Candidate database</h3><p>Search resumes by candidate, role, skill, email or source.</p></div><button className="btn btn-outline" onClick={()=>{setCandidateForm({name:'',role:'',experience:'',ctc:'',source:'LinkedIn',status:'New',skills:'',email:'',phone:''});setUploadedResume(null);setModal('Upload resume')}}><Upload size={15}/> Upload resume</button></div><div className="toolbar inner-toolbar"><div className="search-field"><Search size={15}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search name, skills, email or keywords..."/></div><select value={candidateSource} onChange={e=>setCandidateSource(e.target.value)}><option>All sources</option><option>WorkIndia</option><option>Indeed</option><option>LinkedIn</option><option>Hirect</option><option>Direct Application</option><option>Referral</option></select><select value={candidateStatus} onChange={e=>setCandidateStatus(e.target.value)}><option>All statuses</option><option>New</option><option>Shortlisted</option><option>Interview</option><option>Trial Task</option><option>Offer</option><option>Hired</option><option>Rejected</option></select></div><div className="recruitment-layout"><div className="candidate-table"><Table headers={['Candidate','Role','Experience','Expected CTC','Source','Stage','Resume','Actions']}>{filteredCandidates.map(c=><tr key={c.id||c.email||c.name} className={selectedCandidate.name===c.name?'row-selected':''} onClick={()=>setSelectedCandidate(c)}><td><b>{c.name}</b><small className="subline">{c.email||'Email not provided'}</small></td><td>{c.role}</td><td>{c.experience}</td><td>{c.ctc}</td><td><span className="source-label">{c.source}</span></td>
<td>
  <select
    aria-label={`Hiring stage for ${c.name}`}
    className="candidate-stage-select"
    value={c.status}
    onClick={(e) => e.stopPropagation()}
    onChange={async (e) => {
      const newStatus = e.target.value;

      const statusMap = {
        New: 'new_application',
        Screened: 'screened',
        Shortlisted: 'shortlisted',
        Interview: 'interview_scheduled',
        'Trial Task': 'trial_task_assigned',
        Offer: 'offer_extended',
        Hired: 'hired',
        Rejected: 'rejected',
      };

      const sourceDisplayMap = {
  linkedin: 'LinkedIn',
  indeed: 'Indeed',
  workindia: 'WorkIndia',
  hirect: 'Hirect',
  referral: 'Referral',
  website: 'Direct Application',
  other: 'Other'
};

const statusDisplayMap = {
  new_application: 'New',
  screened: 'Screened',
  shortlisted: 'Shortlisted',
  interview_scheduled: 'Interview',
  trial_task_assigned: 'Trial Task',
  offer_extended: 'Offer',
  hired: 'Hired',
  rejected: 'Rejected'
};

      try {
        await updateCandidate(authToken, c.id, {
          hiring_status: statusMap[newStatus],
        });

        const updated = { ...c, status: newStatus };

        setCandidateRecords((old) =>
          old.map((item) => item.id === c.id ? updated : item)
        );

        setSelectedCandidate((old) =>
          old?.id === c.id ? updated : old
        );

        toast(`${c.name} moved to ${newStatus} successfully.`);
      } catch (error) {
        console.error(error);
        toast(error.message || 'Unable to update candidate stage.');
      }
    }}
  >
    {['New', 'Screened', 'Shortlisted', 'Interview', 'Trial Task', 'Offer', 'Hired', 'Rejected'].map((stage) => (
      <option key={stage} value={stage}>{stage}</option>
    ))}
  </select>
</td>
<td>
  <button
    className="icon-btn"
    title="Preview resume"
    onClick={e => {
      e.stopPropagation();
      setSelectedCandidate(c);
      setModal('Resume preview');
    }}
  >
    <FileText size={17}/>
  </button>
</td>
<td>
  <button
    className="text-btn"
    onClick={async e => {
      e.stopPropagation();

      if (!window.confirm(`Permanently delete candidate ${c.name} and all associated resume files? This cannot be undone.`)) return;

      try {
        await deleteCandidate(authToken, c.id);
        setCandidateRecords(prev => prev.filter(item => item.id !== c.id));

        if (selectedCandidate.id === c.id) {
          setSelectedCandidate(
            candidateRecords.find(item => item.id !== c.id) || {
              name: 'No candidate selected',
              role: '',
              experience: '',
              ctc: '',
              source: '',
              status: '',
              skills: '',
              email: '',
              phone: ''
            }
          );
        }

        toast('Candidate permanently deleted.');
      } catch (error) {
        toast(error.message || 'Unable to delete candidate.');
      }
    }}
  >
    Delete Candidate
  </button>
</td></tr>)}</Table>{filteredCandidates.length===0&&<div className="empty-state"><FileText size={24}/><b>No candidates found</b><span>Try another search or source filter, or add a candidate.</span><button className="btn btn-outline" onClick={()=>{setQuery('');setCandidateSource('All sources');setCandidateStatus('All statuses')}}>Clear filters</button></div>}</div><div className="resume-preview"><div className="resume-head"><div><FileText size={18}/><b>Resume preview</b></div><button className="icon-btn" onClick={()=>setModal('Resume preview')} aria-label="Open full resume preview"><Eye size={16}/></button></div><div className="resume-person"><div className="avatar large-avatar">{selectedCandidate.name.split(' ').map(x=>x[0]).join('').slice(0,2)}</div><h3>{selectedCandidate.name}</h3><p>{selectedCandidate.role}</p></div><div className="resume-meta"><span><BriefcaseBusiness size={14}/>{selectedCandidate.experience}</span><span><Wallet size={14}/>{selectedCandidate.ctc} expected</span><span><Users size={14}/>{selectedCandidate.source}</span><span><FileText size={14}/>{selectedCandidate.resumeName||'Sample resume record'}</span><span><CheckCircle2 size={14}/>Stage: {selectedCandidate.status}</span></div><div className="resume-contact"><p>{selectedCandidate.email}</p><p>{selectedCandidate.phone}</p></div><h4>Core skills</h4><div className="skill-tags">{(selectedCandidate.skills||'Skills not provided').split(',').map(s=><span key={s}>{s.trim()}</span>)}</div><div className="resume-history">
  <h4>Uploaded resume history</h4>
  {resumeLoading && <p className="muted">Loading resume history...</p>}

  {resumeError && <p className="error-text">{resumeError}</p>}

  {!resumeLoading && !resumeError && resumeRecords.length === 0 && (
    <p className="muted">No resume files uploaded for this candidate.</p>
  )}

  {resumeRecords.map((resume) => (
    <div className="resume-history-item" key={resume.resume_id}>
      <div>
        <b>{resume.original_filename}</b>
        {resume.is_current && <span className="status-badge">Current</span>}
        <small>
          {(Number(resume.file_size_bytes) / 1024).toFixed(1)} KB
          {' · '}
          {new Date(resume.uploaded_at).toLocaleDateString()}
        </small>
      </div>

      <div className="resume-actions">
        <button
          className="btn btn-outline"
          onClick={() => handleResumePreview(resume)}
          disabled={resume.mime_type !== 'application/pdf'}
          title={resume.mime_type !== 'application/pdf' ? 'PDF preview only' : 'Open PDF in a new tab'}
        >
          <Eye size={14}/> Open PDF
        </button>

        <button
          className="btn btn-outline"
          onClick={() => handleResumeDownload(resume)}
        >
          <Download size={14}/> Download
        </button>
      </div>
    </div>
  ))}

  {resumePreviewUrl && (
    <div className="resume-inline-fallback">
      <p className="muted">Popup blocked — the resume is shown here. Allow popups to open resumes in a new tab.</p>
      <iframe
        title="Server-stored candidate resume"
        src={resumePreviewUrl}
        className="resume-inline-pdf"
      />
      <button
        type="button"
        className="btn btn-outline"
        onClick={() => window.open(resumePreviewUrl, '_blank', 'noopener')}
      >
        <Eye size={14}/> Open in new tab
      </button>
    </div>
  )}
</div></div></div></div>

<div className="panel pipeline-panel">
  <div className="panel-head">
    <div>
      <h3>Hiring pipeline</h3>
      <p>Live counts based on candidate records.</p>
    </div>
  </div>

  <div className="pipeline">
    {[
      ['New Applications', ['New']],
      ['Screened / Shortlisted', ['Shortlisted']],
      ['Interview Scheduled', ['Interview']],
      ['Trial Task Assigned', ['Trial Task']],
      ['Offer Extended', ['Offer']],
      ['Hired / Rejected', ['Hired', 'Rejected']]
    ].map(([label, stages]) => {
      const n = candidateRecords.filter(c => stages.includes(c.status)).length;

      return (
        <div key={label}>
          <span>{label}</span>
          <b>{n}</b>
          <div className="pipeline-bar">
            <i style={{
              width: `${candidateRecords.length
                ? Math.min(100, n / candidateRecords.length * 100)
                : 0}%`
            }} />
          </div>
        </div>
      );
    })}
  </div>
</div>

<p className="helper-note">
  <CircleAlert size={15}/>
  Candidate records and stage changes work in this browser session.
  External platform syncs require approved APIs or authorized imports.
  Automatic resume parsing and secure server storage remain future implementation tasks.
</p></>;

const saveProject = async () => {
  if (!projectForm.project_name.trim()) {
    toast('Project name is required.');
    return;
  }

  try {
    const payload = {
      project_name: projectForm.project_name.trim(),
      description: projectForm.description.trim() || null,
      status: projectForm.status,
      priority: projectForm.priority,
      start_date: projectForm.start_date || null,
      due_date: projectForm.due_date || null
    };

    if (editingProjectId) {
      await updateProject(authToken, editingProjectId, payload);
    } else {
      await createProject(authToken, payload);
    }

    const wasEditing = Boolean(editingProjectId);

    await refreshProjectsAndTasks();

    setProjectForm({
      project_name: '',
      description: '',
      status: 'planning',
      priority: 'medium',
      start_date: '',
      due_date: ''
    });

    setEditingProjectId(null);
    setModal('');

    toast(
      wasEditing
        ? 'Project updated successfully.'
        : 'Project created successfully.'
    );
  } catch (error) {
    toast(error.message || 'Unable to save project.');
  }
};


const saveCampaign = async () => {
  if (!campaignForm.campaign_name.trim()) {
    toast('Campaign name is required.');
    return;
  }

  if (
    campaignForm.start_date &&
    campaignForm.end_date &&
    campaignForm.end_date < campaignForm.start_date
  ) {
    toast('End date cannot be earlier than start date.');
    return;
  }

  try {
    const payload = {
      campaign_name: campaignForm.campaign_name.trim(),
      campaign_type: campaignForm.campaign_type.trim() || null,
      project_id: campaignForm.project_id || null,
      client_id: campaignForm.client_id || null,
      description: campaignForm.description.trim() || null,
      budget_amount: campaignForm.budget_amount === ''
        ? null
        : campaignForm.budget_amount,
      currency: campaignForm.currency || 'INR',
      start_date: campaignForm.start_date || null,
      end_date: campaignForm.end_date || null,
      status: campaignForm.status
    };

    const wasEditing = Boolean(editingCampaignId);

    if (wasEditing) {
      await updateCampaign(authToken, editingCampaignId, payload);
    } else {
      await createCampaign(authToken, payload);
    }

    await refreshCampaigns();

    setCampaignForm({
      campaign_name: '',
      project_id: '',
      client_id: '',
      campaign_type: '',
      description: '',
      budget_amount: '',
      currency: 'INR',
      start_date: '',
      end_date: '',
      status: 'planning'
    });

    setEditingCampaignId(null);
    setModal('');

    toast(
      wasEditing
        ? 'Campaign updated successfully.'
        : 'Campaign created successfully.'
    );
  } catch (error) {
    toast(error.message || 'Unable to save campaign.');
  }
};


const saveCalendarEvent = async () => {
  if (!calendarForm.title.trim()) {
    toast('Event title is required.');
    return;
  }

  if (!calendarForm.scheduled_at) {
    toast('Please select a scheduled date and time.');
    return;
  }

  try {
    const payload = {
      title: calendarForm.title.trim(),
      description: calendarForm.description.trim() || null,
      content_type: calendarForm.content_type || 'Post',
      platform: calendarForm.platform.trim() || null,
      status: calendarForm.status,
      scheduled_at: new Date(calendarForm.scheduled_at).toISOString(),
      location: calendarForm.location.trim() || null,
      client_id: calendarForm.client_id || null,
      project_id: calendarForm.project_id || null
    };

    const wasEditing = Boolean(editingCalendarId);

    if (wasEditing) {
      await updateContentCalendarEvent(
        authToken,
        editingCalendarId,
        payload
      );
    } else {
      await createContentCalendarEvent(authToken, payload);
    }

    await refreshCalendarEvents();

    setCalendarForm({
      title: '',
      description: '',
      content_type: 'Post',
      platform: '',
      status: 'planned',
      scheduled_at: '',
      location: '',
      client_id: '',
      project_id: ''
    });

    setEditingCalendarId(null);
    setModal('');

    toast(
      wasEditing
        ? 'Calendar event updated successfully.'
        : 'Calendar event created successfully.'
    );
  } catch (error) {
    toast(error.message || 'Unable to save calendar event.');
  }
};


  const saveTask = async () => {
    if (!taskForm.project_id || !taskForm.title.trim()) return toast('Select a project and enter a task title.');
    setTaskSaving(true);
    try {
      await createProjectTask(authToken, taskForm.project_id, {
        title: taskForm.title.trim(),
        workstream: taskForm.workstream.trim() || null,
        description: taskForm.description.trim() || null,
        priority: taskForm.priority,
        due_date: taskForm.due_date || null
      });
      await refreshProjectsAndTasks();
      setTaskForm({project_id:'',title:'',workstream:'',description:'',priority:'medium',due_date:''});
      setModal('');
      toast('Task created successfully.');
    } catch (error) {
      toast(error.message || 'Unable to create task.');
    } finally {
      setTaskSaving(false);
    }
  };
  const saveClient = async () => {
    if (!clientForm.client_name.trim()) {
      toast('Client name is required.');
      return;
    }
    try {
      const payload = {
        ...clientForm,
        client_name: clientForm.client_name.trim(),
        company_name: clientForm.company_name.trim() || null,
        contact_person: clientForm.contact_person.trim() || null,
        email: clientForm.email.trim() || null,
        phone: clientForm.phone.trim() || null,
        industry: clientForm.industry.trim() || null,
        notes: clientForm.notes.trim() || null
      };
      if (editingClientId) {
        await updateClient(authToken, editingClientId, payload);
      } else {
        await createClient(authToken, payload);
      }
      await refreshClients();
      setEditingClientId(null);
      setClientForm({client_name:'',company_name:'',contact_person:'',email:'',phone:'',industry:'',status:'prospect',notes:''});
      setModal('');
      toast(editingClientId ? 'Client updated successfully.' : 'Client saved successfully.');
    } catch (error) {
      toast(error.message || 'Unable to save client.');
    }
  };

  const saveRetainer = async () => {
  if (!retainerForm.client_id) {
    toast('Please select a client.');
    return;
  }

  if (!retainerForm.retainer_name.trim()) {
    toast('Retainer name is required.');
    return;
  }

  try {
    const payload = {
      client_id: String(retainerForm.client_id),
      retainer_name: retainerForm.retainer_name.trim(),
      plan_name: retainerForm.plan_name.trim() || null,
      service_scope: retainerForm.service_scope.trim() || null,
      fee_amount: retainerForm.fee_amount === ''
        ? null
        : retainerForm.fee_amount,
      currency: (retainerForm.currency || 'INR').toUpperCase(),
      billing_frequency: retainerForm.billing_frequency,
      start_date: retainerForm.start_date || null,
      end_date: retainerForm.end_date || null,
      renewal_date: retainerForm.renewal_date || null,
      auto_renew: Boolean(retainerForm.auto_renew),
      payment_terms: retainerForm.payment_terms.trim() || null,
      account_manager: retainerForm.account_manager.trim() || null,
      status: retainerForm.status,
      notes: retainerForm.notes.trim() || null
    };

    if (editingRetainerId) {
      await updateRetainer(authToken, editingRetainerId, payload);
    } else {
      await createRetainer(authToken, payload);
    }
    await refreshRetainers();

    setRetainerForm(makeEmptyRetainerForm());

    const wasEditing = Boolean(editingRetainerId);
    setEditingRetainerId(null);
    setClientRetainerTab('retainers');
    setModal('');
    toast(wasEditing ? 'Retainer updated successfully.' : 'Retainer saved successfully.');
  } catch (error) {
    toast(error.message || 'Unable to save retainer.');
  }
};


const saveEmployee = async () => {
  if (!employeeForm.full_name.trim()) {
    toast('Employee name is required.');
    return;
  }

  const finalJobTitle =
    employeeForm.job_title === 'Other / Custom Role'
      ? employeeForm.custom_job_title.trim()
      : employeeForm.job_title.trim();

  if (!finalJobTitle) {
    toast('Please select or enter a job title.');
    return;
  }

  try {
    const payload = {
      full_name: employeeForm.full_name.trim(),
      employee_code: employeeForm.employee_code.trim() || null,
      work_email: employeeForm.work_email.trim() || null,
      phone: employeeForm.phone.trim() || null,
      job_title: finalJobTitle,
      department_id: employeeForm.department_id || null,
      employment_type: employeeForm.employment_type,
      employment_status: employeeForm.employment_status,
      joining_date: employeeForm.joining_date || null,
      gender: employeeForm.gender || null,
      pan_number: employeeForm.pan_number.trim().toUpperCase() || null,
      uan_number: employeeForm.uan_number.trim() || null,
      esic_number: employeeForm.esic_number.trim() || null,
      work_location: employeeForm.work_location.trim() || null,
      leaving_date: employeeForm.leaving_date || null,
      bank_account_holder_name: employeeForm.bank_account_holder_name.trim() || null,
      bank_name: employeeForm.bank_name.trim() || null,
      bank_account_number: employeeForm.bank_account_number.trim() || null,
      bank_ifsc_code: employeeForm.bank_ifsc_code.trim().toUpperCase() || null,
      bank_branch: employeeForm.bank_branch.trim() || null
    };

    let creationResponse = null;

if (editingEmployeeId) {
  await updateEmployee(authToken, editingEmployeeId, payload);
} else {
  if (!payload.work_email) {
    toast('Work email is required to create an employee login.');
    return;
  }

  creationResponse = await createEmployee(authToken, payload);
}

    const result = await getEmployees(authToken);
setEmployeeRecords(result.employees || []);

const wasEditing = Boolean(editingEmployeeId);

setEmployeeForm({
  full_name: '',
  employee_code: '',
  work_email: '',
  phone: '',
  job_title: '',
  custom_job_title: '',
  department_id: '',
  employment_type: 'full_time',
  employment_status: 'active',
  joining_date: '',
  gender: '',
  pan_number: '',
  uan_number: '',
  esic_number: '',
  work_location: '',
  leaving_date: '',
  bank_account_holder_name: '',
  bank_name: '',
  bank_account_number: '',
  bank_ifsc_code: '',
  bank_branch: ''
});

setEditingEmployeeId(null);
resetIfscLookup('employee');

if (!wasEditing && creationResponse?.temporaryPassword) {
  setCreatedEmployeeCredentials({
    email: creationResponse.user?.email || payload.work_email,
    temporaryPassword: creationResponse.temporaryPassword
  });

  setModal('Employee Login Credentials');
} else {
  setModal('');
  toast(
    wasEditing
      ? 'Employee updated successfully.'
      : 'Employee created, but login credentials were not returned.'
   );
  }
} catch (error) {
  toast(error.message || 'Unable to save employee.');
}
};


const saveCandidate = async () => {
  if (!candidateForm.name.trim() || !candidateForm.role.trim()) {
    toast('Enter the candidate name and role.');
    return;
  }

  if (modal === 'Upload resume' && !uploadedResume) {
    toast('Choose a resume file first.');
    return;
  }

  const sourceMap = {
    LinkedIn: 'linkedin',
    Indeed: 'indeed',
    WorkIndia: 'workindia',
    Hirect: 'hirect',
    Referral: 'referral',
    'Direct Application': 'website'
  };

  const statusMap = {
    New: 'new_application',
    Screened: 'screened',
    Shortlisted: 'shortlisted',
    Interview: 'interview_scheduled',
    'Trial Task': 'trial_task_assigned',
    Offer: 'offer_extended',
    Hired: 'hired',
    Rejected: 'rejected'
  };

  const sourceDisplayMap = {
    linkedin: 'LinkedIn',
    indeed: 'Indeed',
    workindia: 'WorkIndia',
    hirect: 'Hirect',
    referral: 'Referral',
    website: 'Direct Application',
    other: 'Other'
  };

  const statusDisplayMap = {
    new_application: 'New',
    screened: 'Screened',
    shortlisted: 'Shortlisted',
    interview_scheduled: 'Interview',
    trial_task_assigned: 'Trial Task',
    offer_extended: 'Offer',
    hired: 'Hired',
    rejected: 'Rejected'
  };

  try {
    const payload = {
      full_name: candidateForm.name.trim(),
      current_job_title: candidateForm.role.trim(),
      applied_for: candidateForm.role.trim(),
      experience_years: candidateForm.experience
        ? Number.parseFloat(candidateForm.experience)
        : null,
      expected_ctc: candidateForm.ctc
        ? Number.parseFloat(candidateForm.ctc.replace(/[^\d.]/g, ''))
        : null,
      currency: 'INR',
      core_skills: candidateForm.skills.trim(),
      email: candidateForm.email.trim() || null,
      phone: candidateForm.phone.trim() || null,
      source_platform: sourceMap[candidateForm.source] || 'other',
      hiring_status: statusMap[candidateForm.status] || 'new_application'
    };

    let candidateId;

    if (modal === 'Edit candidate') {
      await updateCandidate(authToken, selectedCandidate.id, payload);
      candidateId = selectedCandidate.id;
    } else {
      const created = await createCandidate(authToken, payload);
      candidateId = created.candidate?.candidate_id;

      if (!candidateId) {
        throw new Error('Candidate was created, but the API did not return its ID.');
      }
    }

    let resumeUploadError = null;

    if (uploadedResume?.file) {
      try {
        await uploadCandidateResume(authToken, candidateId, uploadedResume.file);
      } catch (error) {
        console.error('Resume upload failed:', error);
        resumeUploadError = error.message || 'Resume upload failed.';
      }
    }

    const result = await getCandidates(authToken);

    const mappedCandidates = (result.candidates || []).map(candidate => ({
      ...candidate,
      id: candidate.candidate_id,
      name: candidate.full_name || '',
      role: candidate.current_job_title || candidate.applied_for || '',
      experience: candidate.experience_years != null
        ? `${candidate.experience_years} yrs`
        : '',
      ctc: candidate.expected_ctc != null
        ? String(candidate.expected_ctc)
        : '',
      skills: candidate.core_skills || '',
      source: sourceDisplayMap[candidate.source_platform] || 'Other',
      status: statusDisplayMap[candidate.hiring_status] || 'New'
    }));

    setCandidateRecords(mappedCandidates);
        setCandidateDataLoaded(true);
    setCandidateSource('All sources');
    setCandidateStatus('All statuses');
    setQuery('');
    setActive('Recruitment & Resumes');
    setModal('');

    if (uploadedResume?.url) {
      URL.revokeObjectURL(uploadedResume.url);
    }
    setUploadedResume(null);

    if (resumeUploadError) {
      toast(`Candidate saved, but resume upload failed: ${resumeUploadError}`);
    } else {
      toast(uploadedResume
        ? 'Candidate and resume saved successfully.'
        : 'Candidate saved successfully to the database.');
    }
  } catch (error) {
    console.error('Candidate save failed:', error);
    toast(error.message || 'Unable to save candidate.');
  }
};


const isClientModal =
  modal === 'Add client' || modal === 'Edit client';

const isRetainerModal =
  modal === 'Add retainer' || modal === 'Edit retainer';
const isRetainerRenewModal = modal === 'Renew retainer';
const isEmployeeModal =
  modal === 'Add employee' || modal === 'Edit employee';

const isCandidateModal =
  modal === 'Add candidate' ||
  modal === 'Upload resume' ||
  modal === 'Edit candidate';

const isCalendarModal =
  modal === 'Add event' || modal === 'Edit event';

const isResumePreview = modal === 'Resume preview';
const isEmployeeCredentialsModal = modal === 'Employee Login Credentials';
const updateCandidateField = (field, value) => {
  setCandidateForm(prev => ({
    ...prev,
    [field]: value
  }));
};

const onResumePick = (event) => {
  const file = event.target.files?.[0];

  if (!file) return;

  const allowedExtensions = /\.(pdf|doc|docx)$/i;

  if (!allowedExtensions.test(file.name)) {
    toast('Please select a PDF, DOC or DOCX file.');
    event.target.value = '';
    return;
  }

  if (uploadedResume?.url) {
    URL.revokeObjectURL(uploadedResume.url);
  }

  const url = URL.createObjectURL(file);

  setUploadedResume({
    file,
    url,
    type: file.type
  });
};

  const AddModal = () => {


  return <div className="modal-backdrop" onClick={()=>setModal('')}><div className={`modal ${isCandidateModal?'candidate-modal':''}`} onClick={e=>e.stopPropagation()}><div className="modal-head"><div><h2>{modal}</h2><p>{isResumePreview
  ? 'Candidate details and attached resume preview.'
  : isRetainerRenewModal
  ? 'Approve a retainer renewal and review change history.'
  : isRetainerModal
  ? 'Create and manage client retainer contracts.'
  : isCandidateModal
  ? 'Enter candidate details and optionally attach a resume.'
  : isCalendarModal
  ? 'Schedule and manage content, shoots and publishing activities.'
  : 'Prototype interaction using demo data.'}</p></div><button className="icon-btn" onClick={()=>setModal('')} aria-label="Close modal"><X size={18}/></button></div>{isEmployeeCredentialsModal ? (
  <div className="form-grid candidate-form-grid">
    <div className="full-form-field">
      <h3>Employee account created successfully</h3>
      <p>Share these credentials securely. The employee must change the password after first login.</p>
    </div>

    <label className="full-form-field">
      Login email
      <input readOnly value={createdEmployeeCredentials?.email || ''} />
    </label>

    <label className="full-form-field">
      Temporary password
      <input readOnly type="text" value={createdEmployeeCredentials?.temporaryPassword || ''} />
    </label>

    <div className="modal-actions full-form-field">
      <button className="btn btn-outline" onClick={async () => {
        try {
          await navigator.clipboard.writeText(createdEmployeeCredentials?.temporaryPassword || '');
          toast('Temporary password copied.');
        } catch {
          toast('Unable to copy. Please copy manually.');
        }
      }}>Copy password</button>

      <button className="btn btn-primary" onClick={() => {
        setCreatedEmployeeCredentials(null);
        setModal('');
      }}>Done</button>
    </div>
  </div>
) : isClientModal ? (<><div className="form-grid candidate-form-grid"><label>Client name *<input value={clientForm.client_name} onChange={e=>setClientForm(old=>({...old,client_name:e.target.value}))} placeholder="e.g. Brandorra Client" autoFocus/></label><label>Company name<input value={clientForm.company_name} onChange={e=>setClientForm(old=>({...old,company_name:e.target.value}))} placeholder="Registered company name"/></label><label>Contact person<input value={clientForm.contact_person} onChange={e=>setClientForm(old=>({...old,contact_person:e.target.value}))} placeholder="Primary contact"/></label><label>Email<input type="email" value={clientForm.email} onChange={e=>setClientForm(old=>({...old,email:e.target.value}))} placeholder="contact@example.com"/></label><label>Phone<input value={clientForm.phone} onChange={e=>setClientForm(old=>({...old,phone:e.target.value}))} placeholder="Phone number"/></label><label>Industry<input value={clientForm.industry} onChange={e=>setClientForm(old=>({...old,industry:e.target.value}))} placeholder="e.g. Retail, Healthcare"/></label><label>Client status<select value={clientForm.status} onChange={e=>setClientForm(old=>({...old,status:e.target.value}))}><option value="prospect">Prospect</option><option value="active">Active</option><option value="inactive">Inactive</option><option value="archived">Archived</option></select></label><label className="full-form-field">Notes<textarea value={clientForm.notes} onChange={e=>setClientForm(old=>({...old,notes:e.target.value}))} placeholder="Additional client details"/></label></div><div className="modal-actions"><button className="btn btn-outline" onClick={()=>setModal('')}>Cancel</button><button className="btn btn-primary" onClick={saveClient}><CheckCircle2 size={15}/> {editingClientId ? 'Update client' : 'Save client'}</button>
</div></>) : isRetainerRenewModal ? (() => {
  const target = retainerRecords.find(r => r.retainer_id === renewRetainerId) || null;
  const history = retainerHistory || [];
  return <>
    {target ? (
      <div className="helper-note" style={{display:'block'}}>
        <b>{target.client_name}</b> · {target.retainer_name}
        {target.plan_name ? ` · ${target.plan_name}` : ''}
        <br/>
        Current fee: {target.fee_amount != null && target.fee_amount !== '' ? `${target.currency || 'INR'} ${target.fee_amount}` : '—'}
        {' · '}Billing: {target.billing_frequency || '—'}
        {' · '}Current renewal: {target.renewal_date || '—'}
        {' · '}Auto-renew: {target.auto_renew ? 'Yes' : 'No'}
        {' · '}Status: {target.status}
      </div>
    ) : (
      <p className="helper-note">Retainer details were not found. Close this dialog and refresh.</p>
    )}

    <div className="form-grid candidate-form-grid">
      <label>
        New fee amount ({target?.currency || 'INR'})
        <input
          type="number"
          min="0"
          step="0.01"
          value={renewRetainerForm.new_fee_amount}
          onChange={e => setRenewRetainerForm(old => ({ ...old, new_fee_amount: e.target.value }))}
          placeholder="Leave as-is or enter revised fee"
        />
      </label>
      <label>
        Next renewal date
        <input
          type="date"
          value={renewRetainerForm.new_renewal_date}
          onChange={e => setRenewRetainerForm(old => ({ ...old, new_renewal_date: e.target.value }))}
        />
      </label>
      <label className="full-form-field">
        Renewal / approval note
        <textarea
          value={renewRetainerForm.note}
          onChange={e => setRenewRetainerForm(old => ({ ...old, note: e.target.value }))}
          placeholder="e.g. Renewed for 6 months, invoice #, revised scope..."
        />
      </label>
    </div>

    <h3 style={{margin:'14px 0 6px',fontSize:'14px'}}>Renewal history</h3>
    {retainerHistoryLoading ? (
      <p className="helper-note">Loading history...</p>
    ) : history.length === 0 ? (
      <p className="helper-note">No renewal history recorded yet.</p>
    ) : (
      <div style={{display:'flex',flexDirection:'column',gap:'8px',maxHeight:'230px',overflowY:'auto'}}>
        {history.map(item => (
          <div key={item.history_id} style={{border:'1px solid #e8eef7',borderRadius:'10px',padding:'9px 11px',fontSize:'12px',background:'#fafcff'}}>
            <b style={{textTransform:'capitalize'}}>{String(item.event_type || '').replace(/_/g, ' ')}</b>
            <span style={{color:'#8792a6'}}>
              {' · '}{item.performed_by_name || 'User'}{' · '}
              {new Date(item.created_at).toLocaleString('en-IN', { day:'2-digit', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' })}
            </span>
            <div style={{color:'#3b4964',marginTop:'4px',lineHeight:1.5}}>
              {item.old_fee_amount != null || item.new_fee_amount != null
                ? `Fee: ${item.old_fee_amount ?? '—'} → ${item.new_fee_amount ?? '—'}`
                : null}
              {(item.old_renewal_date || item.new_renewal_date) && (
                <>{item.old_fee_amount != null || item.new_fee_amount != null ? ' · ' : ''}
                  Renewal: {item.old_renewal_date || '—'} → {item.new_renewal_date || '—'}</>
              )}
              {(item.old_end_date || item.new_end_date) && (
                <> · End: {item.old_end_date || '—'} → {item.new_end_date || '—'}</>
              )}
              {item.old_status !== item.new_status && (item.old_status || item.new_status) && (
                <> · Status: {item.old_status || '—'} → {item.new_status || '—'}</>
              )}
              {item.note && <div style={{color:'#5c6880',marginTop:'3px'}}>Note: {item.note}</div>}
            </div>
          </div>
        ))}
      </div>
    )}

    <div className="modal-actions">
      <button className="btn btn-outline" onClick={() => setModal('')}>Close</button>
      <button className="btn btn-primary" onClick={submitRenewRetainer} disabled={!target || retainerHistoryLoading}>
        <CheckCircle2 size={15}/> Approve renewal
      </button>
    </div>
  </>;
})() : isRetainerModal ? <>

<div className="form-grid candidate-form-grid">

  <label>
    Client *
    <select
      value={retainerForm.client_id}
      onChange={e => setRetainerForm(old => ({
        ...old,
        client_id: e.target.value
      }))}
    >
      <option value="">Select existing client</option>
      {clientRecords.map(client => (
        <option key={client.client_id} value={client.client_id}>
          {client.client_name}
        </option>
      ))}
    </select>
  </label>

  <label>
    Retainer name *
    <input
      value={retainerForm.retainer_name}
      onChange={e => setRetainerForm(old => ({
        ...old,
        retainer_name: e.target.value
      }))}
      placeholder="e.g. Monthly Digital Marketing"
    />
  </label>

  <label>
    Plan / package name
    <input
      value={retainerForm.plan_name}
      onChange={e => setRetainerForm(old => ({
        ...old,
        plan_name: e.target.value
      }))}
      placeholder="e.g. Growth Retainer – Social + Ads"
    />
  </label>

  <label className="full-form-field">
    Service scope / deliverables
    <textarea
      value={retainerForm.service_scope}
      onChange={e => setRetainerForm(old => ({
        ...old,
        service_scope: e.target.value
      }))}
      placeholder="What is included: platforms, deliverables, posting frequency, ad budget, reporting..."
    />
  </label>

  <label>
    Fee amount
    <input
      type="number"
      min="0"
      step="0.01"
      value={retainerForm.fee_amount}
      onChange={e => setRetainerForm(old => ({
        ...old,
        fee_amount: e.target.value
      }))}
      placeholder="Enter contract fee"
    />
  </label>

  <label>
    Currency
    <input
      maxLength="3"
      value={retainerForm.currency}
      onChange={e => setRetainerForm(old => ({
        ...old,
        currency: e.target.value.toUpperCase()
      }))}
    />
  </label>

  <label>
    Billing frequency
    <select
      value={retainerForm.billing_frequency}
      onChange={e => setRetainerForm(old => ({
        ...old,
        billing_frequency: e.target.value
      }))}
    >
      <option value="weekly">Weekly</option>
      <option value="monthly">Monthly</option>
      <option value="quarterly">Quarterly</option>
      <option value="annually">Annually</option>
      <option value="one_time">One-time</option>
    </select>
  </label>

  <label>
    Start date
    <input
      type="date"
      value={retainerForm.start_date}
      onChange={e => setRetainerForm(old => ({
        ...old,
        start_date: e.target.value
      }))}
    />
  </label>

  <label>
    End date
    <input
      type="date"
      value={retainerForm.end_date}
      onChange={e => setRetainerForm(old => ({
        ...old,
        end_date: e.target.value
      }))}
    />
  </label>

  <label>
    Next renewal date
    <input
      type="date"
      value={retainerForm.renewal_date}
      onChange={e => setRetainerForm(old => ({
        ...old,
        renewal_date: e.target.value
      }))}
    />
  </label>

  <label>
    Auto-renew
    <select
      value={retainerForm.auto_renew ? 'yes' : 'no'}
      onChange={e => setRetainerForm(old => ({
        ...old,
        auto_renew: e.target.value === 'yes'
      }))}
    >
      <option value="no">No</option>
      <option value="yes">Yes</option>
    </select>
  </label>

  <label>
    Payment terms
    <input
      maxLength="120"
      value={retainerForm.payment_terms}
      onChange={e => setRetainerForm(old => ({
        ...old,
        payment_terms: e.target.value
      }))}
      placeholder="e.g. Advance by 5th, Net 15, 50% upfront"
    />
  </label>

  <label>
    Account manager
    <input
      maxLength="150"
      value={retainerForm.account_manager}
      onChange={e => setRetainerForm(old => ({
        ...old,
        account_manager: e.target.value
      }))}
      placeholder="Who manages this client account?"
    />
  </label>

  <label>
    Status
    <select
      value={retainerForm.status}
      onChange={e => setRetainerForm(old => ({
        ...old,
        status: e.target.value
      }))}
    >
      <option value="pending">Pending</option>
      <option value="active">Active</option>
      <option value="paused">Paused</option>
      <option value="completed">Completed</option>
      <option value="cancelled">Cancelled</option>
    </select>
  </label>

  <label className="full-form-field">
    Notes
    <textarea
      value={retainerForm.notes}
      onChange={e => setRetainerForm(old => ({
        ...old,
        notes: e.target.value
      }))}
      placeholder="Additional contract details"
    />
  </label>

</div>

{clientRecords.length === 0 && (
  <p className="helper-note">
    No saved clients are available. Add a client before creating a retainer.
  </p>
)}

<div className="modal-actions">
  <button
    className="btn btn-outline"
    onClick={() => setModal('')}
  >
    Cancel
  </button>

  <button
    className="btn btn-primary"
    onClick={saveRetainer}
    disabled={clientRecords.length === 0}
  >
    <CheckCircle2 size={15}/> {editingRetainerId ? 'Update retainer' : 'Save retainer'}
  </button>
</div>


</>:isEmployeeModal?<><div className="form-grid candidate-form-grid">
  <label>Full name *
    <input value={employeeForm.full_name} onChange={e => setEmployeeForm(old => ({ ...old, full_name: e.target.value }))} placeholder="e.g. Ayesha Khan" />
  </label>

  <label>Employee code
    <input value={employeeForm.employee_code} onChange={e => setEmployeeForm(old => ({ ...old, employee_code: e.target.value }))} placeholder="e.g. BR-EMP-001" />
  </label>

  <label>Work email
    <input type="email" value={employeeForm.work_email} onChange={e => setEmployeeForm(old => ({ ...old, work_email: e.target.value }))} placeholder="employee@brandorra.com" />
  </label>

  <label>Phone
    <input value={employeeForm.phone} onChange={e => setEmployeeForm(old => ({ ...old, phone: e.target.value }))} placeholder="+91..." />
  </label>

  
<label>Job title *
  <select
    value={employeeForm.job_title}
    onChange={e => setEmployeeForm(old => ({
      ...old,
      job_title: e.target.value,
      custom_job_title: ''
    }))}
  >
    <option value="">Select professional role</option>

    <optgroup label="Data Science & Analytics">
      <option>Data Analyst</option>
      <option>Senior Data Analyst</option>
      <option>Business Analyst</option>
      <option>Data Scientist</option>
      <option>Data Engineer</option>
      <option>Machine Learning Engineer</option>
      <option>AI Engineer</option>
      <option>BI Developer</option>
      <option>Power BI Developer</option>
      <option>SQL Developer</option>
    </optgroup>

    <optgroup label="Software & Technology">
      <option>Software Engineer</option>
      <option>Full Stack Developer</option>
      <option>Frontend Developer</option>
      <option>Backend Developer</option>
      <option>Python Developer</option>
      <option>Java Developer</option>
      <option>React Developer</option>
      <option>Node.js Developer</option>
      <option>Django Developer</option>
      <option>PHP Developer</option>
      <option>Web Developer</option>
      <option>Mobile App Developer</option>
      <option>QA Engineer</option>
      <option>DevOps Engineer</option>
      <option>Technical Support Engineer</option>
    </optgroup>

    <optgroup label="Digital Marketing">
      <option>Digital Marketing Executive</option>
      <option>Digital Marketing Manager</option>
      <option>SEO Specialist</option>
      <option>Social Media Manager</option>
      <option>Meta Ads Specialist</option>
      <option>Google Ads Specialist</option>
      <option>Performance Marketer</option>
      <option>Content Marketing Specialist</option>
    </optgroup>

    <optgroup label="Design & Creative">
      <option>Graphic Designer</option>
      <option>UI/UX Designer</option>
      <option>Product Designer</option>
      <option>Web Designer</option>
      <option>Creative Designer</option>
      <option>Brand Designer</option>
      <option>Illustrator</option>
    </optgroup>

    <optgroup label="Media & Production">
      <option>Video Editor</option>
      <option>Senior Video Editor</option>
      <option>Videographer</option>
      <option>Photographer</option>
      <option>Content Creator</option>
      <option>Motion Graphics Designer</option>
      <option>Animator</option>
      <option>Content Writer</option>
      <option>Copywriter</option>
    </optgroup>

    <optgroup label="Client Servicing & Business">
      <option>Client Servicing Executive</option>
      <option>Account Manager</option>
      <option>Business Development Executive</option>
      <option>Sales Executive</option>
      <option>Customer Success Executive</option>
      <option>Customer Support Executive</option>
      <option>Project Coordinator</option>
      <option>Project Manager</option>
    </optgroup>

    <optgroup label="HR & Recruitment">
      <option>HR Executive</option>
      <option>HR Manager</option>
      <option>Recruitment Specialist</option>
      <option>Talent Acquisition Specialist</option>
      <option>Technical Recruiter</option>
    </optgroup>

    <optgroup label="Finance & Administration">
      <option>Accountant</option>
      <option>Finance Executive</option>
      <option>Financial Analyst</option>
      <option>Payroll Executive</option>
      <option>Admin Executive</option>
      <option>Operations Executive</option>
    </optgroup>

    <optgroup label="Other">
      <option value="Other / Custom Role">Other / Custom Role</option>
    </optgroup>
  </select>
</label>

{employeeForm.job_title === 'Other / Custom Role' && (
  <label>Enter custom job title *
    <input
      value={employeeForm.custom_job_title}
      onChange={e => setEmployeeForm(old => ({
        ...old,
        custom_job_title: e.target.value
      }))}
      placeholder="Enter employee designation"
    />
  </label>
)}


  <label>Employment type
    <select value={employeeForm.employment_type} onChange={e => setEmployeeForm(old => ({ ...old, employment_type: e.target.value }))}>
      <option value="full_time">Full time</option>
      <option value="part_time">Part time</option>
      <option value="contract">Contract</option>
      <option value="intern">Intern</option>
    </select>
  </label>

  <label>Employment status
    <select value={employeeForm.employment_status} onChange={e => setEmployeeForm(old => ({ ...old, employment_status: e.target.value }))}>
      <option value="active">Active</option>
      <option value="on_leave">On leave</option>
      <option value="resigned">Resigned</option>
      <option value="terminated">Terminated</option>
    </select>
  </label>

  <label>Joining date
    <input type="date" value={employeeForm.joining_date} onChange={e => setEmployeeForm(old => ({ ...old, joining_date: e.target.value }))} />
  </label>

  <label>Gender
    <select value={employeeForm.gender} onChange={e => setEmployeeForm(old => ({ ...old, gender: e.target.value }))}>
      <option value="">Not specified</option>
      <option value="Male">Male</option>
      <option value="Female">Female</option>
      <option value="Other">Other</option>
    </select>
  </label>

  <label>Work location
    <input value={employeeForm.work_location} onChange={e => setEmployeeForm(old => ({ ...old, work_location: e.target.value }))} placeholder="e.g. Mumbai" />
  </label>

  <label>Leaving date
    <input type="date" value={employeeForm.leaving_date} onChange={e => setEmployeeForm(old => ({ ...old, leaving_date: e.target.value }))} />
  </label>

  <label>PAN
    <input value={employeeForm.pan_number} onChange={e => setEmployeeForm(old => ({ ...old, pan_number: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10) }))} placeholder="ABCDE1234F" maxLength={10} />
  </label>

  <label>UAN
    <input value={employeeForm.uan_number} onChange={e => setEmployeeForm(old => ({ ...old, uan_number: e.target.value.replace(/[^0-9]/g, '').slice(0, 12) }))} placeholder="12-digit UAN" maxLength={12} />
  </label>

  <label>ESIC number
    <input value={employeeForm.esic_number} onChange={e => setEmployeeForm(old => ({ ...old, esic_number: e.target.value.replace(/[^0-9]/g, '').slice(0, 17) }))} placeholder="ESIC insurance number" maxLength={17} />
  </label>

  <div className="full-form-field employee-form-section">
    <h4>Bank account details</h4>
    <p>Saved on the employee profile and auto-filled into payroll runs.</p>
  </div>

  <label>Account holder name
    <input value={employeeForm.bank_account_holder_name} onChange={e => setEmployeeForm(old => ({ ...old, bank_account_holder_name: e.target.value }))} placeholder="Name as printed on the bank account" maxLength={150} />
  </label>

  <label>Bank name
    <input value={employeeForm.bank_name} onChange={e => setEmployeeForm(old => ({ ...old, bank_name: e.target.value }))} placeholder="e.g. HDFC Bank" maxLength={150} />
  </label>

  <label>Account number
    <input value={employeeForm.bank_account_number} onChange={e => setEmployeeForm(old => ({ ...old, bank_account_number: e.target.value.replace(/[^0-9]/g, '').slice(0, 34) }))} placeholder="6 to 34 digits" maxLength={34} />
  </label>

  <label>IFSC code
    <input value={employeeForm.bank_ifsc_code} onChange={e => {
      const value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 11);
      setEmployeeForm(old => ({ ...old, bank_ifsc_code: value }));
      runIfscLookup('employee', value);
    }} placeholder="e.g. HDFC0000123" maxLength={11} />
    {ifscStatus.employee.message && (
      <small className="field-hint">{ifscStatus.employee.message}</small>
    )}
  </label>

  <label>Branch
    <input value={employeeForm.bank_branch} onChange={e => setEmployeeForm(old => ({ ...old, bank_branch: e.target.value }))} placeholder="e.g. Malad East" maxLength={150} />
  </label>
</div>

<div className="modal-actions">
  <button className="btn btn-outline" onClick={() => setModal('')}>Cancel</button>
  <button className="btn btn-primary" onClick={saveEmployee}>
    <CheckCircle2 size={15}/> Save employee
  </button>
</div></>:isResumePreview?<>
<div className="resume-large"><FileText size={42}/><h3>{selectedCandidate.name}</h3><p>{selectedCandidate.role} · {selectedCandidate.experience} · {selectedCandidate.ctc} expected</p><p>Source: {selectedCandidate.source} · Stage: {selectedCandidate.status}</p><p>Core skills: {selectedCandidate.skills}</p>{(() => {
  const pdfResumes = (resumeRecords || []).filter(resume => resume.mime_type === 'application/pdf');
  const latestResume = pdfResumes.find(resume => resume.is_current) || pdfResumes[0];

  if (latestResume) {
    return (
      <div className="resume-open-row">
        <button type="button" className="btn btn-primary" onClick={() => handleResumePreview(latestResume)}>
          <Eye size={15}/> Open resume PDF in new tab
        </button>
        <small>Opens the full PDF in a new browser tab.</small>
      </div>
    );
  }

  if (selectedCandidate.resumeUrl && (selectedCandidate.resumeType === 'application/pdf' || selectedCandidate.resumeName?.toLowerCase().endsWith('.pdf'))) {
    return (
      <div className="resume-open-row">
        <a className="btn btn-primary download-link" href={selectedCandidate.resumeUrl} target="_blank" rel="noreferrer">
          <Eye size={15}/> Open resume PDF in new tab
        </a>
        <small>Opens the full PDF in a new browser tab.</small>
      </div>
    );
  }

  if (selectedCandidate.resumeName) {
    return <p>Attached file: <b>{selectedCandidate.resumeName}</b>. PDF resumes open in a new tab; DOC/DOCX files can be downloaded from the preview panel.</p>;
  }

  return <p className="muted">No actual resume file is attached to this sample record.</p>;
})()}</div><div className="modal-actions">
  <button
    className="btn btn-outline"
    onClick={() => {
      setCandidateForm({
        name: selectedCandidate.name || '',
        role: selectedCandidate.role || '',
        experience: selectedCandidate.experience || '',
        ctc: selectedCandidate.ctc || '',
        email: selectedCandidate.email || '',
        phone: selectedCandidate.phone || '',
        skills: selectedCandidate.skills || '',
        source: selectedCandidate.source || 'LinkedIn',
        status: selectedCandidate.status || 'New',
      });
      setUploadedResume(null);
      setModal('Edit candidate');
    }}
  >
    Edit candidate
  </button>

  <button className="btn btn-outline" onClick={() => setModal('')}>
    Close preview
  </button>

  {selectedCandidate.resumeUrl && (
    <a
      className="btn btn-primary download-link"
      href={selectedCandidate.resumeUrl}
      download={selectedCandidate.resumeName || 'resume'}
    >
      <Download size={15}/> Download file
    </a>
  )}
</div></>:(modal==='Add project'||modal==='Edit project')?<>
<div className="form-grid candidate-form-grid">
<label>Project name *<input value={projectForm.project_name} onChange={e=>setProjectForm(old=>({...old,project_name:e.target.value}))} placeholder="Enter project name"/></label>
<label>Priority<select value={projectForm.priority} onChange={e=>setProjectForm(old=>({...old,priority:e.target.value}))}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="urgent">Urgent</option></select></label>
<label>Start date<input type="date" value={projectForm.start_date} onChange={e=>setProjectForm(old=>({...old,start_date:e.target.value}))}/></label>
<label>Due date<input type="date" value={projectForm.due_date} onChange={e=>setProjectForm(old=>({...old,due_date:e.target.value}))}/></label>
<label>Status<select value={projectForm.status} onChange={e=>setProjectForm(old=>({...old,status:e.target.value}))}><option value="planning">Planning</option><option value="in_progress">In progress</option><option value="on_hold">On hold</option><option value="completed">Completed</option></select></label>
<label className="full-form-field">Description<textarea value={projectForm.description} onChange={e=>setProjectForm(old=>({...old,description:e.target.value}))} placeholder="Project details"/></label>
</div>
<div className="modal-actions"><button className="btn btn-outline" onClick={()=>setModal('')}>Cancel</button><button className="btn btn-primary" onClick={saveProject}><CheckCircle2 size={15}/> {editingProjectId ? 'Update project' : 'Save project'}</button></div>
</>:modal==='Add task'?<>
<div className="form-grid candidate-form-grid">
<label>Project *<select value={taskForm.project_id} onChange={e=>setTaskForm(old=>({...old,project_id:e.target.value}))}><option value="">Select project</option>{projectRecords.map(p=><option key={p.project_id} value={p.project_id}>{p.project_name}</option>)}</select></label>
<label>Task title *<input value={taskForm.title} onChange={e=>setTaskForm(old=>({...old,title:e.target.value}))} placeholder="e.g. Landing page redesign"/></label>
<label>Workstream<input value={taskForm.workstream} onChange={e=>setTaskForm(old=>({...old,workstream:e.target.value}))} placeholder="Design, SEO, Meta Ads"/></label>
<label>Priority<select value={taskForm.priority} onChange={e=>setTaskForm(old=>({...old,priority:e.target.value}))}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="urgent">Urgent</option></select></label>
<label>Due date<input type="date" value={taskForm.due_date} onChange={e=>setTaskForm(old=>({...old,due_date:e.target.value}))}/></label>
<label className="full-form-field">Description<textarea value={taskForm.description} onChange={e=>setTaskForm(old=>({...old,description:e.target.value}))} placeholder="Task details and acceptance criteria"/></label>
</div>
{projectRecords.length===0&&<p className="helper-note">Create a project first before adding tasks.</p>}
<div className="modal-actions"><button className="btn btn-outline" onClick={()=>setModal('')}>Cancel</button><button className="btn btn-primary" disabled={taskSaving||projectRecords.length===0} onClick={saveTask}><CheckCircle2 size={15}/> {taskSaving?'Saving...':'Save task'}</button></div></>:(modal==='Add campaign'||modal==='Edit campaign')?<>
<div className="form-grid candidate-form-grid">
<label>Campaign name *<input value={campaignForm.campaign_name} onChange={e=>setCampaignForm(old=>({...old,campaign_name:e.target.value}))} placeholder="Enter campaign name"/></label>
<label>Campaign type<input value={campaignForm.campaign_type} onChange={e=>setCampaignForm(old=>({...old,campaign_type:e.target.value}))} placeholder="Social media, Ads, Influencer"/></label>
<label>Project<select value={campaignForm.project_id} onChange={e=>setCampaignForm(old=>({...old,project_id:e.target.value}))}><option value="">No linked project</option>{projectRecords.map(p=><option key={p.project_id} value={p.project_id}>{p.project_name}</option>)}</select></label>
<label>Client<select value={campaignForm.client_id} onChange={e=>setCampaignForm(old=>({...old,client_id:e.target.value}))}><option value="">No linked client</option>{clientRecords.map(c=><option key={c.client_id} value={c.client_id}>{c.client_name}</option>)}</select></label>
<label>Budget amount<input type="number" min="0" value={campaignForm.budget_amount} onChange={e=>setCampaignForm(old=>({...old,budget_amount:e.target.value}))} placeholder="0"/></label>
<label>Currency<select value={campaignForm.currency} onChange={e=>setCampaignForm(old=>({...old,currency:e.target.value}))}><option value="INR">INR</option><option value="USD">USD</option><option value="EUR">EUR</option><option value="GBP">GBP</option></select></label>
<label>Start date<input type="date" value={campaignForm.start_date} onChange={e=>setCampaignForm(old=>({...old,start_date:e.target.value}))}/></label>
<label>End date<input type="date" value={campaignForm.end_date} onChange={e=>setCampaignForm(old=>({...old,end_date:e.target.value}))}/></label>
<label>Status<select value={campaignForm.status} onChange={e=>setCampaignForm(old=>({...old,status:e.target.value}))}><option value="planning">Planning</option><option value="active">Active</option><option value="paused">Paused</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select></label>
<label className="full-form-field">Description<textarea value={campaignForm.description} onChange={e=>setCampaignForm(old=>({...old,description:e.target.value}))} placeholder="Campaign objectives and details"/></label>
</div>
<div className="modal-actions"><button className="btn btn-outline" onClick={()=>setModal('')}>Cancel</button><button className="btn btn-primary" onClick={saveCampaign}><CheckCircle2 size={15}/> {editingCampaignId ? 'Update campaign' : 'Save campaign'}</button></div>
</>:isCalendarModal?<>
  <div className="form-grid candidate-form-grid">
    <label>Event title *
      <input value={calendarForm.title} onChange={e => setCalendarForm(old => ({...old, title: e.target.value}))} placeholder="e.g. Instagram product launch"/>
    </label>
    <label>Content type
      <select value={calendarForm.content_type} onChange={e => setCalendarForm(old => ({...old, content_type: e.target.value}))}>
        <option>Post</option><option>Reel</option><option>Story</option><option>Blog</option><option>Video</option><option>Product Shoot</option><option>Meeting</option><option>Other</option>
      </select>
    </label>
    <label>Platform
      <select value={calendarForm.platform} onChange={e => setCalendarForm(old => ({...old, platform: e.target.value}))}>
        <option value="">Select platform</option><option>Instagram</option><option>Facebook</option><option>LinkedIn</option><option>YouTube</option><option>Website</option><option>Other</option>
      </select>
    </label>
    <label>Scheduled date & time *
      <input type="datetime-local" value={calendarForm.scheduled_at} onChange={e => setCalendarForm(old => ({...old, scheduled_at: e.target.value}))}/>
    </label>
    <label>Status
      <select value={calendarForm.status} onChange={e => setCalendarForm(old => ({...old, status: e.target.value}))}>
        <option value="planned">Planned</option><option value="in_progress">In progress</option><option value="review">Review</option><option value="published">Published</option><option value="cancelled">Cancelled</option>
      </select>
    </label>
    <label>Location
      <input value={calendarForm.location} onChange={e => setCalendarForm(old => ({...old, location: e.target.value}))} placeholder="Shoot location or venue"/>
    </label>
    <label>Client
      <select value={calendarForm.client_id} onChange={e => setCalendarForm(old => ({...old, client_id: e.target.value}))}>
        <option value="">No linked client</option>
        {clientRecords.map(client => <option key={client.client_id} value={client.client_id}>{client.client_name}</option>)}
      </select>
    </label>
    <label>Project
      <select value={calendarForm.project_id} onChange={e => setCalendarForm(old => ({...old, project_id: e.target.value}))}>
        <option value="">No linked project</option>
        {projectRecords.map(project => <option key={project.project_id} value={project.project_id}>{project.project_name}</option>)}
      </select>
    </label>
    <label className="full-form-field">Description
      <textarea value={calendarForm.description} onChange={e => setCalendarForm(old => ({...old, description: e.target.value}))} placeholder="Event details, brief or deliverables"/>
    </label>
  </div>
  <div className="modal-actions">
    <button className="btn btn-outline" onClick={() => setModal('')}>Cancel</button>
    <button className="btn btn-primary" onClick={saveCalendarEvent}><CheckCircle2 size={15}/> {editingCalendarId ? 'Update event' : 'Save event'}</button>
  </div>

</>:isCandidateModal?<><div className="form-grid candidate-form-grid">
<label>Full name *<input value={candidateForm.name} onChange={e=>updateCandidateField('name',e.target.value)} placeholder="e.g. Ayesha Khan" autoFocus/></label><label>Role / position *<input value={candidateForm.role} onChange={e=>updateCandidateField('role',e.target.value)} placeholder="e.g. Graphic Designer"/></label><label>Experience<input value={candidateForm.experience} onChange={e=>updateCandidateField('experience',e.target.value)} placeholder="e.g. 3 years"/></label><label>Expected CTC<input value={candidateForm.ctc} onChange={e=>updateCandidateField('ctc',e.target.value)} placeholder="e.g. 4.5 LPA"/></label><label>Email<input type="email" value={candidateForm.email} onChange={e=>updateCandidateField('email',e.target.value)} placeholder="candidate@example.com"/></label><label>Phone<input value={candidateForm.phone} onChange={e=>updateCandidateField('phone',e.target.value)} placeholder="+91 98765 43210"/></label><label>Source platform<select value={candidateForm.source} onChange={e=>updateCandidateField('source',e.target.value)}><option>WorkIndia</option><option>Indeed</option><option>LinkedIn</option><option>Hirect</option><option>Direct Application</option><option>Referral</option></select></label><label>Hiring stage<select value={candidateForm.status} onChange={e=>updateCandidateField('status',e.target.value)}>{['New','Shortlisted','Interview','Trial Task','Offer','Hired','Rejected'].map(x=><option key={x}>{x}</option>)}</select></label><label className="full-form-field">Core skills<input value={candidateForm.skills} onChange={e=>updateCandidateField('skills',e.target.value)} placeholder="Photoshop, Figma, Illustrator"/></label></div><div className="upload-zone"><Upload size={25}/><b>{uploadedResume?uploadedResume.file.name:'Attach a resume (optional for Add candidate)'}</b><small>PDF, DOC or DOCX · File stays in this browser session; it is not sent to a server.</small><input type="file" accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={onResumePick}/>{uploadedResume&&<><span className="file-selected-note"><CheckCircle2 size={14}/> Selected · {(uploadedResume.file.size/1024).toFixed(0)} KB</span>{(uploadedResume.type==='application/pdf'||uploadedResume.file.name.toLowerCase().endsWith('.pdf'))?<iframe title="Selected resume preview" src={uploadedResume.url} className="resume-upload-pdf"/>:<small>Browser preview is available for PDFs only. The DOC/DOCX file will be attached by filename.</small>}</>}</div><p className="helper-note"><CircleAlert size={15}/> Candidate details are saved in React state for this session only. Resume text is not automatically parsed and files are not uploaded to a server.</p><div className="modal-actions"><button className="btn btn-outline" onClick={()=>setModal('')}>Cancel</button><button className="btn btn-primary" onClick={saveCandidate}><CheckCircle2 size={15}/> Save candidate</button></div></>:<><div className="form-grid"><label>Full name / title<input placeholder={modal==='Add task'?'e.g. Landing page redesign':'Enter name or title'}/></label>
<label>Role / category
  <select defaultValue="">
    <option value="">Select a role</option>

    <optgroup label="Data Science & Analytics">
      <option>Data Analyst</option>
      <option>Senior Data Analyst</option>
      <option>Business Analyst</option>
      <option>Data Scientist</option>
      <option>Data Engineer</option>
      <option>Machine Learning Engineer</option>
      <option>AI Engineer</option>
      <option>BI Developer</option>
      <option>Power BI Developer</option>
      <option>SQL Developer</option>
      <option>Data Analytics Intern</option>
    </optgroup>

    <optgroup label="Software & Technology">
      <option>Software Engineer</option>
      <option>Full Stack Developer</option>
      <option>Frontend Developer</option>
      <option>Backend Developer</option>
      <option>Python Developer</option>
      <option>Java Developer</option>
      <option>JavaScript Developer</option>
      <option>Django Developer</option>
      <option>React Developer</option>
      <option>Node.js Developer</option>
      <option>PHP Developer</option>
      <option>Laravel Developer</option>
      <option>Angular Developer</option>
      <option>Web Developer</option>
      <option>Mobile App Developer</option>
      <option>Android Developer</option>
      <option>iOS Developer</option>
      <option>QA Engineer</option>
      <option>Automation Tester</option>
      <option>DevOps Engineer</option>
      <option>Cloud Engineer</option>
      <option>Cybersecurity Analyst</option>
      <option>Technical Support Engineer</option>
    </optgroup>

    <optgroup label="Digital Marketing">
      <option>Digital Marketing Specialist</option>
      <option>Digital Marketing Executive</option>
      <option>SEO Specialist</option>
      <option>SEO Executive</option>
      <option>Social Media Manager</option>
      <option>Social Media Executive</option>
      <option>Meta Ads Specialist</option>
      <option>Google Ads Specialist</option>
      <option>Performance Marketer</option>
      <option>Digital Marketing Manager</option>
      <option>Email Marketing Specialist</option>
      <option>Affiliate Marketing Specialist</option>
      <option>Marketing Strategist</option>
    </optgroup>

    <optgroup label="Design & Creative">
      <option>Graphic Designer</option>
      <option>Senior Graphic Designer</option>
      <option>UI/UX Designer</option>
      <option>Product Designer</option>
      <option>Web Designer</option>
      <option>Creative Designer</option>
      <option>Brand Designer</option>
      <option>Illustrator</option>
      <option>Presentation Designer</option>
      <option>Motion Graphics Designer</option>
      <option>3D Designer</option>
    </optgroup>

    <optgroup label="Media & Production">
      <option>Video Editor</option>
      <option>Senior Video Editor</option>
      <option>Video Producer</option>
      <option>Videographer</option>
      <option>Photographer</option>
      <option>Content Creator</option>
      <option>Reels Editor</option>
      <option>YouTube Video Editor</option>
      <option>Motion Graphics Artist</option>
      <option>Animator</option>
      <option>Audio Editor</option>
      <option>Content Writer</option>
      <option>Copywriter</option>
      <option>Script Writer</option>
    </optgroup>

    <optgroup label="Client Servicing & Business">
      <option>Client Servicing</option>
      <option>Client Servicing Executive</option>
      <option>Account Manager</option>
      <option>Key Account Manager</option>
      <option>Business Development Executive</option>
      <option>Business Development Manager</option>
      <option>Sales Executive</option>
      <option>Sales Manager</option>
      <option>Customer Success Executive</option>
      <option>Customer Support Executive</option>
      <option>Project Coordinator</option>
      <option>Project Manager</option>
    </optgroup>

    <optgroup label="HR & Recruitment">
      <option>HR Executive</option>
      <option>HR Manager</option>
      <option>Recruitment Specialist</option>
      <option>Talent Acquisition Specialist</option>
      <option>Technical Recruiter</option>
      <option>HR Intern</option>
    </optgroup>

    <optgroup label="Finance & Administration">
      <option>Accountant</option>
      <option>Finance Executive</option>
      <option>Financial Analyst</option>
      <option>Payroll Executive</option>
      <option>Admin Executive</option>
      <option>Operations Executive</option>
      <option>Office Administrator</option>
    </optgroup>

    <optgroup label="Other">
      <option>Intern</option>
      <option>Freelancer</option>
      <option>Consultant</option>
      <option>Other / Custom Role</option>
    </optgroup>
  </select>
</label><label>Email / owner<input placeholder="name@example.com"/></label><label>Source / status<select><option>Select source or status</option><option>WorkIndia</option><option>Indeed</option><option>LinkedIn</option><option>Hirect</option></select></label></div><div className="modal-actions"><button className="btn btn-outline" onClick={()=>setModal('')}>Cancel</button><button className="btn btn-primary" onClick={()=>{setModal('');toast('Form interaction demonstrated. Persistent saving is not connected yet.')}}>Save demo</button></div></>}</div></div>;
  };


 const pageMap={'Dashboard':Dashboard(),'Clients & Retainers':Clients(),'Projects & Campaigns':Projects(),'Content Calendar':Calendar(),'Employees':People(),'Payroll':Payroll(),'Attendance & Leave':Attendance(),'Recruitment & Resumes':Recruitment(),'Influencers':<InfluencersModule authToken={authToken} toast={toast} records={influencerRecords} setRecords={setInfluencerRecords}/>,'Reports & Analytics':<Reports clientRecords={clientRecords} employeeRecords={employeeRecords} candidateRecords={candidateRecords} candidateDataLoaded={candidateDataLoaded} projectRecords={projectRecords} campaignRecords={campaignRecords} calendarEvents={calendarEvents} attendanceRecords={attendanceRecords} influencerRecords={influencerRecords} retainerRecords={retainerRecords} tasksState={tasksState}/>,
  'Settings':<SettingsPage authToken={authToken} authUser={authUser} toast={toast} onLogout={handleLogout}/>,...(isOwnerUser?{'Owner Console':<OwnerConsole authToken={authToken} authUser={authUser} toast={toast}/>}:{})};
 if (!authToken || !authUser) {
   return <Login onLogin={handleLogin} loading={authLoading} error={authError} />;
 }

 return <div className="app-shell">{Sidebar()}<main className="main-area">{Header()}<div className="page-content">{pageMap[active]||<Dashboard/>}<footer className="footer"><span>© 2026 Brandorra Digital · Internal operations dashboard</span><span>Internal use</span></footer></div></main>{mobileOpen&&<button className="scrim" onClick={()=>setMobileOpen(false)} aria-label="Close navigation"/>}{modal&&AddModal()}{notice&&<div className="toast"><CheckCircle2 size={17}/>{notice}</div>}</div>
};

createRoot(document.getElementById('root')).render(<App/>);







