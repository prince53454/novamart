import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { CheckCircle2, AlertTriangle, Info, XCircle } from 'lucide-react';

const ToastContext = createContext(null);
let counter = 0;

const icons = {
  success: CheckCircle2,
  error: XCircle,
  info: Info,
  warning: AlertTriangle,
};

const tones = {
  success: 'border-success/30 text-ink',
  error: 'border-danger/30 text-ink',
  info: 'border-line text-ink',
  warning: 'border-warn/40 text-ink',
};

const iconTones = {
  success: 'text-success',
  error: 'text-danger',
  info: 'text-brand',
  warning: 'text-warn',
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const push = useCallback(
    (message, type = 'success', ms = 4000) => {
      const id = ++counter;
      setToasts((t) => [...t.slice(-3), { id, message, type }]);
      window.setTimeout(() => dismiss(id), ms);
      return id;
    },
    [dismiss]
  );

  const value = useMemo(
    () => ({
      toast: push,
      success: (m) => push(m, 'success'),
      error: (m) => push(m, 'error', 5000),
      info: (m) => push(m, 'info'),
    }),
    [push]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none fixed inset-x-4 bottom-4 z-[80] flex flex-col items-center gap-2 sm:left-auto sm:right-6 sm:items-end"
      >
        {toasts.map((t) => {
          const Icon = icons[t.type] || Info;
          return (
            <div
              key={t.id}
              className={`pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border bg-white p-3.5 shadow-lift animate-fade-up ${tones[t.type]}`}
            >
              <Icon size={18} className={`mt-0.5 shrink-0 ${iconTones[t.type]}`} />
              <p className="flex-1 text-[13px] leading-5">{t.message}</p>
              <button
                onClick={() => dismiss(t.id)}
                className="text-muted transition hover:text-ink"
                aria-label="Dismiss message"
              >
                <XCircle size={16} />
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
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
