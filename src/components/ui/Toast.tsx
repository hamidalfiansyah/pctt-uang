import React from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export interface ToastItem {
  id: number;
  type: 'success' | 'error';
  message: string;
}

interface ToastContainerProps {
  items: ToastItem[];
  onDismiss: (id: number) => void;
}

export function ToastContainer({ items, onDismiss }: ToastContainerProps) {
  if (items.length === 0) return null;

  return (
    <div
      className="fixed top-[calc(env(safe-area-inset-top,0px)+3.5rem)] left-3.5 right-3.5 sm:top-4 sm:left-auto sm:right-4 z-[60] flex sm:w-full sm:max-w-sm flex-col gap-2 pointer-events-none"
      aria-live="polite"
    >
      {items.map((item) => (
        <div
          key={item.id}
          className="pointer-events-auto flex items-center gap-2.5 rounded-xl border border-[#232E25] bg-[#161D17]/95 backdrop-blur-md pl-3.5 pr-1.5 py-2 text-sm text-[#F4F7F4] shadow-lg animate-fade-up"
        >
          {item.type === 'success' ? (
            <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-[#7CFC00]" />
          ) : (
            <AlertCircle className="h-4.5 w-4.5 shrink-0 text-red-400" />
          )}
          <span className="flex-1 py-1 leading-snug text-[#E8EEE9]">{item.message}</span>
          <button
            type="button"
            onClick={() => onDismiss(item.id)}
            aria-label="Tutup notifikasi"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[#8C9B8F] active:bg-[#232E25] hover:text-[#F4F7F4]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
