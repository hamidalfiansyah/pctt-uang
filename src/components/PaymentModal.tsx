import React, { useEffect, useState } from 'react';
import { Modal } from './ui/Modal';
import { ConfirmDialog } from './ui/ConfirmDialog';
import { LocalDataError, createPayment, updatePayment } from '../lib/localStore';
import {
  formatDigitsInput,
  formatRupiah,
  parseDigitsInput,
  todayISO,
} from '../lib/format';
import type { PaymentMethod, PaymentRecord } from '../types';

export interface PaymentModalContext {
  mode: 'create' | 'edit';
  personId?: number;
  personName?: string;
  categoryId?: number;
  categoryName?: string;
  targetAmount?: number;
  currentPaid?: number;
  payment?: PaymentRecord;
}

interface PaymentModalProps {
  open: boolean;
  onClose: () => void;
  context: PaymentModalContext | null;
  onSaved: (message: string) => void;
  onError: (message: string) => void;
}

const METHODS: PaymentMethod[] = ['Tunai', 'Transfer', 'Lainnya'];

export function PaymentModal({
  open,
  onClose,
  context,
  onSaved,
  onError,
}: PaymentModalProps) {
  const [amountInput, setAmountInput] = useState('');
  const [paymentDate, setPaymentDate] = useState(todayISO());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Tunai');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [overpaymentConfirm, setOverpaymentConfirm] = useState<{
    currentPaid: number;
    targetAmount: number;
    newTotal: number;
    overpaymentAmount: number;
  } | null>(null);

  useEffect(() => {
    if (!open || !context) return;
    setFormError(null);
    setOverpaymentConfirm(null);

    if (context.mode === 'edit' && context.payment) {
      setAmountInput(formatDigitsInput(String(context.payment.amount)));
      setPaymentDate(context.payment.paymentDate);
      setPaymentMethod(context.payment.paymentMethod);
      setDescription(context.payment.description);
    } else {
      const remaining =
        context.targetAmount !== undefined && context.currentPaid !== undefined
          ? Math.max(0, context.targetAmount - context.currentPaid)
          : 0;
      setAmountInput(remaining > 0 ? formatDigitsInput(String(remaining)) : '');
      setPaymentDate(todayISO());
      setPaymentMethod('Tunai');
      setDescription('');
    }
  }, [open, context]);

  if (!context) return null;

  const isEdit = context.mode === 'edit' && context.payment;
  const personName = isEdit ? context.payment!.personName : context.personName ?? '';
  const categoryName = isEdit ? context.payment!.categoryName : context.categoryName ?? '';
  const remaining =
    context.targetAmount !== undefined && context.currentPaid !== undefined
      ? Math.max(0, context.targetAmount - context.currentPaid)
      : null;

  const submitPayment = async (confirmOverpayment: boolean) => {
    const numericAmount = parseDigitsInput(amountInput);
    if (!numericAmount || numericAmount <= 0) {
      setFormError('Nominal pembayaran harus lebih besar dari Rp0.');
      return;
    }
    if (!paymentDate) {
      setFormError('Tanggal pembayaran wajib diisi.');
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      if (isEdit && context.payment) {
        updatePayment(context.payment.id, {
          amount: numericAmount,
          paymentDate,
          paymentMethod,
          description: description.trim(),
          confirmOverpayment,
        });
        setOverpaymentConfirm(null);
        onSaved('Transaksi pembayaran berhasil diperbarui.');
        onClose();
      } else {
        if (!context.personId || !context.categoryId) {
          setFormError('Peserta dan kategori harus dipilih.');
          return;
        }
        createPayment({
          personId: context.personId,
          categoryId: context.categoryId,
          amount: numericAmount,
          paymentDate,
          paymentMethod,
          description: description.trim(),
          confirmOverpayment,
        });
        setOverpaymentConfirm(null);
        onSaved(
          `Pembayaran ${formatRupiah(numericAmount)} untuk ${personName} berhasil dicatat.`,
        );
        onClose();
      }
    } catch (err) {
      if (
        err instanceof LocalDataError &&
        err.code === 'OVERPAYMENT_CONFIRMATION_REQUIRED' &&
        err.details
      ) {
        setOverpaymentConfirm({
          currentPaid: Number(err.details.currentPaid ?? 0),
          targetAmount: Number(err.details.targetAmount ?? 0),
          newTotal: Number(err.details.newTotal ?? 0),
          overpaymentAmount: Number(err.details.overpaymentAmount ?? 0),
        });
        return;
      }
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan pembayaran.';
      setFormError(msg);
      onError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const formId = 'payment-modal-form';

  return (
    <>
      <Modal
        open={open}
        onClose={submitting ? () => {} : onClose}
        title={isEdit ? 'Edit Transaksi Pembayaran' : 'Catat Pembayaran'}
        subtitle={`${personName} · ${categoryName}`}
        maxWidthClass="max-w-md"
        footer={
          <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center sm:justify-end">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="min-h-[46px] sm:min-h-[42px] rounded-xl sm:rounded-lg border border-[#232E25] px-4 text-sm font-medium text-[#CBD4CD] transition-colors active:bg-[#1B241D] hover:bg-[#1B241D] hover:text-[#F4F7F4] disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              form={formId}
              disabled={submitting}
              className="min-h-[46px] sm:min-h-[42px] rounded-xl sm:rounded-lg bg-[#7CFC00] px-5 text-sm font-semibold text-[#090C0A] transition-colors active:bg-[#6EE000] hover:bg-[#6EE000] disabled:opacity-60"
            >
              {submitting
                ? 'Menyimpan...'
                : isEdit
                  ? 'Simpan Perubahan'
                  : 'Simpan'}
            </button>
          </div>
        }
      >
        <form
          id={formId}
          onSubmit={(e) => {
            e.preventDefault();
            void submitPayment(false);
          }}
          className="space-y-4"
        >
          {!isEdit &&
          context.targetAmount !== undefined &&
          context.currentPaid !== undefined ? (
            <div className="grid grid-cols-3 gap-1 rounded-xl border border-[#232E25] bg-[#0D110E] p-3 text-center">
              <div className="min-w-0 px-0.5">
                <div className="text-[11px] text-[#8C9B8F]">Target</div>
                <div className="mt-0.5 font-mono tabular-nums text-[11px] sm:text-xs font-medium text-[#F4F7F4] truncate">
                  {formatRupiah(context.targetAmount)}
                </div>
              </div>
              <div className="min-w-0 border-x border-[#232E25] px-1">
                <div className="text-[11px] text-[#8C9B8F]">Dibayar</div>
                <div className="mt-0.5 font-mono tabular-nums text-[11px] sm:text-xs font-medium text-[#7CFC00] truncate">
                  {formatRupiah(context.currentPaid)}
                </div>
              </div>
              <div className="min-w-0 px-0.5">
                <div className="text-[11px] text-[#8C9B8F]">Sisa</div>
                <div className="mt-0.5 font-mono tabular-nums text-[11px] sm:text-xs font-medium text-amber-400 truncate">
                  {formatRupiah(remaining ?? 0)}
                </div>
              </div>
            </div>
          ) : null}

          {formError ? (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
              {formError}
            </div>
          ) : null}

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#CBD4CD]">
              Nominal Pembayaran (Rp)
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-sm text-[#8C9B8F]">
                Rp
              </span>
              <input
                type="text"
                inputMode="numeric"
                required
                value={amountInput}
                onChange={(e) => setAmountInput(formatDigitsInput(e.target.value))}
                placeholder="0"
                className="w-full min-h-[48px] rounded-xl border border-[#232E25] bg-[#0D110E] pl-10 pr-3.5 font-mono tabular-nums text-lg font-semibold text-[#F4F7F4] placeholder-[#5B685E] outline-none transition-colors focus:border-[#7CFC00]"
              />
            </div>
            {!isEdit && remaining !== null && remaining > 0 ? (
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setAmountInput(formatDigitsInput(String(remaining)))}
                  className="min-h-[38px] rounded-lg border border-[#232E25] bg-[#161D17] px-3 py-1.5 text-xs font-medium text-[#CBD4CD] active:border-[#7CFC00]/60 active:text-[#7CFC00] hover:border-[#7CFC00]/50 hover:text-[#7CFC00]"
                >
                  Lunas ({formatRupiah(remaining)})
                </button>
                {remaining >= 100000 ? (
                  <button
                    type="button"
                    onClick={() =>
                      setAmountInput(
                        formatDigitsInput(String(Math.round(remaining / 2))),
                      )
                    }
                    className="min-h-[38px] rounded-lg border border-[#232E25] bg-[#161D17] px-3 py-1.5 text-xs font-medium text-[#CBD4CD] active:border-[#7CFC00]/60 active:text-[#7CFC00] hover:border-[#7CFC00]/50 hover:text-[#7CFC00]"
                  >
                    50% ({formatRupiah(Math.round(remaining / 2))})
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#CBD4CD]">
                Tanggal Pembayaran
              </label>
              <input
                type="date"
                required
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full min-h-[46px] rounded-xl border border-[#232E25] bg-[#0D110E] px-3 font-mono text-base sm:text-sm text-[#F4F7F4] outline-none transition-colors focus:border-[#7CFC00]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#CBD4CD]">
                Metode Pembayaran
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full min-h-[46px] rounded-xl border border-[#232E25] bg-[#0D110E] px-3 text-base sm:text-sm text-[#F4F7F4] outline-none transition-colors focus:border-[#7CFC00]"
              >
                {METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#CBD4CD]">
              Keterangan (opsional)
            </label>
            <input
              type="text"
              maxLength={300}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Contoh: Cicilan tahap 1"
              className="w-full min-h-[46px] rounded-xl border border-[#232E25] bg-[#0D110E] px-3 text-base sm:text-sm text-[#F4F7F4] placeholder-[#5B685E] outline-none transition-colors focus:border-[#7CFC00]"
            />
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(overpaymentConfirm)}
        onClose={() => setOverpaymentConfirm(null)}
        onConfirm={() => submitPayment(true)}
        title="Konfirmasi Kelebihan Pembayaran"
        variant="accent"
        loading={submitting}
        confirmLabel="Tetap Catat Lebih Bayar"
        description={`Nominal ini membuat total pembayaran ${personName} pada ${categoryName} melebihi target. Lanjutkan dan catat sebagai kelebihan pembayaran?`}
        details={
          overpaymentConfirm
            ? [
                {
                  label: 'Target saat ini',
                  value: formatRupiah(overpaymentConfirm.targetAmount),
                },
                {
                  label: 'Sudah dibayar sebelumnya',
                  value: formatRupiah(overpaymentConfirm.currentPaid),
                },
                {
                  label: 'Total setelah disimpan',
                  value: formatRupiah(overpaymentConfirm.newTotal),
                },
                {
                  label: 'Kelebihan pembayaran',
                  value: formatRupiah(overpaymentConfirm.overpaymentAmount),
                },
              ]
            : undefined
        }
      />
    </>
  );
}
