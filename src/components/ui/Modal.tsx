import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  maxWidthClass = 'max-w-lg',
  footer,
  children,
}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center pt-[calc(env(safe-area-inset-top,0px)+1.5rem)] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-xs"
        onClick={onClose}
      />
      <div
        className={`relative z-10 flex w-full ${maxWidthClass} max-h-full sm:max-h-[90dvh] flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl border-t sm:border border-[#E4E4E7] bg-white text-[#0A0A0B] shadow-xl shadow-black/10 animate-sheet-up sm:animate-fade-up`}
      >
        {/* Pinned Header + mobile grab handle */}
        <div className="shrink-0 border-b border-[#E4E4E7] bg-white">
          <div className="sm:hidden flex justify-center pt-2.5 pb-1">
            <div className="h-1 w-10 rounded-full bg-[#D4D4D8]" />
          </div>
          <div className="flex items-center justify-between gap-3 px-4 pt-2 pb-3 sm:px-5 sm:py-4">
            <div className="min-w-0">
              <h2 className="font-display text-base font-semibold tracking-tight text-[#0A0A0B] truncate">
                {title}
              </h2>
              {subtitle ? (
                <p className="mt-0.5 text-xs text-[#52525B] truncate">{subtitle}</p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup dialog"
              className="flex h-11 w-11 sm:h-9 sm:w-9 -mr-1.5 sm:mr-0 shrink-0 items-center justify-center rounded-xl sm:rounded-lg text-[#52525B] transition-colors active:bg-[#EAEAEF] hover:bg-[#EAEAEF] hover:text-[#0A0A0B]"
            >
              <X className="h-5 w-5 sm:h-4 sm:w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable body (min-h-0 keeps header & footer pinned on mobile browsers) */}
        <div
          className={`flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y p-4 sm:p-5 ${
            footer ? '' : 'pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:pb-5'
          }`}
        >
          {children}
        </div>

        {/* Optional pinned bottom sheet footer for thumb-zone actions */}
        {footer ? (
          <div className="shrink-0 border-t border-[#E4E4E7] bg-white px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] sm:px-5 sm:py-4 sm:pb-4">
            {footer}
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
