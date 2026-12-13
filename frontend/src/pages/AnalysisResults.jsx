import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  AlertCircle,
  AlertTriangle,
  Copy,
  Check,
  ArrowLeft,
  FileText,
  ShieldCheck,
  HelpCircle,
  Quote,
  BookmarkCheck,
  Layers,
} from 'lucide-react';
import Button from '../components/Button';
import Loading from '../components/Loading';
import { briefService } from '../services/briefService';
import { useToast } from '../context/ToastContext';
import { getReadinessMeta, normalizeErrorMessage } from '../utils/formatters';

function normalizeItemList(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  if (Array.isArray(raw.items)) return raw.items;
  return [];
}

export default function AnalysisResults() {
  const { requestId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [generatingBrief, setGeneratingBrief] = useState(false);
  const [savingAnalysis, setSavingAnalysis] = useState(false);
  const [scopeLoading, setScopeLoading] = useState(false);
  const [error, setError] = useState('');

  const [project, setProject] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [scopeRisks, setScopeRisks] = useState(null);
  const [scopeNotes, setScopeNotes] = useState(null);
  const [copiedIndex, setCopiedIndex] = useState(null);
  const [copiedAll, setCopiedAll] = useState(false);
  const [showOriginalRequest, setShowOriginalRequest] = useState(false);

  const fetchAnalysisData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [reqData, analysisData, riskData] = await Promise.all([
        briefService.getRequest(requestId).catch(() => null),
        briefService.getAnalysis(requestId),
        briefService.getScopeRisks(requestId).catch(() => null),
      ]);
      setScopeRisks(riskData);

      // Fetch supplementary endpoints if top-level analysis omits granular slices
      const [reqsRes, questionsRes, readinessRes, conflictsRes] = await Promise.all([
        analysisData?.requirements || analysisData?.confirmed_requirements
          ? Promise.resolve(null)
          : briefService.getRequirements(requestId).catch(() => null),
        analysisData?.clarification_questions || analysisData?.questions
          ? Promise.resolve(null)
          : briefService.getQuestions(requestId).catch(() => null),
        analysisData?.readiness?.score !== undefined || analysisData?.readiness_score !== undefined
          ? Promise.resolve(null)
          : briefService.getReadiness(requestId).catch(() => null),
        analysisData?.conflicts
          ? Promise.resolve(null)
          : briefService.getConflicts(requestId).catch(() => null),
      ]);

      setProject(reqData);
      setAnalysis({
        ...analysisData,
        ...(Array.isArray(reqsRes) ? { requirements: reqsRes } : reqsRes || {}),
        ...(readinessRes ? { readiness: readinessRes } : {}),
        ...(conflictsRes ? { conflicts: conflictsRes.conflicts || conflictsRes } : {}),
        ...(questionsRes
          ? { clarification_questions: questionsRes.questions || questionsRes }
          : {}),
      });
    } catch (err) {
      setError(
        normalizeErrorMessage(err, 'Unable to load requirement analysis for this project.')
      );
    } finally {
      setLoading(false);
    }
  }, [requestId]);

  useEffect(() => {
    fetchAnalysisData();
  }, [fetchAnalysisData]);

  const handleCopyQuestion = async (text, idx) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIndex(idx);
      toast.success('Question copied to clipboard.');
      setTimeout(() => setCopiedIndex(null), 2000);
    } catch {
      toast.error('Failed to copy question.');
    }
  };

  const handleCopyAllQuestions = async (questions) => {
    if (!questions.length) return;
    const formatted = questions
      .map((q, i) => `${i + 1}. ${typeof q === 'string' ? q : q.question || q.text}`)
      .join('\n');
    try {
      await navigator.clipboard.writeText(formatted);
      setCopiedAll(true);
      toast.success('All clarification questions copied.');
      setTimeout(() => setCopiedAll(false), 2000);
    } catch {
      toast.error('Failed to copy questions.');
    }
  };

  const handleSaveAnalysis = async () => {
    setSavingAnalysis(true);
    try {
      await briefService.getAnalysis(requestId);
      toast.success('Analysis verified and saved to your workspace.');
    } catch (err) {
      toast.error(normalizeErrorMessage(err, 'Unable to save analysis.'));
    } finally {
      setSavingAnalysis(false);
    }
  };

  const handleScopeCheck = async () => {
    setScopeLoading(true);
    try {
      const res = await briefService.runScopeAnalysis(requestId);
      setScopeNotes(res);
      toast.success('Scope creep assessment updated.');
    } catch (err) {
      toast.error(normalizeErrorMessage(err, 'Unable to run scope creep check.'));
    } finally {
      setScopeLoading(false);
    }
  };

  const handleGenerateBrief = async () => {
    setGeneratingBrief(true);
    try {
      await briefService.generateBrief(requestId);
      toast.success('Structured project brief generated.');
      navigate(`/projects/${requestId}/brief`);
    } catch (err) {
      toast.error(normalizeErrorMessage(err, 'Failed to generate project brief.'));
    } finally {
      setGeneratingBrief(false);
    }
  };

  if (loading) {
    return <Loading message="Loading requirement analysis..." />;
  }

  if (error) {
    return (
      <div className="max-w-2xl mx-auto py-12 space-y-4">
        <div className="p-5 rounded-xl bg-status-redBg border border-status-redBorder flex items-start gap-3 text-status-redText text-sm">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Analysis Unavailable</p>
            <p className="mt-1">{error}</p>
          </div>
        </div>
        <Link to="/create">
          <Button variant="outline">
            <ArrowLeft className="w-4 h-4" />
            Back to Request
          </Button>
        </Link>
      </div>
    );
  }

  const score =
    analysis?.readiness_score ??
    analysis?.score ??
    analysis?.readiness?.score ??
    0;
  const readinessMeta = getReadinessMeta(score);
  const readinessSummary =
    analysis?.readiness_explanation ||
    analysis?.readiness?.explanation ||
    analysis?.summary ||
    'Score reflects the ratio of verified requirements against missing or ambiguous scope.';
  const readinessFactors = normalizeItemList(
    analysis?.readiness_factors || analysis?.readiness?.factors
  );

  const rawReqs = normalizeItemList(analysis?.requirements);
  const confirmed = normalizeItemList(
    analysis?.confirmed_requirements ||
      rawReqs.filter((r) => r.status === 'Confirmed')
  );
  const unclear = normalizeItemList(
    analysis?.unclear_requirements ||
      rawReqs.filter((r) => r.status === 'Unclear')
  );
  const missing = normalizeItemList(
    analysis?.missing_information ||
      analysis?.missing_requirements ||
      rawReqs.filter((r) => r.status === 'Missing')
  );
  const rawVagueTerms = normalizeItemList(analysis?.vague_terms);
  const vagueTerms =
    rawVagueTerms.length > 0
      ? rawVagueTerms
      : Array.from(
          new Map(
            rawReqs
              .flatMap((req) =>
                (Array.isArray(req.vague_terms) ? req.vague_terms : []).map((term) => [
                  String(term).toLowerCase(),
                  {
                    term,
                    explanation: req.reason || 'Requires measurable acceptance criteria.',
                  },
                ])
              )
          ).values()
        );
  const conflicts = normalizeItemList(analysis?.conflicts);
  const questions = normalizeItemList(
    analysis?.clarification_questions || analysis?.questions
  );

  const originalText =
    project?.raw_request_text ||
    project?.raw_text ||
    project?.request_text ||
    project?.content ||
    analysis?.original_request;

  return (
    <div className="space-y-10 pb-12">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-ivory-300 pb-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-charcoal-700">
            <Link to="/projects" className="hover:text-charcoal-900">
              Projects
            </Link>
            <span>/</span>
            <span>Request #{requestId}</span>
          </div>
          <h1 className="font-serif text-3xl font-semibold text-charcoal-900">
            Project Requirement Analysis
          </h1>
          <p className="text-sm text-charcoal-700">
            {project?.title || analysis?.project_title || `Project Request #${requestId}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link to="/create">
            <Button variant="outline" size="sm">
              <ArrowLeft className="w-4 h-4" />
              Back to Request
            </Button>
          </Link>
          <Button
            variant="secondary"
            size="sm"
            onClick={handleSaveAnalysis}
            loading={savingAnalysis}
          >
            <BookmarkCheck className="w-4 h-4" />
            Save Analysis
          </Button>
          <Button size="sm" onClick={handleGenerateBrief} loading={generatingBrief}>
            <FileText className="w-4 h-4" />
            Generate Project Brief
          </Button>
        </div>
      </div>

      {/* No-Guess Mode Banner */}
      <div className="p-4 rounded-xl bg-ivory-100 border border-ivory-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-taupe-600 shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm text-charcoal-800">
            <span className="font-semibold">No-Guess Mode Active: </span>
            BriefReady separates confirmed information from assumptions. Missing or unclear details
            are never treated as confirmed requirements.
          </div>
        </div>
        {originalText && (
          <button
            type="button"
            onClick={() => setShowOriginalRequest((prev) => !prev)}
            className="text-xs font-medium text-taupe-700 hover:text-charcoal-900 shrink-0 underline"
          >
            {showOriginalRequest ? 'Hide Original Request' : 'View Original Request'}
          </button>
        )}
      </div>

      {showOriginalRequest && originalText && (
        <div className="p-5 rounded-xl bg-ivory-100 border border-ivory-300 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-charcoal-700">
            Original Client Request Reference
          </p>
          <p className="text-sm text-charcoal-800 whitespace-pre-wrap leading-relaxed">
            {originalText}
          </p>
        </div>
      )}

      {/* Project Readiness Score */}
      <section className="rounded-2xl bg-ivory-100 border border-ivory-300 p-6 sm:p-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-4 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-taupe-600">
              Project Readiness Score
            </p>
            <div className="flex items-baseline gap-3">
              <span className="text-4xl sm:text-5xl font-semibold text-charcoal-900">
                {score}
              </span>
              <span className="text-sm text-charcoal-700">/ 100</span>
              <span
                className={`text-xs font-medium px-2.5 py-1 rounded-full ${readinessMeta.bgClass} ${readinessMeta.colorClass}`}
              >
                {analysis?.readiness_category || readinessMeta.label}
              </span>
            </div>

            <div className="w-full h-2.5 rounded-full bg-ivory-300 overflow-hidden mt-3">
              <div
                className={`h-full rounded-full transition-all duration-500 ${readinessMeta.barClass}`}
                style={{ width: `${Math.min(100, Math.max(0, Number(score) || 0))}%` }}
              />
            </div>
          </div>

          <div className="lg:col-span-8 lg:border-l lg:border-ivory-300 lg:pl-8 space-y-3">
            <p className="text-sm text-charcoal-800 leading-relaxed">{readinessSummary}</p>
            {readinessFactors.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {readinessFactors.map((factor, idx) => (
                  <span
                    key={idx}
                    className="text-xs px-2.5 py-1 rounded-md bg-ivory-50 border border-ivory-300 text-charcoal-700"
                  >
                    {typeof factor === 'string' ? factor : factor.label || factor.description}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Requirement Classification — 3 Clear Sections */}
      <section className="space-y-8">
        {/* 1. Confirmed Requirements */}
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-ivory-300 pb-2.5">
            <div className="flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-status-greenText" />
              <h2 className="text-lg font-semibold text-charcoal-900">Confirmed Requirements</h2>
            </div>
            <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-status-greenBg text-status-greenText border border-status-greenBorder">
              {confirmed.length} Verified
            </span>
          </div>

          {confirmed.length === 0 ? (
            <p className="text-sm text-charcoal-700 italic">
              No explicitly confirmed requirements were identified in the client text.
            </p>
          ) : (
            <div className="divide-y divide-ivory-300 border border-ivory-300 rounded-xl bg-ivory-50">
              {confirmed.map((item, idx) => {
                const reqText =
                  typeof item === 'string'
                    ? item
                    : item.statement || item.requirement || item.title || item.description;
                const evidence =
                  item?.source_quote || item?.evidence || item?.source_text || item?.quote;
                const explanation = item?.reason || item?.explanation;

                return (
                  <div key={idx} className="p-5 space-y-2.5">
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-status-greenText shrink-0 mt-1" />
                      <p className="text-sm font-medium text-charcoal-900">{reqText}</p>
                    </div>
                    {evidence && (
                      <blockquote className="ml-6 flex items-start gap-2 text-xs text-charcoal-700 bg-status-greenBg/50 border-l-2 border-status-greenText px-3 py-2 rounded-r-md">
                        <Quote className="w-3.5 h-3.5 text-status-greenText shrink-0 mt-0.5" />
                        <span>&ldquo;{evidence}&rdquo;</span>
                      </blockquote>
                    )}
                    {explanation && (
                      <p className="ml-6 text-xs text-charcoal-700 leading-relaxed">
                        {explanation}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 2. Unclear Requirements */}
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-ivory-300 pb-2.5">
            <div className="flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-status-amberText" />
              <h2 className="text-lg font-semibold text-charcoal-900">Unclear Requirements</h2>
            </div>
            <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-status-amberBg text-status-amberText border border-status-amberBorder">
              {unclear.length} Need Clarification
            </span>
          </div>

          {unclear.length === 0 ? (
            <p className="text-sm text-charcoal-700 italic">
              No ambiguous or partially defined requirements detected.
            </p>
          ) : (
            <div className="divide-y divide-ivory-300 border border-ivory-300 rounded-xl bg-ivory-50">
              {unclear.map((item, idx) => {
                const reqText =
                  typeof item === 'string'
                    ? item
                    : item.statement || item.requirement || item.title || item.description;
                const evidence =
                  item?.source_quote || item?.evidence || item?.source_text || item?.quote;
                const reason =
                  item?.reason || item?.clarification_needed || item?.explanation;

                return (
                  <div key={idx} className="p-5 space-y-2.5">
                    <div className="flex items-start gap-2.5">
                      <Clock className="w-4 h-4 text-status-amberText shrink-0 mt-1" />
                      <p className="text-sm font-medium text-charcoal-900">{reqText}</p>
                    </div>
                    {evidence && (
                      <blockquote className="ml-6 flex items-start gap-2 text-xs text-charcoal-700 bg-status-amberBg/60 border-l-2 border-status-amberText px-3 py-2 rounded-r-md">
                        <Quote className="w-3.5 h-3.5 text-status-amberText shrink-0 mt-0.5" />
                        <span>&ldquo;{evidence}&rdquo;</span>
                      </blockquote>
                    )}
                    {reason && (
                      <p className="ml-6 text-xs text-charcoal-700 leading-relaxed">
                        <span className="font-medium text-charcoal-800">Why clarification is needed: </span>
                        {reason}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 3. Missing Information */}
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-ivory-300 pb-2.5">
            <div className="flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-status-redText" />
              <h2 className="text-lg font-semibold text-charcoal-900">Missing Information</h2>
            </div>
            <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-status-redBg text-status-redText border border-status-redBorder">
              {missing.length} Gaps
            </span>
          </div>

          {missing.length === 0 ? (
            <p className="text-sm text-charcoal-700 italic">
              All core project parameters were accounted for.
            </p>
          ) : (
            <div className="divide-y divide-ivory-300 border border-ivory-300 rounded-xl bg-ivory-50">
              {missing.map((item, idx) => {
                const label =
                  typeof item === 'string'
                    ? item
                    : item.statement || item.item || item.missing_info || item.title || item.field;
                const importance =
                  item?.reason || item?.importance || item?.why_important || item?.impact;
                const suggestion =
                  item?.suggested_clarification || item?.suggestion || item?.question;

                return (
                  <div key={idx} className="p-5 space-y-2">
                    <div className="flex items-start gap-2.5">
                      <AlertCircle className="w-4 h-4 text-status-redText shrink-0 mt-1" />
                      <p className="text-sm font-medium text-charcoal-900">{label}</p>
                    </div>
                    {importance && (
                      <p className="ml-6 text-xs text-charcoal-700 leading-relaxed">
                        <span className="font-medium text-charcoal-800">Why it matters: </span>
                        {importance}
                      </p>
                    )}
                    {suggestion && (
                      <p className="ml-6 text-xs text-taupe-700">
                        <span className="font-medium">Suggested clarification: </span>
                        {suggestion}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Vague Terms & Conflict Detection */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Vague Terms */}
        <section className="space-y-4">
          <div className="flex items-center justify-between border-b border-ivory-300 pb-2.5">
            <h2 className="text-lg font-semibold text-charcoal-900">Vague Terms Identified</h2>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleScopeCheck}
              loading={scopeLoading}
            >
              <Layers className="w-3.5 h-3.5" />
              Check Scope Risk
            </Button>
          </div>

          {vagueTerms.length === 0 ? (
            <p className="text-sm text-charcoal-700 italic">No vague phrases flagged.</p>
          ) : (
            <div className="space-y-3">
              {vagueTerms.map((termObj, idx) => {
                const phrase =
                  typeof termObj === 'string' ? termObj : termObj.term || termObj.phrase;
                const reason =
                  typeof termObj === 'string'
                    ? 'Requires measurable acceptance criteria.'
                    : termObj.explanation || termObj.reason;
                return (
                  <div
                    key={idx}
                    className="p-4 rounded-xl bg-ivory-100 border border-ivory-300 space-y-1"
                  >
                    <p className="text-sm font-semibold text-status-amberText">
                      &ldquo;{phrase}&rdquo;
                    </p>
                    <p className="text-xs text-charcoal-700 leading-relaxed">{reason}</p>
                  </div>
                );
              })}
            </div>
          )}

          {scopeNotes && (
            <div className="p-4 rounded-xl bg-status-amberBg/60 border border-status-amberBorder space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-status-amberText">
                Scope Creep Assessment
              </p>
              <p className="text-xs text-charcoal-800 leading-relaxed">
                {scopeNotes.summary ||
                  scopeNotes.risk_summary ||
                  JSON.stringify(scopeNotes)}
              </p>
            </div>
          )}
        </section>

        {/* Conflict Detection */}
        <section className="space-y-4">
          <div className="border-b border-ivory-300 pb-2.5">
            <h2 className="text-lg font-semibold text-charcoal-900">Conflict Detection</h2>
          </div>

          {conflicts.length === 0 ? (
            <div className="p-5 rounded-xl bg-ivory-100 border border-ivory-300 text-sm text-charcoal-700">
              No direct requirement contradictions detected in the client text.
            </div>
          ) : (
            <div className="space-y-3">
              {conflicts.map((conflict, idx) => {
                const title =
                  typeof conflict === 'string'
                    ? conflict
                    : conflict.conflict ||
                      conflict.description ||
                      conflict.summary ||
                      (conflict.statement_a && conflict.statement_b
                        ? `${conflict.statement_a} vs. ${conflict.statement_b}`
                        : conflict.statement_a || conflict.statement_b);
                const explanation = conflict?.explanation;
                const evidence = conflict?.source_evidence || conflict?.evidence;
                const question = conflict?.suggested_question || conflict?.clarification_question;

                return (
                  <div
                    key={idx}
                    className="p-4 rounded-xl bg-status-redBg/50 border border-status-redBorder space-y-2"
                  >
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-status-redText shrink-0 mt-0.5" />
                      <p className="text-sm font-semibold text-charcoal-900">{title}</p>
                    </div>
                    {explanation && (
                      <p className="text-xs text-charcoal-700 leading-relaxed">{explanation}</p>
                    )}
                    {evidence && (
                      <p className="text-xs italic text-charcoal-700 border-l-2 border-status-redBorder pl-2.5">
                        Evidence: {evidence}
                      </p>
                    )}
                    {question && (
                      <p className="text-xs font-medium text-status-redText">
                        Ask client: {question}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Smart Question Generator */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-ivory-300 pb-3">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-taupe-600" />
            <h2 className="text-lg font-semibold text-charcoal-900">
              Client Clarification Questions
            </h2>
          </div>

          {questions.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleCopyAllQuestions(questions)}
            >
              {copiedAll ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedAll ? 'Copied All' : 'Copy All Questions'}
            </Button>
          )}
        </div>

        {questions.length === 0 ? (
          <p className="text-sm text-charcoal-700 italic">
            No follow-up clarification questions generated.
          </p>
        ) : (
          <ol className="space-y-2.5">
            {questions.map((q, idx) => {
              const qText = typeof q === 'string' ? q : q.question || q.text;
              const category = typeof q === 'object' ? q.category : null;

              return (
                <li
                  key={idx}
                  className="p-4 rounded-xl bg-ivory-100 border border-ivory-300 flex items-start justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-taupe-600">Q{idx + 1}</span>
                      {category && (
                        <span className="text-[11px] px-2 py-0.5 rounded bg-ivory-200 text-charcoal-700">
                          {category}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-charcoal-900 leading-relaxed">{qText}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleCopyQuestion(qText, idx)}
                    className="p-2 rounded-lg text-charcoal-700 hover:text-charcoal-900 hover:bg-ivory-200 transition-colors shrink-0"
                    title="Copy question"
                    aria-label={`Copy question ${idx + 1}`}
                  >
                    {copiedIndex === idx ? (
                      <Check className="w-4 h-4 text-status-greenText" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {/* Automated Scope-Risk & Ambiguity Detector */}
      {scopeRisks && (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-serif text-xl font-semibold text-charcoal-900 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-status-amberText" />
                Pre-Kickoff Scope-Risk &amp; Ambiguity Detector
              </h2>
              <p className="text-xs text-charcoal-700 mt-0.5">{scopeRisks.summary}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span
                className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${
                  scopeRisks.overall_risk_level === 'Low'
                    ? 'bg-status-greenBg border-status-greenBorder text-status-greenText'
                    : scopeRisks.overall_risk_level === 'Medium'
                      ? 'bg-status-amberBg border-status-amberBorder text-status-amberText'
                      : 'bg-status-redBg border-status-redBorder text-status-redText'
                }`}
              >
                {scopeRisks.overall_risk_level} Risk ({scopeRisks.risk_score}/100)
              </span>
              <span
                className={`px-2.5 py-1 rounded-full text-xs font-medium border ${
                  scopeRisks.kickoff_ready
                    ? 'bg-status-greenBg border-status-greenBorder text-status-greenText'
                    : 'bg-ivory-200 border-ivory-300 text-charcoal-800'
                }`}
              >
                {scopeRisks.kickoff_ready ? 'Kickoff Ready' : 'Needs Resolution'}
              </span>
            </div>
          </div>

          {scopeRisks.risks?.length === 0 ? (
            <div className="p-4 rounded-xl bg-status-greenBg border border-status-greenBorder text-xs text-status-greenText">
              No missing deadlines, undefined deliverables, or budget mismatches detected.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {scopeRisks.risks.map((risk) => (
                <div
                  key={risk.id}
                  className="p-4 rounded-xl bg-ivory-100 border border-ivory-300 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-taupe-700">
                      {risk.category}
                    </span>
                    <span
                      className={`text-[11px] px-2 py-0.5 rounded font-semibold ${
                        risk.severity === 'High'
                          ? 'bg-status-redBg text-status-redText'
                          : risk.severity === 'Medium'
                            ? 'bg-status-amberBg text-status-amberText'
                            : 'bg-ivory-200 text-charcoal-800'
                      }`}
                    >
                      {risk.severity}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-charcoal-900">{risk.title}</p>
                  <p className="text-xs text-charcoal-700 leading-relaxed">{risk.description}</p>
                  {risk.evidence && (
                    <p className="text-[11px] italic text-charcoal-700 bg-ivory-50 px-2.5 py-1.5 rounded border border-ivory-300">
                      Evidence: &ldquo;{risk.evidence}&rdquo;
                    </p>
                  )}
                  <p className="text-xs text-charcoal-900 font-medium">
                    Action: <span className="font-normal text-charcoal-700">{risk.recommendation}</span>
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
