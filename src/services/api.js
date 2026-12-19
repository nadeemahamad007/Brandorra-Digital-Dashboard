const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';

async function apiRequest(path, options = {}) {

  const { token, ...fetchOptions } = options;

  const isFormData = fetchOptions.body instanceof FormData;

  const response = await fetch(`${API_BASE_URL}${path}`, {

    ...fetchOptions,

    headers: {

      ...(!isFormData ? { 'Content-Type': 'application/json' } : {}),

      ...(token ? { Authorization: `Bearer ${token}` } : {}),

      ...fetchOptions.headers,

    },

  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {

    throw new Error(data.error || data.message || `Request failed (${response.status})`);

  }

  return data;

}

async function apiBlobRequest(path, token) {

  const response = await fetch(`${API_BASE_URL}${path}`, {

    headers: token ? { Authorization: `Bearer ${token}` } : {},

  });

  if (!response.ok) {

    const data = await response.json().catch(() => ({}));

    throw new Error(data.error || data.message || `Request failed (${response.status})`);

  }

  return response.blob();

}

export async function login(email, password) {

  return apiRequest('/api/auth/login', {

    method: 'POST',

    body: JSON.stringify({ email, password }),

  });

}

export async function getProfile(token) {

  return apiRequest('/api/auth/me', { token });

}

export { API_BASE_URL };

export async function getClients(token) {

  return apiRequest('/api/clients', { token });

}

export async function getClient(token, id) {

  return apiRequest(`/api/clients/${id}`, { token });

}

export async function createClient(token, clientData) {

  return apiRequest('/api/clients', {

    method: 'POST',

    token,

    body: JSON.stringify(clientData),

  });

}

export async function updateClient(token, id, clientData) {

  return apiRequest(`/api/clients/${id}`, {

    method: 'PATCH',

    token,

    body: JSON.stringify(clientData),

  });

}

export async function deleteClient(token, id) {

  return apiRequest(`/api/clients/${id}`, {

    method: 'DELETE',

    token,

  });

}

export async function getRetainers(token, params = {}) {

  const search = new URLSearchParams();

  if (params.includeArchived) search.set('include_archived', '1');

  const query = search.toString();

  return apiRequest(`/api/retainers${query ? `?${query}` : ''}`, { token });

}

export async function createRetainer(token, retainerData) {

  return apiRequest('/api/retainers', {

    method: 'POST',

    token,

    body: JSON.stringify(retainerData),

  });

}

export async function updateRetainer(token, id, retainerData) {

  return apiRequest(`/api/retainers/${id}`, {

    method: 'PATCH',

    token,

    body: JSON.stringify(retainerData),

  });

}

export async function deleteRetainer(token, id) {

  return apiRequest(`/api/retainers/${id}`, {

    method: 'DELETE',

    token,

  });

}

export async function getEmployees(token, params = {}) {

  const query = new URLSearchParams(params).toString();

  return apiRequest(`/api/employees${query ? `?${query}` : ''}`, { token });

}

export async function createEmployee(token, employeeData) {

  return apiRequest('/api/employees', {

    method: 'POST',

    token,

    body: JSON.stringify(employeeData),

  });

}

export async function updateEmployee(token, id, employeeData) {

  return apiRequest(`/api/employees/${id}`, {

    method: 'PATCH',

    token,

    body: JSON.stringify(employeeData),

  });

}

export async function deleteEmployee(token, id) {

  return apiRequest(`/api/employees/${id}`, {

    method: 'DELETE',

    token,

  });

}

export async function offboardEmployee(token, id, employment_status, reason = '') {

  return apiRequest(`/api/employees/${id}/offboard`, {

    method: 'POST',

    token,

    body: JSON.stringify({

      employment_status,

      reason,

    }),

  });

}

export async function resetEmployeePassword(token, id) {

  return apiRequest(`/api/employees/${id}/reset-password`, {

    method: 'POST',

    token,

  });

}

export async function getDepartments(token) {

  return apiRequest('/api/departments', { token });

}

export async function getCandidates(token, params = {}) {

  const query = new URLSearchParams(params).toString();

  return apiRequest(`/api/candidates${query ? `?${query}` : ''}`, { token });

}

export async function getCandidate(token, id) {

  return apiRequest(`/api/candidates/${id}`, { token });

}

export async function createCandidate(token, candidateData) {

  return apiRequest('/api/candidates', {

    method: 'POST',

    token,

    body: JSON.stringify(candidateData),

  });

}

export async function updateCandidate(token, id, candidateData) {

  return apiRequest(`/api/candidates/${id}`, {

    method: 'PATCH',

    token,

    body: JSON.stringify(candidateData),

  });

}

export async function deleteCandidate(token, id) {

  return apiRequest(`/api/candidates/${id}`, {

    method: 'DELETE',

    token,

  });

}

export async function getArchivedCandidates(token) {

  return apiRequest('/api/candidates/archived', { token });

}

export async function restoreCandidate(token, id) {

  return apiRequest(`/api/candidates/${id}/restore`, {

    method: 'POST',

    token,

  });

}

export async function getCandidateResumes(token, candidateId) {

  return apiRequest(`/api/candidates/${candidateId}/resumes`, { token });

}

export async function uploadCandidateResume(token, candidateId, file) {

  const formData = new FormData();

  formData.append('resume', file);

  return apiRequest(`/api/candidates/${candidateId}/resumes`, {

    method: 'POST',

    token,

    body: formData,

  });

}

export async function getResumePreview(token, resumeId) {

  return apiBlobRequest(`/api/resumes/${resumeId}/preview`, token);

}

export async function downloadResume(token, resumeId) {

  return apiBlobRequest(`/api/resumes/${resumeId}/download`, token);

}

export async function getResumeTrash(token) {

  return apiRequest('/api/resumes/trash', { token });

}

export async function deleteResume(token, resumeId) {

  return apiRequest(`/api/resumes/${resumeId}`, {

    method: 'DELETE',

    token,

  });

}

export async function restoreResume(token, resumeId) {

  return apiRequest(`/api/resumes/${resumeId}/restore`, {

    method: 'POST',

    token,

  });

}

// Projects API

export async function getProjects(token, params = {}) {

  const query = new URLSearchParams(params).toString();

  return apiRequest(`/api/projects${query ? `?${query}` : ''}`, { token });

}

export async function getProject(token, id) {

  return apiRequest(`/api/projects/${id}`, { token });

}

export async function createProject(token, projectData) {

  return apiRequest('/api/projects', {

    method: 'POST',

    token,

    body: JSON.stringify(projectData),

  });

}

export async function updateProject(token, id, projectData) {

  return apiRequest(`/api/projects/${id}`, {

    method: 'PATCH',

    token,

    body: JSON.stringify(projectData),

  });

}

export async function deleteProject(token, id) {

  return apiRequest(`/api/projects/${id}`, {

    method: 'DELETE',

    token,

  });

}

// Project Tasks API

export async function getTasks(token, params = {}) {

  const query = new URLSearchParams(params).toString();

  return apiRequest(`/api/tasks${query ? `?${query}` : ''}`, { token });

}

export async function getTask(token, id) {

  return apiRequest(`/api/tasks/${id}`, { token });

}

export async function createProjectTask(token, projectId, taskData) {

  return apiRequest(`/api/projects/${projectId}/tasks`, {

    method: 'POST',

    token,

    body: JSON.stringify(taskData),

  });

}

export async function updateTask(token, id, taskData) {

  return apiRequest(`/api/tasks/${id}`, {

    method: 'PATCH',

    token,

    body: JSON.stringify(taskData),

  });

}

export async function deleteTask(token, id) {

  return apiRequest(`/api/tasks/${id}`, {

    method: 'DELETE',

    token,

  });

}

// Campaigns API

export async function getCampaigns(token, params = {}) {

  const query = new URLSearchParams(params).toString();

  return apiRequest(`/api/campaigns${query ? `?${query}` : ''}`, { token });

}

export async function getCampaign(token, id) {

  return apiRequest(`/api/campaigns/${id}`, { token });

}

export async function createCampaign(token, campaignData) {

  return apiRequest('/api/campaigns', {

    method: 'POST',

    token,

    body: JSON.stringify(campaignData),

  });

}

export async function updateCampaign(token, id, campaignData) {

  return apiRequest(`/api/campaigns/${id}`, {

    method: 'PATCH',

    token,

    body: JSON.stringify(campaignData),

  });

}

export async function deleteCampaign(token, id) {

  return apiRequest(`/api/campaigns/${id}`, {

    method: 'DELETE',

    token,

  });

}

// Content Calendar API

export async function getContentCalendarEvents(token, params = {}) {

  const query = new URLSearchParams(params).toString();

  return apiRequest(`/api/content-calendar${query ? `?${query}` : ''}`, { token });

}

export async function getContentCalendarEvent(token, id) {

  return apiRequest(`/api/content-calendar/${id}`, { token });

}

export async function createContentCalendarEvent(token, eventData) {

  return apiRequest('/api/content-calendar', {

    method: 'POST',

    token,

    body: JSON.stringify(eventData),

  });

}

export async function updateContentCalendarEvent(token, id, eventData) {

  return apiRequest(`/api/content-calendar/${id}`, {

    method: 'PATCH',

    token,

    body: JSON.stringify(eventData),

  });

}

export async function deleteContentCalendarEvent(token, id) {

  return apiRequest(`/api/content-calendar/${id}`, {

    method: 'DELETE',

    token,

  });

}

// Attendance API

export async function getAttendanceRecords(token, params = {}) {

  const query = new URLSearchParams(params).toString();

  return apiRequest(`/api/attendance${query ? `?${query}` : ''}`, { token });

}

export async function checkInAttendance(token) {

  return apiRequest('/api/attendance/check-in', { method: 'POST', token });

}

export async function checkOutAttendance(token) {

  return apiRequest('/api/attendance/check-out', { method: 'POST', token });

}

// Leave API

export async function getLeaveRequests(token, params = {}) {

  const query = new URLSearchParams(params).toString();

  return apiRequest(`/api/leave${query ? `?${query}` : ''}`, { token });

}

export async function createLeaveRequest(token, leaveData) {

  return apiRequest('/api/leave', {

    method: 'POST',

    token,

    body: JSON.stringify(leaveData),

  });

}

export async function reviewLeaveRequest(token, id, decision, reviewer_comments = '') {

  return apiRequest(`/api/leave/${id}/review`, {

    method: 'PATCH',

    token,

    body: JSON.stringify({ decision, reviewer_comments }),

  });

}

export async function cancelLeaveRequest(token, id) {

  return apiRequest(`/api/leave/${id}/cancel`, {

    method: 'PATCH',

    token,

  });

}

// Influencer management

export async function getInfluencers(token, params = {}) {

  const query = new URLSearchParams(params).toString();

  return apiRequest(`/api/influencers${query ? `?${query}` : ''}`, { token });

}

export async function getInfluencer(token, id) {

  return apiRequest(`/api/influencers/${id}`, { token });

}

export async function createInfluencer(token, influencerData) {

  return apiRequest('/api/influencers', {

    method: 'POST',

    token,

    body: JSON.stringify(influencerData),

  });

}

export async function updateInfluencer(token, id, influencerData) {

  return apiRequest(`/api/influencers/${id}`, {

    method: 'PATCH',

    token,

    body: JSON.stringify(influencerData),

  });

}

export async function deleteInfluencer(token, id) {

  return apiRequest(`/api/influencers/${id}`, {

    method: 'DELETE',

    token,

  });

}

export async function getInfluencerSummary(token) {

  return apiRequest('/api/influencers/summary', { token });

}

export async function previewInfluencerImport(token, payload) {

  return apiRequest('/api/influencers/import/preview', {

    method: 'POST',

    token,

    body: JSON.stringify(payload),

  });

}

export async function commitInfluencerImport(token, payload) {

  return apiRequest('/api/influencers/import/commit', {

    method: 'POST',

    token,

    body: JSON.stringify(payload),

  });

}

export async function getInfluencerImportHistory(token, params = {}) {

  const query = new URLSearchParams(params).toString();

  return apiRequest(`/api/influencers/import/history${query ? `?${query}` : ''}`, { token });

}

export async function exportInfluencers(token) {

  return apiRequest('/api/influencers/export', { token });

}

export async function getOwners(token) {

  return apiRequest('/api/owners', { token });

}

export async function createOwner(token, ownerData) {

  return apiRequest('/api/owners', {

    method: 'POST',

    token,

    body: JSON.stringify(ownerData),

  });

}

export async function promoteOwner(token, id) {

  return apiRequest(`/api/users/${id}/promote-owner`, {

    method: 'POST',

    token,

  });

}

export async function deleteOwner(token, id) {

  return apiRequest(`/api/owners/${id}`, {

    method: 'DELETE',

    token,

  });

}

export async function changePassword(token, passwordData) {

  return apiRequest('/api/auth/change-password', {

    method: 'POST',

    token,

    body: JSON.stringify(passwordData),

  });

}


// Payroll API
export async function getPayrollRecords(token, params = {}) {
  const query = new URLSearchParams(params).toString();
  return apiRequest(`/api/payroll${query ? `?${query}` : ''}`, { token });
}

export async function getPayrollRecord(token, id) {
  return apiRequest(`/api/payroll/${id}`, { token });
}

export async function createPayrollRecord(token, payrollData) {
  return apiRequest('/api/payroll', {
    method: 'POST',
    token,
    body: JSON.stringify(payrollData),
  });
}

export async function updatePayrollRecord(token, id, payrollData) {
  return apiRequest(`/api/payroll/${id}`, {
    method: 'PATCH',
    token,
    body: JSON.stringify(payrollData),
  });
}

export async function submitPayrollForApproval(token, id) {
  return apiRequest(`/api/payroll/${id}/submit`, {
    method: 'POST',
    token,
  });
}

export async function reviewPayrollRecord(token, id, decision, reviewer_comments = '') {
  return apiRequest(`/api/payroll/${id}/review`, {
    method: 'PATCH',
    token,
    body: JSON.stringify({ decision, reviewer_comments }),
  });
}

export async function markPayrollPaid(token, id, paymentData) {
  return apiRequest(`/api/payroll/${id}/payment`, {
    method: 'PATCH',
    token,
    body: JSON.stringify(paymentData),
  });
}

// Provident Fund settings
export async function getPfPolicy(token) {
  return apiRequest('/api/payroll/pf-policy', { token });
}

export async function updatePfPolicy(token, policyData) {
  return apiRequest('/api/payroll/pf-policy', {
    method: 'PATCH',
    token,
    body: JSON.stringify(policyData),
  });
}

export async function getPfEmployees(token) {
  return apiRequest('/api/payroll/pf-employees', { token });
}

export async function updatePfEmployee(token, employeeId, settings) {
  return apiRequest(`/api/payroll/pf-employees/${employeeId}`, {
    method: 'PATCH',
    token,
    body: JSON.stringify(settings),
  });
}
// Employee salary structures
export async function getSalaryStructures(token, params = {}) {
  const query = new URLSearchParams(params).toString();
  return apiRequest(`/api/payroll/salary-structures${query ? `?${query}` : ''}`, { token });
}

export async function createSalaryStructure(token, salaryData) {
  return apiRequest('/api/payroll/salary-structures', {
    method: 'POST',
    token,
    body: JSON.stringify(salaryData),
  });
}

export async function updateSalaryStructure(token, id, salaryData) {
  return apiRequest(`/api/payroll/salary-structures/${id}`, {
    method: 'PATCH',
    token,
    body: JSON.stringify(salaryData),
  });
}

export async function deleteSalaryStructure(token, id) {
  return apiRequest(`/api/payroll/salary-structures/${id}`, {
    method: 'DELETE',
    token,
  });
}

// In-app notifications
export async function getNotifications(token, limit = 20) {
  return apiRequest(`/api/notifications?limit=${limit}`, { token });
}

export async function markNotificationRead(token, id) {
  return apiRequest(`/api/notifications/${id}/read`, {
    method: 'POST',
    token,
  });
}

export async function markAllNotificationsRead(token) {
  return apiRequest('/api/notifications/read-all', {
    method: 'POST',
    token,
  });
}

// Bank lookup by IFSC (bank name + branch auto-fill).
export async function lookupIfsc(token, code) {
  return apiRequest(`/api/ifsc/${encodeURIComponent(code)}`, { token });
}

// Salary advances
export async function getAdvanceRequests(token, params = {}) {
  const query = new URLSearchParams(params).toString();
  return apiRequest(`/api/payroll/advances${query ? `?${query}` : ''}`, { token });
}

export async function createAdvanceRequest(token, advanceData) {
  return apiRequest('/api/payroll/advances', {
    method: 'POST',
    token,
    body: JSON.stringify(advanceData),
  });
}

export async function reviewAdvanceRequest(token, id, decision, reviewer_comments = '') {
  return apiRequest(`/api/payroll/advances/${id}/review`, {
    method: 'PATCH',
    token,
    body: JSON.stringify({ decision, reviewer_comments }),
  });
}

// Payslips
export async function getMyPayslips(token, params = {}) {
  const query = new URLSearchParams(params).toString();
  return apiRequest(`/api/payroll/my-payslips${query ? `?${query}` : ''}`, { token });
}

export async function downloadPayslip(token, payslipId) {
  return apiBlobRequest(`/api/payroll/payslips/${payslipId}/download`, token);
}

export async function downloadPayrollPayslip(token, payrollId) {
  return apiBlobRequest(`/api/payroll/${payrollId}/payslip`, token);
}


// Owner Console
export async function getOwnerOverview(token) {
  return apiRequest('/api/owner/overview', { token });
}

export async function getOwnerIntegrations(token) {
  return apiRequest('/api/owner/integrations', { token });
}

export async function saveOwnerIntegration(token, provider, data) {
  return apiRequest(`/api/owner/integrations/${provider}`, {
    method: 'PUT',
    token,
    body: JSON.stringify(data),
  });
}

export async function disconnectOwnerIntegration(token, provider) {
  return apiRequest(`/api/owner/integrations/${provider}`, {
    method: 'DELETE',
    token,
  });
}

export async function getOwnerRequisitions(token) {
  return apiRequest('/api/owner/requisitions', { token });
}

export async function createOwnerRequisition(token, data) {
  return apiRequest('/api/owner/requisitions', {
    method: 'POST',
    token,
    body: JSON.stringify(data),
  });
}

export async function updateOwnerRequisition(token, id, data) {
  return apiRequest(`/api/owner/requisitions/${id}`, {
    method: 'PATCH',
    token,
    body: JSON.stringify(data),
  });
}

export async function deleteOwnerRequisition(token, id) {
  return apiRequest(`/api/owner/requisitions/${id}`, {
    method: 'DELETE',
    token,
  });
}

export async function getOwnerWhatsappTemplates(token) {
  return apiRequest('/api/owner/whatsapp/templates', { token });
}

export async function createOwnerWhatsappTemplate(token, data) {
  return apiRequest('/api/owner/whatsapp/templates', {
    method: 'POST',
    token,
    body: JSON.stringify(data),
  });
}

export async function updateOwnerWhatsappTemplate(token, id, data) {
  return apiRequest(`/api/owner/whatsapp/templates/${id}`, {
    method: 'PATCH',
    token,
    body: JSON.stringify(data),
  });
}

export async function deleteOwnerWhatsappTemplate(token, id) {
  return apiRequest(`/api/owner/whatsapp/templates/${id}`, {
    method: 'DELETE',
    token,
  });
}

export async function getOwnerWhatsappBroadcasts(token) {
  return apiRequest('/api/owner/whatsapp/broadcasts', { token });
}

export async function createOwnerWhatsappBroadcast(token, data) {
  return apiRequest('/api/owner/whatsapp/broadcasts', {
    method: 'POST',
    token,
    body: JSON.stringify(data),
  });
}

export async function updateOwnerWhatsappBroadcast(token, id, data) {
  return apiRequest(`/api/owner/whatsapp/broadcasts/${id}`, {
    method: 'PATCH',
    token,
    body: JSON.stringify(data),
  });
}

export async function deleteOwnerWhatsappBroadcast(token, id) {
  return apiRequest(`/api/owner/whatsapp/broadcasts/${id}`, {
    method: 'DELETE',
    token,
  });
}

export async function getOwnerInstagramAssignments(token) {
  return apiRequest('/api/owner/instagram/assignments', { token });
}

export async function createOwnerInstagramAssignment(token, data) {
  return apiRequest('/api/owner/instagram/assignments', {
    method: 'POST',
    token,
    body: JSON.stringify(data),
  });
}

export async function updateOwnerInstagramAssignment(token, id, data) {
  return apiRequest(`/api/owner/instagram/assignments/${id}`, {
    method: 'PATCH',
    token,
    body: JSON.stringify(data),
  });
}

export async function deleteOwnerInstagramAssignment(token, id) {
  return apiRequest(`/api/owner/instagram/assignments/${id}`, {
    method: 'DELETE',
    token,
  });
}

export async function getOwnerFacebookLeads(token) {
  return apiRequest('/api/owner/facebook/leads', { token });
}

export async function createOwnerFacebookLead(token, data) {
  return apiRequest('/api/owner/facebook/leads', {
    method: 'POST',
    token,
    body: JSON.stringify(data),
  });
}

export async function updateOwnerFacebookLead(token, id, data) {
  return apiRequest(`/api/owner/facebook/leads/${id}`, {
    method: 'PATCH',
    token,
    body: JSON.stringify(data),
  });
}

export async function deleteOwnerFacebookLead(token, id) {
  return apiRequest(`/api/owner/facebook/leads/${id}`, {
    method: 'DELETE',
    token,
  });
}

export async function getOwnerSheets(token) {
  return apiRequest('/api/owner/sheets', { token });
}

export async function createOwnerSheet(token, data) {
  return apiRequest('/api/owner/sheets', {
    method: 'POST',
    token,
    body: JSON.stringify(data),
  });
}

export async function updateOwnerSheet(token, id, data) {
  return apiRequest(`/api/owner/sheets/${id}`, {
    method: 'PATCH',
    token,
    body: JSON.stringify(data),
  });
}

export async function deleteOwnerSheet(token, id) {
  return apiRequest(`/api/owner/sheets/${id}`, {
    method: 'DELETE',
    token,
  });
}

export async function runOwnerSheetSync(token, id, data = {}) {
  return apiRequest(`/api/owner/sheets/${id}/sync`, {
    method: 'POST',
    token,
    body: JSON.stringify(data),
  });
}

export async function getOwnerSheetLogs(token, id) {
  return apiRequest(`/api/owner/sheets/${id}/logs`, { token });
}

export async function getOwnerSheetSyncLogs(token) {
  return apiRequest('/api/owner/sheet-sync-logs', { token });
}

// Owner Console: Tools & Subscriptions
export async function getOwnerToolSubscriptions(token, params = {}) {
  const query = new URLSearchParams(params).toString();
  return apiRequest(`/api/owner/tool-subscriptions${query ? `?${query}` : ''}`, { token });
}

export async function getOwnerToolEmployees(token) {
  return apiRequest('/api/owner/tool-subscriptions/employees', { token });
}

export async function createOwnerToolSubscription(token, data) {
  return apiRequest('/api/owner/tool-subscriptions', {
    method: 'POST',
    token,
    body: JSON.stringify(data),
  });
}

export async function updateOwnerToolSubscription(token, id, data) {
  return apiRequest(`/api/owner/tool-subscriptions/${id}`, {
    method: 'PATCH',
    token,
    body: JSON.stringify(data),
  });
}

export async function archiveOwnerToolSubscription(token, id) {
  return apiRequest(`/api/owner/tool-subscriptions/${id}`, {
    method: 'DELETE',
    token,
  });
}

export async function restoreOwnerToolSubscription(token, id) {
  return apiRequest(`/api/owner/tool-subscriptions/${id}/restore`, {
    method: 'POST',
    token,
    body: JSON.stringify({}),
  });
}

export async function revealOwnerToolCredential(token, id, action = 'reveal') {
  return apiRequest(`/api/owner/tool-subscriptions/${id}/credentials/reveal`, {
    method: 'POST',
    token,
    body: JSON.stringify({ action }),
  });
}

export async function renewOwnerToolSubscription(token, id, data) {
  return apiRequest(`/api/owner/tool-subscriptions/${id}/renew`, {
    method: 'POST',
    token,
    body: JSON.stringify(data),
  });
}

export async function cancelOwnerToolSubscription(token, id, data) {
  return apiRequest(`/api/owner/tool-subscriptions/${id}/cancel`, {
    method: 'POST',
    token,
    body: JSON.stringify(data),
  });
}

export async function getOwnerToolSubscriptionHistory(token, id) {
  return apiRequest(`/api/owner/tool-subscriptions/${id}/history`, { token });
}

export async function addOwnerToolAccess(token, id, data) {
  return apiRequest(`/api/owner/tool-subscriptions/${id}/access`, {
    method: 'POST',
    token,
    body: JSON.stringify(data),
  });
}

export async function removeOwnerToolAccess(token, id, accessId) {
  return apiRequest(`/api/owner/tool-subscriptions/${id}/access/${accessId}`, {
    method: 'DELETE',
    token,
  });
}

export async function importOwnerToolSubscriptions(token, records) {
  return apiRequest('/api/owner/tool-subscriptions/import', {
    method: 'POST',
    token,
    body: JSON.stringify({ records }),
  });
}

// Client subscriptions / retainers
export async function renewRetainer(token, id, data) {
  return apiRequest(`/api/retainers/${id}/renew`, {
    method: 'POST',
    token,
    body: JSON.stringify(data),
  });
}

export async function restoreRetainer(token, id) {
  return apiRequest(`/api/retainers/${id}/restore`, {
    method: 'POST',
    token,
  });
}

export async function getRetainerHistory(token, id) {
  return apiRequest(`/api/retainers/${id}/history`, { token });
}
