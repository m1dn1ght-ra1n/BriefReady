import React, { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Edit3,
  Save,
  Copy,
  Check,
  Printer,
  ArrowLeft,
  ShieldCheck,
  AlertCircle,
  Download,
  FileDown,
  Share2,
  History,
  Send,
  CheckCircle2,
  Trash2,
  ExternalLink,
} from 'lucide-react';
import Button from '../components/Button';
import Loading from '../components/Loading';
import { briefService } from '../services/briefService';
import { useToast } from '../context/ToastContext';
import { enforceNoGuessValue, formatDate, normalizeErrorMessage } from '../utils/formatters';

const BRIEF_SECTIONS = [
  { key: 'project_title', label: '1. Project Title', multiline: false },
  { key: 'project_overview', label: '2. Project Overview', multiline: true },
  { key: 'project_objectives', label: '3. Project Objectives', multiline: true },
  { key: 'confirmed_requirements', label: '4. Confirmed Requirements', multiline: true },
  { key: 'key_features', label: '5. Key Features', multiline: true },
  { key: 'deliverables', label: '6. Deliverables', multiline: true },
  { key: 'technical_requirements', label: '7. Technical Requirements', multiline: true },
  { key: 'timeline_and_deadlines', label: '8. Timeline and Deadlines', multiline: true },
  { key: 'project_constraints', label: '9. Project Constraints', multiline: true },
  { key: 'roles_and_responsibilities', label: '10. Roles and Responsibilities', multiline: true },
  { key: 'pending_clarifications', label: '11. Pending Clarifications', multiline: true },
  { key: 'completion_criteria', label: '12. Completion Criteria', multiline: true },
];

function serializeSectionForEdit(val) {
  const safe = enforceNoGuessValue(val);
  if (Array.isArray(safe)) {
    return safe
      .map((entry) =>
        typeof entry === 'string'
          ? entry
          : entry?.statement || entry?.requirement || entry?.title || entry?.question || JSON.stringify(entry)
      )
      .join('\n');
  }
  return String(safe);
}

function StatusBadge({ status }) {
  const styles = {
    Approved: 'bg-status-greenBg border-status-greenBorder text-status-greenText',
    'In Review': 'bg-status-amberBg border-status-amberBorder text-status-amberText',
    Draft: 'bg-ivory-200 border-ivory-300 text-charcoal-800',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${
        styles[status] || styles.Draft
      }`}
    >
      {status || 'Draft'}
    </span>
  );
}

export default function GeneratedBrief() {
  const { requestId } = useParams();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [exportingFormat, setExportingFormat] = useState(null);
  const [error, setError] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [editingField, setEditingField] = useState(null);
  const [copied, setCopied] = useState(false);

  const [briefForm, setBriefForm] = useState({});
  const [briefMeta, setBriefMeta] = useState({
    approval_status: 'Draft',
    version: 1,
    approved_by: null,
    approved_at: null,
    client_feedback: null,
  });

  // Portal & Version History state
  const [versions, setVersions] = useState([]);
  const [portalLinks, setPortalLinks] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [showPortalPanel, setShowPortalPanel] = useState(false);
  const [showHistoryPanel, setShowHistoryPanel] = useState(false);
  const [creatingLink, setCreatingLink] = useState(false);
  const [clientNameInput, setClientNameInput] = useState('');

  const hydrateBrief = useCallback((rawData) => {
    const source = rawData?.brief || rawData || {};
    const hydrated = {};
    BRIEF_SECTIONS.forEach(({ key }) => {
      const fallbackMap = {
        project_title: source.project_title ?? source.title,
        project_overview: source.project_overview ?? source.overview ?? source.summary,
        project_objectives: source.project_objectives ?? source.objectives,
        confirmed_requirements: source.confirmed_requirements ?? source.requirements,
        key_features: source.key_features ?? source.features,
        deliverables: source.deliverables,
        technical_requirements: source.technical_requirements ?? source.tech_stack,
        timeline_and_deadlines: source.timeline_and_deadlines ?? source.timeline ?? source.deadlines,
        project_constraints: source.project_constraints ?? source.constraints,
        roles_and_responsibilities:
          source.roles_and_responsibilities ?? source.responsibilities,
        pending_clarifications:
          source.pending_clarifications ?? source.clarifications ?? source.open_questions,
        completion_criteria: source.completion_criteria ?? source.acceptance_criteria,
      };
      hydrated[key] = serializeSectionForEdit(fallbackMap[key]);
    });
    setBriefForm(hydrated);
    setBriefMeta({
      approval_status: source.approval_status || 'Draft',
      version: source.version || 1,
      approved_by: source.approved_by || null,
      approved_at: source.approved_at || null,
      client_feedback: source.client_feedback || null,
    });
  }, []);

  const loadWorkflowExtras = useCallback(async () => {
    const [vers, links, subs] = await Promise.all([
      briefService.getBriefVersions(requestId).catch(() => []),
      briefService.listPortalLinks(requestId).catch(() => []),
      briefService.listIntakeSubmissions(requestId).catch(() => []),
    ]);
    setVersions(Array.isArray(vers) ? vers : []);
    setPortalLinks(Array.isArray(links) ? links : []);
    setSubmissions(Array.isArray(subs) ? subs : []);
  }, [requestId]);

  const loadBrief = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      let data;
      try {
        data = await briefService.getBrief(requestId);
      } catch (err) {
        if (err.response?.status === 404) {
          data = await briefService.generateBrief(requestId);
        } else {
          throw err;
        }
      }
      hydrateBrief(data);
      await loadWorkflowExtras();
    } catch (err) {
      setError(normalizeErrorMessage(err, 'Unable to load the generated project brief.'));
    } finally {
      setLoading(false);
    }
  }, [requestId, hydrateBrief, loadWorkflowExtras]);

  useEffect(() => {
    loadBrief();
  }, [loadBrief]);

  const handleFieldChange = (key, value) => {
    setBriefForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const sanitizedPayload = {};
      BRIEF_SECTIONS.forEach(({ key }) => {
        if (key === 'confirmed_requirements') return;
        const val = (briefForm[key] || '').trim();
        sanitizedPayload[key] = val || 'To be confirmed';
      });
      const updated = await briefService.updateBrief(requestId, sanitizedPayload);
      hydrateBrief(updated || sanitizedPayload);
      await loadWorkflowExtras();
      setIsEditing(false);
      setEditingField(null);
      toast.success('Project brief saved (new version recorded).');
    } catch (err) {
      toast.error(normalizeErrorMessage(err, 'Failed to save changes to the brief.'));
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (newStatus) => {
    setStatusUpdating(true);
    try {
      const updated = await briefService.updateBriefStatus(requestId, newStatus);
      hydrateBrief(updated);
      await loadWorkflowExtras();
      toast.success(`Brief moved to ${newStatus}.`);
    } catch (err) {
      toast.error(normalizeErrorMessage(err, 'Failed to update brief approval status.'));
    } finally {
      setStatusUpdating(false);
    }
  };

  const handleExport = async (format) => {
    setExportingFormat(format);
    try {
      const filename = await briefService.exportBrief(requestId, format, true);
      toast.success(`Exported ${filename}`);
    } catch (err) {
      toast.error(normalizeErrorMessage(err, `Failed to export ${format.toUpperCase()} brief.`));
    } finally {
      setExportingFormat(null);
    }
  };

  const handleCreatePortalLink = async () => {
    setCreatingLink(true);
    try {
      const created = await briefService.createPortalLink(requestId, {
        client_name: clientNameInput.trim() || undefined,
      });
      setPortalLinks((prev) => [created, ...prev]);
      setClientNameInput('');
      const portalUrl = `${window.location.origin}/portal/${created.token}`;
      await navigator.clipboard.writeText(portalUrl).catch(() => {});
      toast.success('Client portal link created and copied to clipboard.');
    } catch (err) {
      toast.error(normalizeErrorMessage(err, 'Unable to create client portal link.'));
    } finally {
      setCreatingLink(false);
    }
  };

  const handleRevokeLink = async (linkId) => {
    try {
      await briefService.revokePortalLink(requestId, linkId);
      setPortalLinks((prev) =>
        prev.map((l) => (l.id === linkId ? { ...l, is_active: false } : l))
      );
      toast.success('Portal link revoked.');
    } catch (err) {
      toast.error(normalizeErrorMessage(err, 'Unable to revoke portal link.'));
    }
  };

  const handleCopyBrief = async () => {
    const plainText = BRIEF_SECTIONS.map(
      ({ key, label }) => `${label}\n${briefForm[key] || 'To be confirmed'}`
    ).join('\n\n');

    try {
      await navigator.clipboard.writeText(plainText);
      setCopied(true);
      toast.success('Full project brief copied to clipboard.');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Unable to copy brief to clipboard.');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  if (loading) {
    return <Loading message="Preparing structured project brief..." />;
  }

  if (error) {
    return (
      <div className="max-w-2xl mx-auto py-12 space-y-4">
        <div className="p-5 rounded-xl bg-status-redBg border border-status-redBorder flex items-start gap-3 text-status-redText text-sm">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Unable to Load Brief</p>
            <p className="mt-1">{error}</p>
          </div>
        </div>
        <Link to={`/projects/${requestId}/analysis`}>
          <Button variant="outline">
            <ArrowLeft className="w-4 h-4" />
            Back to Analysis
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-16">
      {/* Header & Controls */}
      <div className="no-print flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-ivory-300 pb-6">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-serif text-3xl font-semibold text-charcoal-900">
              Your Project Brief
            </h1>
            <StatusBadge status={briefMeta.approval_status} />
            <span className="text-xs font-medium text-charcoal-700 bg-ivory-200 px-2 py-0.5 rounded-md">
              v{briefMeta.version}
            </span>
          </div>
          <p className="mt-1 text-sm text-charcoal-700">
            Review, approve, share with clients, or export as Markdown / PDF.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link to={`/projects/${requestId}/analysis`}>
            <Button variant="outline" size="sm">
              <ArrowLeft className="w-4 h-4" />
              Analysis
            </Button>
          </Link>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setIsEditing((prev) => !prev);
              setEditingField(null);
            }}
          >
            <Edit3 className="w-4 h-4" />
            {isEditing ? 'Cancel' : 'Edit Brief'}
          </Button>

          {(isEditing || editingField) && (
            <Button size="sm" onClick={handleSave} loading={saving}>
              <Save className="w-4 h-4" />
              Save
            </Button>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={() => handleExport('markdown')}
            loading={exportingFormat === 'markdown'}
          >
            <Download className="w-4 h-4" />
            Export .md
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => handleExport('pdf')}
            loading={exportingFormat === 'pdf'}
          >
            <FileDown className="w-4 h-4" />
            Export PDF
          </Button>

          <Button variant="outline" size="sm" onClick={handleCopyBrief}>
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Copied' : 'Copy'}
          </Button>

          <Button variant="outline" size="sm" onClick={handlePrint}>
            <Printer className="w-4 h-4" />
            Print
          </Button>
        </div>
      </div>

      {/* Approval Workflow & Collaboration Bar */}
      <div className="no-print bg-ivory-100 border border-ivory-300 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-taupe-700">
            Approval Workflow (Draft → In Review → Approved)
          </p>
          <p className="text-xs text-charcoal-700">
            {briefMeta.approval_status === 'Approved'
              ? `Approved by ${briefMeta.approved_by || 'Workspace Owner'}${
                  briefMeta.approved_at ? ` on ${formatDate(briefMeta.approved_at)}` : ''
                }.`
              : briefMeta.client_feedback
                ? `Latest feedback: "${briefMeta.client_feedback}"`
                : 'Move the brief to In Review before sharing with your client for sign-off.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {briefMeta.approval_status !== 'In Review' && (
            <Button
              size="sm"
              variant="secondary"
              loading={statusUpdating}
              onClick={() => handleStatusChange('In Review')}
            >
              <Send className="w-3.5 h-3.5" />
              Send to Review
            </Button>
          )}
          {briefMeta.approval_status !== 'Approved' && (
            <Button
              size="sm"
              loading={statusUpdating}
              onClick={() => handleStatusChange('Approved')}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Approve Brief
            </Button>
          )}
          {briefMeta.approval_status !== 'Draft' && (
            <Button
              size="sm"
              variant="outline"
              loading={statusUpdating}
              onClick={() => handleStatusChange('Draft')}
            >
              Reopen Draft
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            onClick={() => setShowPortalPanel((v) => !v)}
          >
            <Share2 className="w-3.5 h-3.5" />
            Client Portal ({portalLinks.filter((l) => l.is_active).length})
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setShowHistoryPanel((v) => !v)}
          >
            <History className="w-3.5 h-3.5" />
            History ({versions.length})
          </Button>
        </div>
      </div>

      {/* Client Portal Sharing Panel */}
      {showPortalPanel && (
        <div className="no-print bg-ivory-100 border border-ivory-300 rounded-2xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-lg font-semibold text-charcoal-900">
                Shareable Client Intake &amp; Approval Portal
              </h2>
              <p className="text-xs text-charcoal-700">
                Clients can answer open discovery questions and review or approve this brief.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={clientNameInput}
                onChange={(e) => setClientNameInput(e.target.value)}
                placeholder="Client name (optional)"
                className="px-3 py-1.5 rounded-lg bg-ivory-50 border border-ivory-300 text-xs focus:outline-none focus:border-taupe-500"
              />
              <Button size="sm" onClick={handleCreatePortalLink} loading={creatingLink}>
                Generate Link
              </Button>
            </div>
          </div>

          {portalLinks.length > 0 && (
            <div className="space-y-2">
              {portalLinks.map((link) => {
                const fullUrl = `${window.location.origin}/portal/${link.token}`;
                return (
                  <div
                    key={link.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl bg-ivory-50 border border-ivory-300 text-xs"
                  >
                    <div className="truncate">
                      <span className="font-medium text-charcoal-900">
                        {link.client_name || 'Client Link'}
                      </span>{' '}
                      <span
                        className={`ml-1 px-1.5 py-0.5 rounded text-[11px] ${
                          link.is_active
                            ? 'bg-status-greenBg text-status-greenText'
                            : 'bg-ivory-200 text-charcoal-700'
                        }`}
                      >
                        {link.is_active ? 'Active' : 'Revoked'}
                      </span>
                      <p className="text-charcoal-700 truncate mt-0.5">{fullUrl}</p>
                    </div>
                    {link.is_active && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(fullUrl);
                            toast.success('Portal URL copied.');
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-ivory-200 hover:bg-ivory-300 text-charcoal-900 font-medium"
                        >
                          <Copy className="w-3 h-3" />
                          Copy
                        </button>
                        <a
                          href={`/portal/${link.token}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-ivory-200 hover:bg-ivory-300 text-charcoal-900 font-medium"
                        >
                          <ExternalLink className="w-3 h-3" />
                          Open
                        </a>
                        <button
                          type="button"
                          onClick={() => handleRevokeLink(link.id)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-status-redText hover:bg-status-redBg"
                          title="Revoke link"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {submissions.length > 0 && (
            <div className="pt-2 border-t border-ivory-300 space-y-2">
              <p className="text-xs font-semibold text-charcoal-800">
                Client Intake Submissions ({submissions.length})
              </p>
              {submissions.map((sub) => (
                <div
                  key={sub.id}
                  className="p-3 rounded-xl bg-ivory-50 border border-ivory-300 text-xs space-y-1"
                >
                  <div className="flex justify-between font-medium text-charcoal-900">
                    <span>{sub.submitted_by_name}</span>
                    <span className="text-charcoal-700">{formatDate(sub.created_at)}</span>
                  </div>
                  {sub.target_deadline && <p>Deadline: {sub.target_deadline}</p>}
                  {sub.budget_range && <p>Budget: {sub.budget_range}</p>}
                  {sub.additional_notes && <p className="text-charcoal-700">{sub.additional_notes}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Version History Panel */}
      {showHistoryPanel && (
        <div className="no-print bg-ivory-100 border border-ivory-300 rounded-2xl p-6 space-y-3">
          <h2 className="font-serif text-lg font-semibold text-charcoal-900">
            Brief Version History
          </h2>
          {versions.length === 0 ? (
            <p className="text-xs text-charcoal-700">No version snapshots recorded yet.</p>
          ) : (
            <div className="space-y-2">
              {versions.map((v) => (
                <div
                  key={v.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl bg-ivory-50 border border-ivory-300 text-xs"
                >
                  <div>
                    <span className="font-semibold text-charcoal-900">v{v.version_number}</span>{' '}
                    <span className="text-charcoal-700">
                      — {v.change_note} (by {v.created_by})
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={v.approval_status} />
                    <span className="text-charcoal-700">{formatDate(v.created_at)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* No-Guess Mode Notice */}
      <div className="no-print p-3.5 rounded-xl bg-ivory-100 border border-ivory-300 flex items-center gap-2.5 text-xs text-charcoal-800">
        <ShieldCheck className="w-4 h-4 text-taupe-600 shrink-0" />
        <span>
          Unresolved or missing scope items remain explicitly marked as{' '}
          <strong className="font-semibold">To be confirmed</strong> until verified with the
          client.
        </span>
      </div>

      {/* Document Sheet */}
      <article className="print-container bg-ivory-50 border border-ivory-300 rounded-2xl shadow-soft p-6 sm:p-10 lg:p-12 space-y-8">
        <div className="border-b border-ivory-300 pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-taupe-600">
              Official Project Specification
            </p>
            <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-semibold text-charcoal-900">
              {briefForm.project_title || `Project Brief #${requestId}`}
            </h2>
          </div>
          <span className="text-xs text-charcoal-700">
            Reference ID: #{requestId} · v{briefMeta.version}
          </span>
        </div>

        <div className="divide-y divide-ivory-300/80">
          {BRIEF_SECTIONS.map(({ key, label, multiline }) => {
            const value = briefForm[key] || 'To be confirmed';
            const isTbc = value.trim().toLowerCase() === 'to be confirmed';
            const fieldEditable = isEditing || editingField === key;

            return (
              <section key={key} className="py-6 first:pt-2 last:pb-2 space-y-2.5 group">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold uppercase tracking-wider text-charcoal-800">
                    {label}
                  </h3>
                  {!isEditing && (
                    <button
                      type="button"
                      onClick={() =>
                        setEditingField((prev) => (prev === key ? null : key))
                      }
                      className="no-print opacity-0 group-hover:opacity-100 focus:opacity-100 text-xs text-taupe-700 hover:text-charcoal-900 inline-flex items-center gap-1 transition-opacity"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>{fieldEditable ? 'Done' : 'Edit section'}</span>
                    </button>
                  )}
                </div>

                {fieldEditable ? (
                  multiline ? (
                    <textarea
                      rows={4}
                      value={briefForm[key] || ''}
                      onChange={(e) => handleFieldChange(key, e.target.value)}
                      placeholder="To be confirmed"
                      className="w-full p-3 rounded-lg bg-ivory-100 border border-ivory-300 text-sm text-charcoal-900 leading-relaxed focus:outline-none focus:border-taupe-500 focus:ring-2 focus:ring-taupe-500/20"
                    />
                  ) : (
                    <input
                      type="text"
                      value={briefForm[key] || ''}
                      onChange={(e) => handleFieldChange(key, e.target.value)}
                      placeholder="To be confirmed"
                      className="w-full px-3 py-2 rounded-lg bg-ivory-100 border border-ivory-300 text-sm text-charcoal-900 focus:outline-none focus:border-taupe-500 focus:ring-2 focus:ring-taupe-500/20"
                    />
                  )
                ) : isTbc ? (
                  <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium bg-status-amberBg text-status-amberText border border-status-amberBorder">
                    To be confirmed
                  </span>
                ) : (
                  <div className="text-sm text-charcoal-800 whitespace-pre-wrap leading-relaxed">
                    {value}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </article>
    </div>
  );
}
