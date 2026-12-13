import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, RotateCcw, ShieldCheck, AlertCircle } from 'lucide-react';
import Button from '../components/Button';
import { briefService } from '../services/briefService';
import { useToast } from '../context/ToastContext';
import { normalizeErrorMessage } from '../utils/formatters';

const MAX_CHARS = 15000;

export default function CreateBrief() {
  const [title, setTitle] = useState('');
  const [requestText, setRequestText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [statusStep, setStatusStep] = useState('');
  const [validationError, setValidationError] = useState('');

  const navigate = useNavigate();
  const toast = useToast();

  const charCount = requestText.length;

  const handleClear = () => {
    setTitle('');
    setRequestText('');
    setValidationError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    const trimmed = requestText.trim();
    if (!trimmed) {
      setValidationError('Please paste or describe the client project request before submitting.');
      return;
    }
    if (trimmed.length < 20) {
      setValidationError(
        'Please provide a bit more detail (at least 20 characters) so BriefReady can perform a meaningful requirement analysis.'
      );
      return;
    }

    setValidationError('');
    setSubmitting(true);

    try {
      setStatusStep('Saving client request...');
      const payload = {
        title: title.trim() || undefined,
        raw_request_text: trimmed,
        raw_text: trimmed,
        request_text: trimmed,
        content: trimmed,
      };

      const created = await briefService.createRequest(payload);
      const requestId = created?.id || created?.request_id || created?.data?.id;

      if (!requestId) {
        throw new Error('Backend did not return a request identifier.');
      }

      setStatusStep('Analysing requirements under No-Guess Mode...');
      await briefService.runAnalysis(requestId);

      toast.success('Requirement analysis complete.');
      navigate(`/projects/${requestId}/analysis`);
    } catch (err) {
      const msg = normalizeErrorMessage(
        err,
        'Failed to analyse the client request. Please verify your backend connection and try again.'
      );
      setValidationError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
      setStatusStep('');
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="border-b border-[#232D3B] pb-6">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
          Create a New Project Brief
        </h1>
        <p className="mt-1.5 text-sm text-[#C5C6C7]">
          Paste your client&apos;s request below. BriefReady will analyse it and help organise the
          requirements.
        </p>
      </div>

      {validationError && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-[#E27D7D]/15 border border-[#E27D7D]/40 flex items-start gap-3 text-sm text-[#E27D7D]"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{validationError}</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-[#131A22] border border-[#232D3B] rounded-xl p-6 sm:p-8 shadow-soft space-y-6"
      >
        <div>
          <label
            htmlFor="project-title"
            className="block text-xs font-semibold text-[#C5C6C7] mb-1.5"
          >
            Project Reference Title <span className="font-normal text-[#8B96A5]">(Optional)</span>
          </label>
          <input
            id="project-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            disabled={submitting}
            placeholder="e.g., Acme Corp Client Portal Redesign"
            className="w-full px-4 py-2.5 rounded-lg bg-[#0B0C10] border border-[#232D3B] text-sm text-white placeholder:text-[#8B96A5]/60 focus:outline-none focus:border-[#66FCF1] focus:ring-2 focus:ring-[#66FCF1]/20 transition-colors"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="client-request"
              className="block text-xs font-semibold text-[#C5C6C7]"
            >
              Original Client Request
            </label>
            <span className="text-xs font-medium text-[#8B96A5] tabular-nums">
              {charCount.toLocaleString()} / {MAX_CHARS.toLocaleString()}
            </span>
          </div>

          <textarea
            id="client-request"
            rows={12}
            maxLength={MAX_CHARS}
            value={requestText}
            onChange={(e) => {
              setRequestText(e.target.value);
              if (validationError) setValidationError('');
            }}
            disabled={submitting}
            placeholder="Describe the client's project requirements here. Include any available details about features, objectives, deadlines, deliverables and expectations."
            className="w-full p-4 rounded-lg bg-[#0B0C10] border border-[#232D3B] text-sm text-white leading-relaxed placeholder:text-[#8B96A5]/60 focus:outline-none focus:border-[#66FCF1] focus:ring-2 focus:ring-[#66FCF1]/20 resize-y transition-colors"
          />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-[#232D3B]">
          <div className="flex items-center gap-2 text-xs text-[#C5C6C7]">
            <ShieldCheck className="w-4 h-4 text-[#66FCF1] shrink-0" />
            <span>
              No-Guess Mode active: missing details will be flagged as &ldquo;To be confirmed&rdquo;.
            </span>
          </div>

          <div className="flex items-center gap-3 self-end sm:self-auto">
            <Button
              type="button"
              variant="secondary"
              onClick={handleClear}
              disabled={submitting || (!requestText && !title)}
            >
              <RotateCcw className="w-4 h-4" />
              Clear Input
            </Button>

            <Button type="submit" loading={submitting}>
              <Sparkles className="w-4 h-4" />
              {submitting ? statusStep || 'Analysing...' : 'Generate Brief'}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
