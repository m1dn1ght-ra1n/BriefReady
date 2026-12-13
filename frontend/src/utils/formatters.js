export function formatDate(dateString) {
  if (!dateString) return 'To be confirmed';
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return String(dateString);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function getReadinessMeta(score) {
  const num = Number(score);
  if (score === null || score === undefined || Number.isNaN(num)) {
    return {
      label: 'Pending Analysis',
      colorClass: 'text-[#8B96A5]',
      bgClass: 'bg-[#1F2833] border border-[#232D3B]',
      barClass: 'bg-[#45A29E]',
    };
  }
  if (num >= 75) {
    return {
      label: 'Ready for Scoping',
      colorClass: 'text-[#66FCF1]',
      bgClass: 'bg-[#45A29E]/15 border border-[#66FCF1]/35',
      barClass: 'bg-[#66FCF1]',
    };
  }
  if (num >= 45) {
    return {
      label: 'Needs Clarification',
      colorClass: 'text-[#D1B17A]',
      bgClass: 'bg-[#D1B17A]/15 border border-[#D1B17A]/40',
      barClass: 'bg-[#D1B17A]',
    };
  }
  return {
    label: 'High Ambiguity',
    colorClass: 'text-[#E27D7D]',
    bgClass: 'bg-[#E27D7D]/15 border border-[#E27D7D]/40',
    barClass: 'bg-[#E27D7D]',
  };
}

export function enforceNoGuessValue(value) {
  if (value === null || value === undefined) return 'To be confirmed';
  if (typeof value === 'string' && value.trim() === '') return 'To be confirmed';
  if (Array.isArray(value) && value.length === 0) return ['To be confirmed'];
  return value;
}

export function normalizeErrorMessage(error, fallback = 'An unexpected error occurred. Please try again.') {
  if (!error) return fallback;
  if (error.response) {
    const status = error.response.status;
    const detail = error.response.data?.detail || error.response.data?.message;
    if (status === 401) return 'Your session has expired. Please sign in again.';
    if (status === 403) return 'You do not have permission to perform this action.';
    if (status === 404) return 'The requested project or resource could not be found.';
    if (status === 422) return 'Please check your input and ensure all required fields are valid.';
    if (status === 502 && typeof detail === 'string' && detail.trim()) return detail;
    if (status >= 500) return 'The server encountered an issue processing your request. Please try again shortly.';
    if (typeof detail === 'string') return detail;
  }
  if (error.code === 'ERR_NETWORK' || error.message === 'Network Error') {
    return 'Unable to reach the BriefReady backend server. Verify the API server is running.';
  }
  return fallback;
}
