import React, { useEffect, useRef, useState } from 'react';
import { History } from 'lucide-react';
import { Modal } from './ui/Modal';
import {
  createOrAssignTarget,
  createPersonInCategory,
  getTargetHistory,
  updateTargetAmount,
} from '../lib/localStore';
import {
  formatDateTimeID,
  formatDigitsInput,
  formatRupiah,
  parseDigitsInput,
} from '../lib/format';
import type { TargetHistoryEntry } from '../types';

export interface TargetModalContext {
  mode: 'create' | 'edit';
  targetId?: number;
  personId?: number;
  personName?: string;
  categoryId?: number;
  categoryName?: string;
  currentTarget?: number;
  availableOptions?: { id: number; name: string; sub?: string }[];
  selectType?: 'person' | 'category';
}

interface TargetModalProps {
  open: boolean;
  onClose: () => void;
  context: TargetModalContext | null;
  onSaved: (message: string) => void;
  onError: (message: string) => void;
}

export function TargetModal({
  open,
  onClose,
  context,
  onSaved,
  onError,
}: TargetModalProps) {
  const [pickExisting, setPickExisting] = useState(false);
  const [selectedId, setSelectedId] = useState<string>('');
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [changeNote, setChangeNote] = useState('');
  const [history, setHistory] = useState<TargetHistoryEntry[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open || !context) return;
    setFormError(null);
    setChangeNote('');
    setNewName('');
    setNewPhone('');
    setNewNotes('');
    setHistory([]);
    // Direct new-participant creation is default when adding from a category.
    setPickExisting(false);

    if (context.mode === 'edit' && context.targetId) {
      setAmountInput(
        context.currentTarget !== undefined
          ? formatDigitsInput(String(context.currentTarget))
          : '',
      );
      setLoadingHistory(true);
      try {
        setHistory(getTargetHistory(context.targetId));
      } catch {
        setHistory([]);
      } finally {
        setLoadingHistory(false);
      }
    } else {
      setSelectedId(
        context.availableOptions && context.availableOptions.length > 0
          ? String(context.availableOptions[0].id)
          : '',
      );
      setAmountInput('');
      if (context.selectType === 'person') {
        window.setTimeout(() => nameInputRef.current?.focus(), 60);
      }
    }
  }, [open, context]);

  if (!context) return null;

  const isEdit = context.mode === 'edit';
  const isNewPersonInCategory =
    !isEdit && context.selectType === 'person' && !pickExisting;
  const hasExistingOptions =
    Boolean(context.availableOptions) && (context.availableOptions?.length ?? 0) > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = parseDigitsInput(amountInput);
    if (!numericAmount || numericAmount <= 0) {
      setFormError('Nominal target harus lebih besar dari Rp0.');
      return;
    }

    if (isEdit && context.targetId) {
      if (numericAmount === context.currentTarget) {
        setFormError('Nominal target baru sama dengan target sebelumnya.');
        return;
      }
      if (changeNote.trim().length < 2) {
        setFormError('Catatan perubahan target wajib diisi.');
        return;
      }
    } else if (isNewPersonInCategory) {
      if (!newName.trim()) {
        setFormError('Nama peserta wajib diisi.');
        return;
      }
    } else if (!selectedId) {
      setFormError(
        context.selectType === 'category'
          ? 'Pilih kategori terlebih dahulu.'
          : 'Pilih peserta terlebih dahulu.',
      );
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      if (isEdit && context.targetId) {
        updateTargetAmount(context.targetId, {
          targetAmount: numericAmount,
          changeNote: changeNote.trim(),
        });
        onSaved('Target berhasil diubah dan riwayat perubahan telah disimpan.');
      } else if (isNewPersonInCategory && context.categoryId) {
        createPersonInCategory(context.categoryId, {
          name: newName.trim(),
          phone: newPhone.trim(),
          notes: newNotes.trim(),
          targetAmount: numericAmount,
          changeNote: changeNote.trim() || 'Target awal ditetapkan',
        });
        onSaved(
          `${newName.trim()} berhasil ditambahkan ke ${
            context.categoryName ?? 'kategori'
          } dengan target ${formatRupiah(numericAmount)}.`,
        );
      } else {
        const personId =
          context.selectType === 'person'
            ? Number(selectedId)
            : context.personId!;
        const categoryId =
          context.selectType === 'category'
            ? Number(selectedId)
            : context.categoryId!;
        createOrAssignTarget({
          personId,
          categoryId,
          targetAmount: numericAmount,
          changeNote: changeNote.trim() || 'Target awal ditetapkan',
        });
        onSaved('Peserta berhasil ditambahkan dengan target khusus.');
      }
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan data.';
      setFormError(msg);
      onError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const modalTitle = isEdit
    ? 'Ubah Target Pembayaran'
    : isNewPersonInCategory
      ? 'Tambah Peserta Baru'
      : context.selectType === 'category'
        ? 'Ikutkan ke Kategori'
        : 'Pilih Peserta yang Ada';

  const formId = 'target-modal-form';

  return (
    <Modal
      open={open}
      onClose={submitting ? () => {} : onClose}
      title={modalTitle}
      subtitle={
        isEdit
          ? `${context.personName ?? ''} · ${context.categoryName ?? ''}`
          : context.categoryName || context.personName || undefined
      }
      maxWidthClass="max-w-lg"
      footer={
        <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center sm:justify-end">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="min-h-[46px] sm:min-h-[42px] rounded-xl sm:rounded-lg border border-[#232E25] px-4 text-sm font-medium text-[#CBD4CD] active:bg-[#1B241D] hover:bg-[#1B241D] hover:text-[#F4F7F4] disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="submit"
            form={formId}
            disabled={
              submitting ||
              (!isEdit && !isNewPersonInCategory && !hasExistingOptions)
            }
            className="min-h-[46px] sm:min-h-[42px] rounded-xl sm:rounded-lg bg-[#7CFC00] px-5 text-sm font-semibold text-[#090C0A] active:bg-[#6EE000] hover:bg-[#6EE000] disabled:opacity-50"
          >
            {submitting
              ? 'Menyimpan...'
              : isEdit
                ? 'Simpan Target'
                : isNewPersonInCategory
                  ? 'Simpan Peserta'
                  : 'Simpan Target'}
          </button>
        </div>
      }
    >
      <form id={formId} onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {formError ? (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
            {formError}
          </div>
        ) : null}

        {isNewPersonInCategory ? (
          <>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#CBD4CD]">
                Nama Peserta
              </label>
              <input
                ref={nameInputRef}
                type="text"
                required
                maxLength={120}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Contoh: Andi Saputra"
                className="w-full min-h-[46px] rounded-xl border border-[#232E25] bg-[#0D110E] px-3 text-base sm:text-sm text-[#F4F7F4] placeholder-[#5B685E] outline-none focus:border-[#7CFC00]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#CBD4CD]">
                  Nomor HP (opsional)
                </label>
                <input
                  type="tel"
                  maxLength={40}
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="0812..."
                  className="w-full min-h-[46px] rounded-xl border border-[#232E25] bg-[#0D110E] px-3 font-mono text-base sm:text-sm text-[#F4F7F4] placeholder-[#5B685E] outline-none focus:border-[#7CFC00]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#CBD4CD]">
                  Catatan Peserta (opsional)
                </label>
                <input
                  type="text"
                  maxLength={500}
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder="Keterangan singkat..."
                  className="w-full min-h-[46px] rounded-xl border border-[#232E25] bg-[#0D110E] px-3 text-base sm:text-sm text-[#F4F7F4] placeholder-[#5B685E] outline-none focus:border-[#7CFC00]"
                />
              </div>
            </div>
          </>
        ) : !isEdit && context.availableOptions ? (
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#CBD4CD]">
              {context.selectType === 'category'
                ? 'Pilih Kategori Iuran'
                : 'Pilih Peserta'}
            </label>
            {context.availableOptions.length === 0 ? (
              <div className="rounded-xl border border-[#232E25] bg-[#0D110E] p-3.5 text-xs text-[#9AA89D]">
                {context.selectType === 'category'
                  ? 'Peserta ini sudah terdaftar di seluruh kategori yang tersedia.'
                  : 'Seluruh peserta sudah terdaftar di kategori ini.'}
              </div>
            ) : (
              <select
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value)}
                required
                className="w-full min-h-[46px] rounded-xl border border-[#232E25] bg-[#0D110E] px-3 text-base sm:text-sm text-[#F4F7F4] outline-none focus:border-[#7CFC00]"
              >
                {context.availableOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.name}
                    {opt.sub ? ` (${opt.sub})` : ''}
                  </option>
                ))}
              </select>
            )}
          </div>
        ) : null}

        {isEdit && context.currentTarget !== undefined ? (
          <div className="flex items-center justify-between rounded-xl border border-[#232E25] bg-[#0D110E] px-3.5 py-3 text-xs">
            <span className="text-[#9AA89D]">Target sebelumnya</span>
            <span className="font-mono tabular-nums font-medium text-[#F4F7F4]">
              {formatRupiah(context.currentTarget)}
            </span>
          </div>
        ) : null}

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-[#CBD4CD]">
            {isEdit ? 'Target Baru (Rp)' : 'Nominal Target (Rp)'}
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
              placeholder="500.000"
              className="w-full min-h-[48px] rounded-xl border border-[#232E25] bg-[#0D110E] pl-10 pr-3.5 font-mono tabular-nums text-lg font-semibold text-[#F4F7F4] placeholder-[#5B685E] outline-none focus:border-[#7CFC00]"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-[#CBD4CD]">
            {isEdit
              ? 'Catatan Perubahan Target (wajib)'
              : 'Catatan Target Awal (opsional)'}
          </label>
          <input
            type="text"
            required={isEdit}
            maxLength={300}
            value={changeNote}
            onChange={(e) => setChangeNote(e.target.value)}
            placeholder={
              isEdit
                ? 'Contoh: Tambahan biaya penginapan / keringanan'
                : 'Contoh: Target standar anggota'
            }
            className="w-full min-h-[46px] rounded-xl border border-[#232E25] bg-[#0D110E] px-3 text-base sm:text-sm text-[#F4F7F4] placeholder-[#5B685E] outline-none focus:border-[#7CFC00]"
          />
          {isEdit ? (
            <p className="text-[11px] leading-relaxed text-[#8C9B8F]">
              Perubahan target tidak akan mengubah atau menghapus riwayat pembayaran yang sudah tercatat.
            </p>
          ) : null}
        </div>

        {!isEdit && context.selectType === 'person' && hasExistingOptions ? (
          <div className="border-t border-[#232E25] pt-2 text-center">
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setPickExisting((v) => !v);
              }}
              className="inline-flex min-h-[44px] items-center justify-center px-3 text-xs font-medium text-[#9AA89D] underline underline-offset-4 transition-colors active:text-[#7CFC00] hover:text-[#7CFC00]"
            >
              {pickExisting
                ? 'Kembali ke form buat peserta baru'
                : 'Atau pilih peserta yang sudah ada'}
            </button>
          </div>
        ) : null}

        {isEdit ? (
          <div className="mt-4 border-t border-[#232E25] pt-4">
            <div className="mb-2.5 flex items-center gap-2 text-xs font-medium text-[#CBD4CD]">
              <History className="h-3.5 w-3.5 text-[#9AA89D]" />
              <span>Riwayat Perubahan Target</span>
            </div>
            {loadingHistory ? (
              <div className="space-y-2">
                <div className="h-10 rounded-lg bg-[#161D17] animate-pulse" />
                <div className="h-10 rounded-lg bg-[#161D17] animate-pulse" />
              </div>
            ) : history.length === 0 ? (
              <p className="text-xs text-[#8C9B8F]">
                Belum ada catatan perubahan target sebelumnya.
              </p>
            ) : (
              <div className="max-h-44 divide-y divide-[#232E25] overflow-y-auto overscroll-contain rounded-xl border border-[#232E25] bg-[#0D110E] px-3.5">
                {history.map((h) => (
                  <div key={h.id} className="py-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono tabular-nums text-[#F4F7F4]">
                        {h.oldTarget === 0
                          ? `Awal: ${formatRupiah(h.newTarget)}`
                          : `${formatRupiah(h.oldTarget)} → ${formatRupiah(h.newTarget)}`}
                      </span>
                      <span className="text-[11px] text-[#8C9B8F]">
                        {formatDateTimeID(h.changedAt)}
                      </span>
                    </div>
                    {h.changeNote ? (
                      <p className="mt-1 text-[#9AA89D]">{h.changeNote}</p>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}
      </form>
    </Modal>
  );
}
