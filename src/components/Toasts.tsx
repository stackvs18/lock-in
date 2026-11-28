import { useEffect } from 'react';
import { useToasts, type Toast } from '@/store/toasts';

const LIFETIME = 5000;

export function Toasts() {
  const toasts = useToasts((s) => s.toasts);
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 z-50 flex flex-col items-center gap-2 px-4" style={{ bottom: 'calc(6.25rem + var(--safe-bottom))' }}>
      {toasts.map((t) => (
        <ToastItem key={t.id} toast={t} />
      ))}
    </div>
  );
}

function ToastItem({ toast }: { toast: Toast }) {
  const dismiss = useToasts((s) => s.dismiss);

  useEffect(() => {
    const timer = setTimeout(() => dismiss(toast.id), toast.duration ?? LIFETIME);
    return () => clearTimeout(timer);
  }, [toast.id, toast.duration, dismiss]);

  return (
    <div className="pointer-events-auto flex w-full max-w-[520px] animate-[sheet-up_280ms_cubic-bezier(0.22,1,0.36,1)] items-center gap-2 rounded-full bg-fg py-1.5 pr-1.5 pl-5 text-bg shadow-[0_12px_32px_-12px_rgb(0_0_0/0.55)]">
      <p className="min-w-0 flex-1 truncate text-[14px]">
        <span className="font-medium">{toast.title}</span>
        {toast.body && <span className="opacity-60"> · {toast.body}</span>}
      </p>
      {toast.action && (
        <button
          type="button"
          onClick={() => {
            toast.action!.run();
            dismiss(toast.id);
          }}
          className="press h-9 shrink-0 rounded-full bg-bg px-4 text-[13px] font-semibold text-fg"
        >
          {toast.action.label}
        </button>
      )}
      <button type="button" aria-label="Dismiss" onClick={() => dismiss(toast.id)} className="h-8 shrink-0 px-2 opacity-60">
        ×
      </button>
    </div>
  );
}
