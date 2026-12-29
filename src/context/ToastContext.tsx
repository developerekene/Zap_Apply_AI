import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export type ToastType = 'success' | 'error';

export interface ToastItem {
  id: string;
  type: ToastType;
  title?: string;
  message: string;
}

interface ToastContextValue {
  showToast: (type: ToastType, message: string, title?: string) => void;
  success: (message: string, title?: string) => void;
  error: (message: string, title?: string) => void;
  dismiss: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const dismiss = useCallback((id: string) => {
    const existing = timersRef.current.get(id);
    if (existing) {
      clearTimeout(existing);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (type: ToastType, message: string, title?: string) => {
      const trimmed = (message || '').trim();
      if (!trimmed) return;

      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const durationMs = type === 'error' ? 6000 : 4200;

      setToasts((prev) => {
        const next = [{ id, type, title, message: trimmed }, ...prev];
        // Keep at most 4 visible toasts so top-right stays clean
        return next.slice(0, 4);
      });

      const timer = setTimeout(() => {
        dismiss(id);
      }, durationMs);
      timersRef.current.set(id, timer);
    },
    [dismiss]
  );

  const success = useCallback(
    (message: string, title?: string) => showToast('success', message, title),
    [showToast]
  );

  const error = useCallback(
    (message: string, title?: string) => showToast('error', message, title),
    [showToast]
  );

  return (
    <ToastContext.Provider value={{ showToast, success, error, dismiss }}>
      {children}

      {/* Top-Right Global Toast Viewport */}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="fixed top-4 right-4 z-[60] flex flex-col gap-2.5 w-[calc(100vw-2rem)] max-w-sm pointer-events-none"
      >
        {toasts.map((item) => {
          const isSuccess = item.type === 'success';
          return (
            <div
              key={item.id}
              role={isSuccess ? 'status' : 'alert'}
              className={`pointer-events-auto rounded-2xl px-4 py-3.5 shadow-xl border flex items-start gap-3 transition-all duration-200 ${
                isSuccess
                  ? 'bg-emerald-600 text-white border-emerald-500 shadow-emerald-950/25'
                  : 'bg-rose-600 text-white border-rose-500 shadow-rose-950/25'
              }`}
            >
              {isSuccess ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-100 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-5 h-5 text-rose-100 shrink-0 mt-0.5" />
              )}

              <div className="flex-1 min-w-0 space-y-0.5">
                {item.title && (
                  <p className="font-display text-xs font-bold tracking-wide uppercase text-white/95">
                    {item.title}
                  </p>
                )}
                <p className="text-xs sm:text-sm font-medium leading-snug text-white break-words">
                  {item.message}
                </p>
              </div>

              <button
                type="button"
                onClick={() => dismiss(item.id)}
                className="shrink-0 -mr-1 -mt-0.5 p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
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
};

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}
