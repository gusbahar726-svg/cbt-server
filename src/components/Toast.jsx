import React, { useEffect } from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Info, X } from 'lucide-react';

export function Toast({ toast, onClose }) {
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(onClose, 3800);
    return () => clearTimeout(t);
  }, [toast, onClose]);

  if (!toast) return null;

  const styles = {
    success: 'bg-emerald-600 text-white border-emerald-500',
    error: 'bg-rose-600 text-white border-rose-500',
    warning: 'bg-amber-500 text-white border-amber-400',
    info: 'bg-blue-600 text-white border-blue-500',
  };
  const icons = {
    success: CheckCircle2,
    error: XCircle,
    warning: AlertTriangle,
    info: Info,
  };
  const Icon = icons[toast.type] || Info;

  return (
    <div className="fixed bottom-5 right-5 z-50 max-w-sm animate-bounce-in no-print">
      <div
        className={`flex items-start gap-3 px-4 py-3 rounded-xl shadow-xl border ${styles[toast.type] || styles.info}`}
      >
        <Icon className="w-5 h-5 shrink-0 mt-0.5" />
        <p className="text-sm font-medium leading-snug">{toast.message}</p>
        <button onClick={onClose} className="opacity-80 hover:opacity-100 ml-1">
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
