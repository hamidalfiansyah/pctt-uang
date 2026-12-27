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
            className="min-h-[46px] sm:min-h-[42px] rounded-xl sm:rounded-lg border border-[#E4E4E7] bg-transparent px-4 py-2 text-sm font-medium text-[#27272A] transition-colors active:bg-[#EAEAEF] hover:bg-[#EAEAEF] hover:text-[#0A0A0B] disabled:opacity-50"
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
                ? 'bg-red-600 text-white active:bg-red-700 hover:bg-red-700'
                : 'bg-[#0A0A0B] text-white active:bg-[#27272A] hover:bg-[#27272A]'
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
                ? 'bg-red-50 text-red-600'
                : 'bg-[#F4F4F5] text-[#0A0A0B]'
            }`}
          >
            <AlertTriangle className="h-4 w-4" />
          </div>
          <p className="text-sm leading-relaxed text-[#27272A]">{description}</p>
        </div>

        {details && details.length > 0 ? (
          <div className="divide-y divide-[#E4E4E7] rounded-xl border border-[#E4E4E7] bg-[#F7F7F8] px-3.5 py-1">
            {details.map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between gap-3 py-2.5 text-xs"
              >
                <span className="text-[#52525B] min-w-0">{row.label}</span>
                <span className="font-mono tabular-nums font-medium text-[#0A0A0B] text-right shrink-0">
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
