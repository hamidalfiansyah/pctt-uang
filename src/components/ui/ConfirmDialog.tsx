import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { Modal } from './Modal';

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'accent';
  loading?: boolean;
  details?: { label: string; value: string }[];
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Konfirmasi',
  cancelLabel = 'Batal',
  variant = 'danger',
  loading = false,
  details,
}: ConfirmDialogProps) {
  return (
    <Modal
      open={open}
      onClose={loading ? () => {} : onClose}
      title={title}
      maxWidthClass="max-w-md"
      footer={
        <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center sm:justify-end">
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            className="min-h-[46px] sm:min-h-[42px] rounded-xl sm:rounded-lg border border-[#232E25] bg-transparent px-4 py-2 text-sm font-medium text-[#CBD4CD] transition-colors active:bg-[#1B241D] hover:bg-[#1B241D] hover:text-[#F4F7F4] disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              void onConfirm();
            }}
            className={`min-h-[46px] sm:min-h-[42px] rounded-xl sm:rounded-lg px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-50 ${
              variant === 'danger'
                ? 'bg-red-500 text-white active:bg-red-600 hover:bg-red-400'
                : 'bg-[#7CFC00] text-[#090C0A] active:bg-[#6EE000] hover:bg-[#6EE000]'
            }`}
          >
            {loading ? 'Memproses...' : confirmLabel}
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3">
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
              variant === 'danger'
                ? 'bg-red-500/10 text-red-400'
                : 'bg-[#7CFC00]/10 text-[#7CFC00]'
            }`}
          >
            <AlertTriangle className="h-4 w-4" />
          </div>
          <p className="text-sm leading-relaxed text-[#CBD4CD]">{description}</p>
        </div>

        {details && details.length > 0 ? (
          <div className="divide-y divide-[#232E25] rounded-xl border border-[#232E25] bg-[#0D110E] px-3.5 py-1">
            {details.map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between gap-3 py-2.5 text-xs"
              >
                <span className="text-[#9AA89D] min-w-0">{row.label}</span>
                <span className="font-mono tabular-nums font-medium text-[#F4F7F4] text-right shrink-0">
                  {row.value}
                </span>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
