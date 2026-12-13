import api from './api';

export const briefService = {
  // Project Requests
  async createRequest(payload) {
    const body = typeof payload === 'string'
      ? { raw_request_text: payload, raw_text: payload, content: payload, request_text: payload }
      : payload;
    const response = await api.post('/api/requests', body);
    return response.data;
  },

  async listRequests() {
    const response = await api.get('/api/requests');
    const data = response.data;
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.items)) return data.items;
    if (Array.isArray(data?.requests)) return data.requests;
    return [];
  },

  async getRequest(requestId) {
    const response = await api.get(`/api/requests/${requestId}`);
    return response.data;
  },

  async deleteRequest(requestId) {
    const response = await api.delete(`/api/requests/${requestId}`);
    return response.data;
  },

  // Analysis & Scope-Risk Detection
  async runAnalysis(requestId) {
    const response = await api.post(`/api/requests/${requestId}/analyze`);
    return response.data;
  },

  async getAnalysis(requestId) {
    const response = await api.get(`/api/requests/${requestId}/analysis`);
    return response.data;
  },

  async getRequirements(requestId) {
    const response = await api.get(`/api/requests/${requestId}/requirements`);
    return response.data;
  },

  async getQuestions(requestId) {
    const response = await api.get(`/api/requests/${requestId}/questions`);
    return response.data;
  },

  async getReadiness(requestId) {
    const response = await api.get(`/api/requests/${requestId}/readiness`);
    return response.data;
  },

  async getConflicts(requestId) {
    const response = await api.get(`/api/requests/${requestId}/conflicts`);
    return response.data;
  },

  async runScopeAnalysis(requestId, payload = {}) {
    const response = await api.post(`/api/requests/${requestId}/scope-analysis`, payload);
    return response.data;
  },

  async getScopeRisks(requestId) {
    const response = await api.get(`/api/requests/${requestId}/scope-risks`);
    return response.data;
  },

  // Project Brief, Versioning & Approval Workflow
  async generateBrief(requestId) {
    const response = await api.post(`/api/requests/${requestId}/generate-brief`);
    return response.data;
  },

  async getBrief(requestId) {
    const response = await api.get(`/api/requests/${requestId}/brief`);
    return response.data;
  },

  async updateBrief(requestId, briefPayload) {
    const response = await api.put(`/api/requests/${requestId}/brief`, briefPayload);
    return response.data;
  },

  async updateBriefStatus(requestId, approvalStatus, changeNote = '') {
    const response = await api.patch(`/api/requests/${requestId}/brief/status`, {
      approval_status: approvalStatus,
      change_note: changeNote || undefined,
    });
    return response.data;
  },

  async getBriefVersions(requestId) {
    const response = await api.get(`/api/requests/${requestId}/brief/versions`);
    return response.data;
  },

  async exportBrief(requestId, format = 'markdown', includeRisks = true) {
    const response = await api.get(`/api/requests/${requestId}/brief/export`, {
      params: { format, include_risks: includeRisks },
      responseType: 'blob',
    });

    const disposition = response.headers['content-disposition'] || '';
    const match = disposition.match(/filename="?([^"]+)"?/i);
    const ext = format === 'pdf' ? 'pdf' : 'md';
    const filename = match ? match[1] : `project-brief.${ext}`;

    const blob = new Blob([response.data], {
      type: format === 'pdf' ? 'application/pdf' : 'text/markdown;charset=utf-8',
    });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
    return filename;
  },

  // Client Intake Portal (Workspace Management)
  async createPortalLink(requestId, payload = {}) {
    const response = await api.post(`/api/requests/${requestId}/portal-links`, payload);
    return response.data;
  },

  async listPortalLinks(requestId) {
    const response = await api.get(`/api/requests/${requestId}/portal-links`);
    return response.data;
  },

  async revokePortalLink(requestId, linkId) {
    const response = await api.delete(`/api/requests/${requestId}/portal-links/${linkId}`);
    return response.data;
  },

  async listIntakeSubmissions(requestId) {
    const response = await api.get(`/api/requests/${requestId}/intake-submissions`);
    return response.data;
  },

  // Public Client Portal
  async getPublicPortal(token) {
    const response = await api.get(`/api/portal/${token}`);
    return response.data;
  },

  async submitPublicIntake(token, payload) {
    const response = await api.post(`/api/portal/${token}/intake`, payload);
    return response.data;
  },

  async reviewPublicBrief(token, payload) {
    const response = await api.post(`/api/portal/${token}/review`, payload);
    return response.data;
  },
};
