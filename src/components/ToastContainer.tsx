import { CheckCircle2, AlertTriangle, Info, X, XCircle } from 'lucide-react';
import type { ToastMessage } from '../types/content';

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="fixed top-20 right-4 z-[80] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
    >
      {toasts.map((toast) => {
        const icon =
          toast.tone === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
          ) : toast.tone === 'warning' ? (
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
          ) : toast.tone === 'error' ? (
            <XCircle className="w-4 h-4 text-rose-600 shrink-0" aria-hidden="true" />
          ) : (
            <Info className="w-4 h-4 text-brand-700 shrink-0" aria-hidden="true" />
          );

        const borderClass =
          toast.tone === 'success'
            ? 'border-emerald-200'
            : toast.tone === 'warning'
              ? 'border-amber-200'
              : toast.tone === 'error'
                ? 'border-rose-200'
                : 'border-brand-100';

        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto flex items-start gap-2.5 px-4 py-3 bg-white/95 backdrop-blur-md border ${borderClass} shadow-lg bk-btn text-sm text-slate-800`}
          >
            <div className="mt-0.5">{icon}</div>
            <p className="flex-1 leading-snug">{toast.text}</p>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Tutup notifikasi"
              className="p-0.5 text-slate-400 hover:text-slate-700 transition-colors"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
