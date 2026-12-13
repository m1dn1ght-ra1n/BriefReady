import React, { createContext, useContext, useState, useCallback } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback((message, type = 'info', duration = 4000) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    if (duration > 0) {
      setTimeout(() => removeToast(id), duration);
    }
  }, [removeToast]);

  const toast = {
    success: (msg, dur) => addToast(msg, 'success', dur),
    error: (msg, dur) => addToast(msg, 'error', dur ?? 5500),
    info: (msg, dur) => addToast(msg, 'info', dur),
  };

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div
        aria-live="polite"
        className="no-print fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none"
      >
        {toasts.map((t) => {
          const styles = {
            success: 'bg-[#131A22] border-[#66FCF1]/40 text-white',
            error: 'bg-[#131A22] border-[#E27D7D]/45 text-white',
            info: 'bg-[#131A22] border-[#232D3B] text-white',
          }[t.type] || 'bg-[#131A22] border-[#232D3B] text-white';

          const Icon = {
            success: <CheckCircle2 className="w-4 h-4 text-[#66FCF1] shrink-0" />,
            error: <AlertCircle className="w-4 h-4 text-[#E27D7D] shrink-0" />,
            info: <Info className="w-4 h-4 text-[#45A29E] shrink-0" />,
          }[t.type];

          return (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-lg border shadow-elevated transition-all duration-200 ${styles}`}
            >
              <div className="mt-0.5">{Icon}</div>
              <p className="text-sm leading-snug flex-1 text-[#C5C6C7]">{t.message}</p>
              <button
                type="button"
                onClick={() => removeToast(t.id)}
                className="text-[#8B96A5] hover:text-white transition-colors"
                aria-label="Dismiss notification"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
