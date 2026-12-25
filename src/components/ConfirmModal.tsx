import { useEffect, type ReactNode } from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string | ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'warning' | 'cyan';
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        onConfirm();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onCancel, onConfirm]);

  if (!open) return null;

  const toneClasses = {
    danger: {
      iconBg: 'bg-[#FF3366]/15 text-[#FF3366] border-[#FF3366]/30',
      confirmBtn: 'bg-[#FF3366] hover:bg-[#E62255] text-white',
    },
    warning: {
      iconBg: 'bg-[#FF9F1C]/15 text-[#FF9F1C] border-[#FF9F1C]/35',
      confirmBtn: 'bg-[#FF9F1C] hover:bg-[#E88D0F] text-[#060706]',
    },
    cyan: {
      iconBg: 'bg-[#CCFF00]/15 text-[#CCFF00] border-[#CCFF00]/30',
      confirmBtn: 'bg-[#CCFF00] hover:bg-[#A3E635] text-[#060706]',
    },
  }[tone];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#030403]/80 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[#262D24] bg-[#111411] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className={`flex h-10 w-10 items-center justify-center rounded-xl border ${toneClasses.iconBg}`}>
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h3 id="confirm-modal-title" className="text-base font-semibold text-[#F7F8F5]">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close modal"
            className="rounded-lg p-1 text-[#9CA698] transition hover:bg-[#262D24]/60 hover:text-[#F7F8F5]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 text-sm leading-relaxed text-[#9CA698]">{description}</div>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-[#262D24] bg-[#060706]/60 px-4 py-2 text-sm font-medium text-[#F7F8F5] transition hover:bg-[#262D24]/50 focus:outline-none focus:ring-2 focus:ring-[#CCFF00]/50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition focus:outline-none focus:ring-2 focus:ring-white/40 ${toneClasses.confirmBtn}`}
          >
            {confirmLabel}
          </button>
        </div>
        <p className="mt-3 text-[11px] text-[#9CA698]/70">
          Press <kbd className="rounded border border-[#262D24] px-1 py-0.5 font-mono text-[10px]">Enter</kbd> to confirm or{' '}
          <kbd className="rounded border border-[#262D24] px-1 py-0.5 font-mono text-[10px]">Esc</kbd> to cancel.
        </p>
      </div>
    </div>
  );
}
