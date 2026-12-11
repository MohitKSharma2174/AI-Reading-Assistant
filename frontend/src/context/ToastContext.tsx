'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

export type ToastVariant = 'success' | 'info' | 'warning' | 'error';

export interface ToastInput {
  title?: string;
  message: string;
  variant?: ToastVariant;
  duration?: number;
}

interface ToastItem {
  id: string;
  title?: string;
  message: string;
  variant: ToastVariant;
  duration: number;
  exiting: boolean;
}

interface ToastFunction {
  (input: string | ToastInput): void;
  success: (message: string, title?: string) => void;
  info: (message: string, title?: string) => void;
  warning: (message: string, title?: string) => void;
  error: (message: string, title?: string) => void;
}

interface ToastContextType {
  toast: ToastFunction;
  dismissToast: (id: string) => void;
}

const DEFAULT_DURATION_MS = 3200;
const EXIT_ANIMATION_MS = 220;
const MAX_VISIBLE_TOASTS = 4;

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const clearItemTimer = useCallback((id: string) => {
    const existing = timersRef.current.get(id);
    if (existing) {
      clearTimeout(existing);
      timersRef.current.delete(id);
    }
  }, []);

  const dismissToast = useCallback(
    (id: string) => {
      clearItemTimer(id);
      setToasts((prev) =>
        prev.map((item) => (item.id === id ? { ...item, exiting: true } : item))
      );

      const removeTimer = setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
        timersRef.current.delete(id);
      }, EXIT_ANIMATION_MS);

      timersRef.current.set(id, removeTimer);
    },
    [clearItemTimer]
  );

  const addToast = useCallback(
    (input: string | ToastInput) => {
      const normalized: ToastInput =
        typeof input === 'string' ? { message: input, variant: 'info' } : input;

      const variant: ToastVariant = normalized.variant ?? 'info';
      const duration = normalized.duration ?? DEFAULT_DURATION_MS;
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      setToasts((prev) => {
        const next: ToastItem[] = [
          ...prev,
          {
            id,
            title: normalized.title,
            message: normalized.message,
            variant,
            duration,
            exiting: false,
          },
        ];
        if (next.length > MAX_VISIBLE_TOASTS) {
          const overflow = next.slice(0, next.length - MAX_VISIBLE_TOASTS);
          overflow.forEach((old) => clearItemTimer(old.id));
          return next.slice(next.length - MAX_VISIBLE_TOASTS);
        }
        return next;
      });

      if (duration > 0) {
        const autoDismissTimer = setTimeout(() => {
          dismissToast(id);
        }, duration);
        timersRef.current.set(id, autoDismissTimer);
      }
    },
    [clearItemTimer, dismissToast]
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const toast = useMemo<ToastFunction>(() => {
    const fn = ((input: string | ToastInput) => addToast(input)) as ToastFunction;
    fn.success = (message: string, title?: string) =>
      addToast({ message, title, variant: 'success' });
    fn.info = (message: string, title?: string) =>
      addToast({ message, title, variant: 'info' });
    fn.warning = (message: string, title?: string) =>
      addToast({ message, title, variant: 'warning' });
    fn.error = (message: string, title?: string) =>
      addToast({ message, title, variant: 'error' });
    return fn;
  }, [addToast]);

  return (
    <ToastContext.Provider value={{ toast, dismissToast }}>
      {children}

      {/* Top-right toast stack: never collides with bottom-right Reading Assistant */}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="fixed top-5 right-5 z-[60] flex flex-col gap-2.5 w-[calc(100vw-2.5rem)] max-w-sm pointer-events-none"
      >
        {toasts.map((item) => {
          const isError = item.variant === 'error';
          const isWarning = item.variant === 'warning';

          const leftAccentClass = isError
            ? 'border-l-[var(--danger-text)]'
            : isWarning
            ? 'border-l-[var(--warning-text)]'
            : 'border-l-[var(--accent-brand)]';

          const iconColorClass = isError
            ? 'text-[var(--danger-text)]'
            : isWarning
            ? 'text-[var(--warning-text)]'
            : 'text-[var(--accent-brand)]';

          const IconComponent = isError
            ? AlertCircle
            : isWarning
            ? AlertTriangle
            : item.variant === 'success'
            ? CheckCircle2
            : Info;

          return (
            <div
              key={item.id}
              role={isError ? 'alert' : 'status'}
              className={`pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-xl shadow-lg border border-l-[3px] ${leftAccentClass} transition-all duration-200 ${
                item.exiting
                  ? 'opacity-0 translate-x-3 scale-[0.98]'
                  : 'opacity-100 translate-x-0 scale-100 animate-toastSlideIn'
              }`}
              style={{
                backgroundColor: 'var(--bg-card)',
                borderTopColor: 'var(--border-subtle)',
                borderRightColor: 'var(--border-subtle)',
                borderBottomColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <IconComponent className={`w-4 h-4 shrink-0 mt-0.5 ${iconColorClass}`} />

              <div className="flex-1 min-w-0">
                {item.title && (
                  <p className="text-[11px] font-bold uppercase tracking-wider text-muted mb-0.5">
                    {item.title}
                  </p>
                )}
                <p className="text-xs font-medium leading-relaxed text-[var(--text-primary)] break-words">
                  {item.message}
                </p>
              </div>

              <button
                type="button"
                onClick={() => dismissToast(item.id)}
                aria-label="Close notification"
                className="p-0.5 rounded-md text-muted hover:text-[var(--text-primary)] hover:bg-foreground/5 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5 icon-close-rotate" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
}
