import React, { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  CheckCircle2,
  FileText,
  MessageSquarePlus,
  ShieldCheck,
  AlertCircle,
  Clock,
  Send,
  ThumbsUp,
  RotateCcw,
  History,
} from 'lucide-react';
import Logo from '../components/Logo';
import Button from '../components/Button';
import Loading from '../components/Loading';
import { briefService } from '../services/briefService';
import { useToast } from '../context/ToastContext';
import { formatDate, normalizeErrorMessage } from '../utils/formatters';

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

export default function ClientPortal() {
  const { token } = useParams();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [portal, setPortal] = useState(null);
  const [activeTab, setActiveTab] = useState('intake'); // 'intake' | 'brief'

  // Intake Form state
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [targetDeadline, setTargetDeadline] = useState('');
  const [budgetRange, setBudgetRange] = useState('');
  const [answers, setAnswers] = useState({});
  const [additionalNotes, setAdditionalNotes] = useState('');
  const [submittingIntake, setSubmittingIntake] = useState(false);

  // Brief Review state
  const [reviewerName, setReviewerName] = useState('');
  const [feedback, setFeedback] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadPortal = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await briefService.getPublicPortal(token);
      setPortal(data);
      if (data.client_name && !clientName) {
        setClientName(data.client_name);
        setReviewerName(data.client_name);
      }
      if (data.brief && data.brief.approval_status === 'In Review') {
        setActiveTab('brief');
      }
    } catch (err) {
      setError(
        normalizeErrorMessage(err, 'This client portal link is invalid, revoked, or expired.')
      );
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadPortal();
  }, [loadPortal]);

  const handleAnswerChange = (qId, value) => {
    setAnswers((prev) => ({ ...prev, [qId]: value }));
  };

  const handleSubmitIntake = async (e) => {
    e.preventDefault();
    if (!clientName.trim()) {
      toast.error('Please enter your name before submitting.');
      return;
    }
    setSubmittingIntake(true);
    try {
      await briefService.submitPublicIntake(token, {
        submitted_by_name: clientName.trim(),
        submitted_by_email: clientEmail.trim() || undefined,
        target_deadline: targetDeadline.trim() || undefined,
        budget_range: budgetRange.trim() || undefined,
        answers,
        additional_notes: additionalNotes.trim() || undefined,
      });
      toast.success('Thank you! Your discovery answers have been saved.');
      setAnswers({});
      setAdditionalNotes('');
      await loadPortal();
    } catch (err) {
      toast.error(normalizeErrorMessage(err, 'Unable to submit your intake response.'));
    } finally {
      setSubmittingIntake(false);
    }
  };

  const handleReviewDecision = async (decision) => {
    const name = reviewerName.trim() || clientName.trim();
    if (!name) {
      toast.error('Please enter your name to sign off or request changes.');
      return;
    }
    setSubmittingReview(true);
    try {
      await briefService.reviewPublicBrief(token, {
        decision,
        reviewer_name: name,
        feedback: feedback.trim() || undefined,
      });
      toast.success(
        decision === 'approve'
          ? 'Project brief approved! Thank you.'
          : 'Feedback submitted and brief reopened for revision.'
      );
      setFeedback('');
      await loadPortal();
    } catch (err) {
      toast.error(normalizeErrorMessage(err, 'Unable to submit review decision.'));
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-ivory-50 flex items-center justify-center p-6">
        <Loading label="Loading client portal..." />
      </div>
    );
  }

  if (error || !portal) {
    return (
      <div className="min-h-screen bg-ivory-50 flex flex-col items-center justify-center p-6">
        <div className="max-w-md w-full bg-ivory-100 border border-ivory-300 rounded-2xl p-8 text-center shadow-soft">
          <AlertCircle className="w-10 h-10 text-status-redText mx-auto" />
          <h1 className="mt-4 font-serif text-xl font-semibold text-charcoal-900">
            Portal Unavailable
          </h1>
          <p className="mt-2 text-sm text-charcoal-700">{error}</p>
          <Link to="/" className="inline-block mt-6">
            <Button variant="secondary">Return to BriefReady</Button>
          </Link>
        </div>
      </div>
    );
  }

  const brief = portal.brief;
  const openQuestions = (portal.questions || []).filter((q) => !q.is_resolved);

  return (
    <div className="min-h-screen bg-ivory-50 text-charcoal-900">
      {/* Top Bar */}
      <header className="border-b border-ivory-300 bg-ivory-100/90 backdrop-blur sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Logo />
            <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-ivory-200 text-charcoal-800 border border-ivory-300">
              Client Intake &amp; Review Portal
            </span>
          </div>
          {brief && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-charcoal-700">v{brief.version}</span>
              <StatusBadge status={brief.approval_status} />
            </div>
          )}
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        {/* Project Banner */}
        <div className="bg-ivory-100 border border-ivory-300 rounded-2xl p-6 shadow-soft">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-wider text-taupe-700 font-semibold">
                {portal.client_label || 'Client Workspace'}
              </p>
              <h1 className="mt-1 font-serif text-2xl sm:text-3xl font-semibold text-charcoal-900">
                {portal.project_title}
              </h1>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('intake')}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                  activeTab === 'intake'
                    ? 'bg-[#66FCF1] text-[#0B0C10] border-[#66FCF1]'
                    : 'bg-[#0B0C10] text-[#C5C6C7] border-[#232D3B] hover:border-[#45A29E]/60 hover:text-white'
                }`}
              >
                <MessageSquarePlus className="w-3.5 h-3.5" />
                Discovery Intake ({openQuestions.length} open)
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('brief')}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                  activeTab === 'brief'
                    ? 'bg-[#66FCF1] text-[#0B0C10] border-[#66FCF1]'
                    : 'bg-[#0B0C10] text-[#C5C6C7] border-[#232D3B] hover:border-[#45A29E]/60 hover:text-white'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                Review Brief
              </button>
            </div>
          </div>
        </div>

        {/* Tab 1: Discovery Intake */}
        {activeTab === 'intake' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form
              onSubmit={handleSubmitIntake}
              className="lg:col-span-2 bg-ivory-100 border border-ivory-300 rounded-2xl p-6 space-y-5 shadow-soft"
            >
              <div>
                <h2 className="font-serif text-xl font-semibold text-charcoal-900">
                  Submit Discovery Answers
                </h2>
                <p className="mt-1 text-xs text-charcoal-700">
                  Your responses are saved directly to the project workspace so your delivery team
                  can finalize an accurate brief.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-charcoal-800 mb-1">
                    Your Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="e.g., Alex Morgan"
                    className="w-full px-3.5 py-2 rounded-lg bg-ivory-50 border border-ivory-300 text-sm focus:outline-none focus:border-taupe-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-charcoal-800 mb-1">
                    Email (Optional)
                  </label>
                  <input
                    type="email"
                    value={clientEmail}
                    onChange={(e) => setClientEmail(e.target.value)}
                    placeholder="alex@company.com"
                    className="w-full px-3.5 py-2 rounded-lg bg-ivory-50 border border-ivory-300 text-sm focus:outline-none focus:border-taupe-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-charcoal-800 mb-1">
                    Target Launch Deadline
                  </label>
                  <input
                    type="text"
                    value={targetDeadline}
                    onChange={(e) => setTargetDeadline(e.target.value)}
                    placeholder="e.g., May 30, 2026"
                    className="w-full px-3.5 py-2 rounded-lg bg-ivory-50 border border-ivory-300 text-sm focus:outline-none focus:border-taupe-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-charcoal-800 mb-1">
                    Approved Budget Range
                  </label>
                  <input
                    type="text"
                    value={budgetRange}
                    onChange={(e) => setBudgetRange(e.target.value)}
                    placeholder="e.g., $8,000 - $12,000"
                    className="w-full px-3.5 py-2 rounded-lg bg-ivory-50 border border-ivory-300 text-sm focus:outline-none focus:border-taupe-500"
                  />
                </div>
              </div>

              {openQuestions.length > 0 && (
                <div className="space-y-4 pt-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-charcoal-700">
                    Open Clarification Questions
                  </h3>
                  {openQuestions.map((q) => (
                    <div
                      key={q.id}
                      className="p-4 rounded-xl bg-ivory-50 border border-ivory-300 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-taupe-700">
                          {q.category}
                        </span>
                        <span className="text-[11px] text-charcoal-700">Priority {q.priority}</span>
                      </div>
                      <p className="text-sm font-medium text-charcoal-900">{q.question}</p>
                      <p className="text-xs text-charcoal-700">{q.rationale}</p>
                      <textarea
                        rows={2}
                        value={answers[q.id] || ''}
                        onChange={(e) => handleAnswerChange(q.id, e.target.value)}
                        placeholder="Type your answer..."
                        className="w-full mt-1 px-3 py-2 rounded-lg bg-ivory-100 border border-ivory-300 text-sm focus:outline-none focus:border-taupe-500"
                      />
                    </div>
                  ))}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-charcoal-800 mb-1">
                  Additional Discovery Notes or Requirements
                </label>
                <textarea
                  rows={4}
                  value={additionalNotes}
                  onChange={(e) => setAdditionalNotes(e.target.value)}
                  placeholder="Share any extra context, links, or scope clarifications..."
                  className="w-full px-3.5 py-2.5 rounded-lg bg-ivory-50 border border-ivory-300 text-sm focus:outline-none focus:border-taupe-500"
                />
              </div>

              <Button type="submit" loading={submittingIntake} disabled={!portal.can_submit_intake}>
                <Send className="w-4 h-4" />
                {submittingIntake ? 'Submitting...' : 'Submit Discovery Answers'}
              </Button>
            </form>

            {/* Recent Submissions Sidebar */}
            <aside className="bg-ivory-100 border border-ivory-300 rounded-2xl p-6 space-y-4 h-fit">
              <h3 className="font-serif text-lg font-semibold text-charcoal-900">
                Recent Submissions
              </h3>
              {(portal.submissions || []).length === 0 ? (
                <p className="text-xs text-charcoal-700">
                  No client intake submissions recorded yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {portal.submissions.map((sub) => (
                    <div
                      key={sub.id}
                      className="p-3 rounded-xl bg-ivory-50 border border-ivory-300 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between font-medium text-charcoal-900">
                        <span>{sub.submitted_by_name}</span>
                        <span className="text-[11px] text-charcoal-700">
                          {formatDate(sub.created_at)}
                        </span>
                      </div>
                      {sub.target_deadline && (
                        <p className="text-charcoal-700">Deadline: {sub.target_deadline}</p>
                      )}
                      {sub.budget_range && (
                        <p className="text-charcoal-700">Budget: {sub.budget_range}</p>
                      )}
                      {sub.additional_notes && (
                        <p className="text-charcoal-800 line-clamp-3">{sub.additional_notes}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </aside>
          </div>
        )}

        {/* Tab 2: Brief Review & Approval */}
        {activeTab === 'brief' && (
          <div className="space-y-6">
            {!brief ? (
              <div className="bg-ivory-100 border border-ivory-300 rounded-2xl p-10 text-center">
                <Clock className="w-8 h-8 text-taupe-500 mx-auto" />
                <h2 className="mt-3 font-serif text-xl font-semibold text-charcoal-900">
                  Brief Not Yet Generated
                </h2>
                <p className="mt-1 text-sm text-charcoal-700 max-w-md mx-auto">
                  The delivery team has not generated the finalized project brief yet. Please
                  submit any open discovery answers in the Intake tab first.
                </p>
              </div>
            ) : (
              <>
                {/* Approval Action Card */}
                {portal.can_approve_brief && (
                  <div className="bg-ivory-100 border border-ivory-300 rounded-2xl p-6 shadow-soft space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="w-5 h-5 text-taupe-700" />
                        <h2 className="font-serif text-lg font-semibold text-charcoal-900">
                          Client Sign-Off &amp; Approval
                        </h2>
                      </div>
                      <StatusBadge status={brief.approval_status} />
                    </div>

                    {brief.approval_status === 'Approved' ? (
                      <div className="p-4 rounded-xl bg-status-greenBg border border-status-greenBorder text-status-greenText text-sm flex items-center gap-2.5">
                        <CheckCircle2 className="w-5 h-5 shrink-0" />
                        <span>
                          Approved by <strong>{brief.approved_by || 'Client'}</strong>
                          {brief.approved_at ? ` on ${formatDate(brief.approved_at)}` : ''}.
                        </span>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <input
                            type="text"
                            value={reviewerName}
                            onChange={(e) => setReviewerName(e.target.value)}
                            placeholder="Your full name *"
                            className="px-3.5 py-2 rounded-lg bg-ivory-50 border border-ivory-300 text-sm focus:outline-none focus:border-taupe-500"
                          />
                          <input
                            type="text"
                            value={feedback}
                            onChange={(e) => setFeedback(e.target.value)}
                            placeholder="Optional approval note or requested changes..."
                            className="px-3.5 py-2 rounded-lg bg-ivory-50 border border-ivory-300 text-sm focus:outline-none focus:border-taupe-500"
                          />
                        </div>
                        <div className="flex flex-wrap gap-3">
                          <Button
                            onClick={() => handleReviewDecision('approve')}
                            loading={submittingReview}
                          >
                            <ThumbsUp className="w-4 h-4" />
                            Approve Brief (v{brief.version})
                          </Button>
                          <Button
                            variant="secondary"
                            onClick={() => handleReviewDecision('request_changes')}
                            loading={submittingReview}
                          >
                            <RotateCcw className="w-4 h-4" />
                            Request Revisions
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Structured Brief Preview */}
                <div className="bg-ivory-100 border border-ivory-300 rounded-2xl p-6 sm:p-8 space-y-6 shadow-soft">
                  <div>
                    <h2 className="font-serif text-2xl font-semibold text-charcoal-900">
                      {brief.project_title}
                    </h2>
                    <p className="mt-2 text-sm text-charcoal-800 whitespace-pre-line">
                      {brief.project_overview}
                    </p>
                  </div>

                  {[
                    ['Objectives', brief.project_objectives],
                    ['Key Features', brief.key_features],
                    ['Deliverables', brief.deliverables],
                    ['Technical Requirements', brief.technical_requirements],
                    ['Timeline & Deadlines', [brief.timeline_and_deadlines]],
                    ['Project Constraints', brief.project_constraints],
                    ['Roles & Responsibilities', brief.roles_and_responsibilities],
                    ['Pending Clarifications', brief.pending_clarifications],
                    ['Completion Criteria', brief.completion_criteria],
                  ].map(([label, items]) => (
                    <div key={label} className="border-t border-ivory-300 pt-4">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-taupe-700 mb-2">
                        {label}
                      </h3>
                      <ul className="list-disc pl-5 space-y-1 text-sm text-charcoal-800">
                        {(items && items.length ? items : ['To be confirmed']).map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>

                {/* Version History */}
                {(portal.versions || []).length > 0 && (
                  <div className="bg-ivory-100 border border-ivory-300 rounded-2xl p-6 space-y-3">
                    <div className="flex items-center gap-2">
                      <History className="w-4 h-4 text-taupe-700" />
                      <h3 className="font-serif text-lg font-semibold text-charcoal-900">
                        Version History
                      </h3>
                    </div>
                    <div className="space-y-2">
                      {portal.versions.map((v) => (
                        <div
                          key={v.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl bg-ivory-50 border border-ivory-300 text-xs"
                        >
                          <div>
                            <span className="font-semibold text-charcoal-900">
                              v{v.version_number}
                            </span>{' '}
                            <span className="text-charcoal-700">— {v.change_note}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <StatusBadge status={v.approval_status} />
                            <span className="text-charcoal-700">{formatDate(v.created_at)}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
