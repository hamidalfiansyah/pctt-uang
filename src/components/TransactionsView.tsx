import React, { useEffect, useState } from 'react';
import { ArrowUpDown, Pencil, Search, Trash2 } from 'lucide-react';
import { deletePayment, listCategories, listPayments } from '../lib/localStore';
import { formatDateID, formatRupiah } from '../lib/format';
import { ConfirmDialog } from './ui/ConfirmDialog';
import type { PaymentModalContext } from './PaymentModal';
import type { CategorySummary, PaymentRecord } from '../types';

interface TransactionsViewProps {
  refreshToken: number;
  onOpenPaymentModal: (ctx: PaymentModalContext) => void;
  onOpenPerson: (personId: number) => void;
  onOpenCategory: (categoryId: number) => void;
  onDataChanged: (message: string) => void;
  onError: (message: string) => void;
}

export function TransactionsView({
  refreshToken,
  onOpenPaymentModal,
  onOpenPerson,
  onOpenCategory,
  onDataChanged,
  onError,
}: TransactionsViewProps) {
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [categories, setCategories] = useState<CategorySummary[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState<string>('all');
  const [sort, setSort] = useState<'newest' | 'oldest'>('newest');

  const [toDelete, setToDelete] = useState<PaymentRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    try {
      setCategories(listCategories());
    } catch {
      setCategories([]);
    }
  }, [refreshToken]);

  useEffect(() => {
    try {
      const catId = categoryId !== 'all' ? Number(categoryId) : null;
      setPayments(
        listPayments({
          search: search.trim(),
          categoryId: catId,
          sort,
        }),
      );
    } catch (err) {
      onError(
        err instanceof Error ? err.message : 'Gagal memuat riwayat transaksi.',
      );
    } finally {
      setLoading(false);
    }
  }, [search, categoryId, sort, refreshToken, onError]);

  const totalDisplayed = payments.reduce((sum, p) => sum + p.amount, 0);

  const handleDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      deletePayment(toDelete.id);
      setToDelete(null);
      onDataChanged('Transaksi berhasil dihapus dan saldo telah diperbarui.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menghapus transaksi.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-2.5 flex-1">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#63636B]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari peserta atau keterangan..."
              className="w-full min-h-[44px] sm:min-h-[42px] rounded-xl sm:rounded-lg border border-[#E4E4E7] bg-white pl-10 pr-3 text-base sm:text-sm text-[#0A0A0B] placeholder-[#71717A] outline-none focus:border-[#0A0A0B]"
            />
          </div>

          <div className="grid grid-cols-[1fr_auto] sm:flex items-center gap-2">
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              aria-label="Filter kategori"
              className="min-w-0 min-h-[44px] sm:min-h-[42px] rounded-xl sm:rounded-lg border border-[#E4E4E7] bg-white px-3 text-base sm:text-sm text-[#0A0A0B] outline-none focus:border-[#0A0A0B]"
            >
              <option value="all">Semua Kategori</option>
              {categories.map((cat) => (
                <option key={cat.id} value={String(cat.id)}>
                  {cat.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setSort((s) => (s === 'newest' ? 'oldest' : 'newest'))}
              className="inline-flex min-h-[44px] sm:min-h-[42px] items-center justify-center gap-1.5 rounded-xl sm:rounded-lg border border-[#E4E4E7] bg-white px-3.5 text-sm font-medium text-[#27272A] active:bg-[#EAEAEF] hover:bg-[#EAEAEF] hover:text-[#0A0A0B] whitespace-nowrap"
            >
              <ArrowUpDown className="h-4 w-4 text-[#63636B]" />
              <span>{sort === 'newest' ? 'Terbaru' : 'Terlama'}</span>
            </button>
          </div>
        </div>

        <div className="text-xs text-[#52525B] shrink-0">
          {payments.length} transaksi · Total{' '}
          <span className="font-mono tabular-nums font-semibold text-emerald-700">
            {formatRupiah(totalDisplayed)}
          </span>
        </div>
      </div>

      {loading && payments.length === 0 ? (
        <div className="space-y-2.5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="h-14 rounded-xl border border-[#E4E4E7] bg-white animate-pulse"
            />
          ))}
        </div>
      ) : payments.length === 0 ? (
        <div className="rounded-xl border border-[#E4E4E7] bg-white p-10 text-center">
          <p className="text-sm font-medium text-[#0A0A0B]">
            Belum ada riwayat transaksi.
          </p>
          <p className="mt-1 text-xs text-[#63636B]">
            Transaksi pembayaran yang Anda catat dari kategori atau detail peserta akan muncul di sini.
          </p>
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden md:block rounded-xl border border-[#E4E4E7] bg-white overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="border-b border-[#E4E4E7] text-xs font-medium text-[#63636B]">
                  <th className="py-3.5 px-5">Tanggal</th>
                  <th className="py-3.5 px-4">Nama Peserta</th>
                  <th className="py-3.5 px-4">Kategori</th>
                  <th className="py-3.5 px-4 text-right">Nominal</th>
                  <th className="py-3.5 px-4">Metode</th>
                  <th className="py-3.5 px-4">Keterangan</th>
                  <th className="py-3.5 px-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E4E7] text-sm">
                {payments.map((pay) => (
                  <tr
                    key={pay.id}
                    className="transition-colors hover:bg-[#F4F4F5]"
                  >
                    <td className="py-3 px-5 font-mono tabular-nums text-xs text-[#27272A] whitespace-nowrap">
                      {formatDateID(pay.paymentDate)}
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => onOpenPerson(pay.personId)}
                        className="font-medium text-[#0A0A0B] hover:text-[#0A0A0B] text-left"
                      >
                        {pay.personName}
                      </button>
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => onOpenCategory(pay.categoryId)}
                        className="text-xs text-[#52525B] hover:text-[#0A0A0B] text-left"
                      >
                        {pay.categoryName}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs font-semibold text-emerald-700 whitespace-nowrap">
                      {formatRupiah(pay.amount)}
                      {pay.isOverpayment ? (
                        <div className="font-sans text-[10px] font-normal text-amber-700">
                          Lebih bayar
                        </div>
                      ) : null}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#27272A] whitespace-nowrap">
                      {pay.paymentMethod}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#63636B] max-w-[220px] truncate">
                      {pay.description || '-'}
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            onOpenPaymentModal({ mode: 'edit', payment: pay })
                          }
                          aria-label="Edit transaksi"
                          className="flex h-8 w-8 items-center justify-center rounded-md text-[#52525B] hover:bg-[#EAEAEF] hover:text-[#0A0A0B]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setToDelete(pay)}
                          aria-label="Hapus transaksi"
                          className="flex h-8 w-8 items-center justify-center rounded-md text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="md:hidden space-y-2.5">
            {payments.map((pay) => (
              <div
                key={pay.id}
                className="rounded-2xl border border-[#E4E4E7] bg-white p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => onOpenPerson(pay.personId)}
                      className="text-[15px] font-semibold text-[#0A0A0B] truncate block text-left"
                    >
                      {pay.personName}
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenCategory(pay.categoryId)}
                      className="mt-0.5 text-xs text-[#63636B] truncate block text-left"
                    >
                      {pay.categoryName} · {formatDateID(pay.paymentDate)}
                    </button>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono tabular-nums text-sm font-semibold text-emerald-700">
                      {formatRupiah(pay.amount)}
                    </div>
                    <div className="text-[11px] text-[#63636B]">
                      {pay.paymentMethod}
                      {pay.isOverpayment ? ' · Lebih' : ''}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E4E4E7]">
                  <span className="text-xs text-[#52525B] truncate">
                    {pay.description || 'Tanpa keterangan'}
                  </span>
                  <div className="flex items-center gap-0.5 -mr-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onOpenPaymentModal({ mode: 'edit', payment: pay })
                      }
                      aria-label="Edit transaksi"
                      className="flex h-11 w-11 items-center justify-center rounded-xl text-[#52525B] active:bg-[#EAEAEF]"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setToDelete(pay)}
                      aria-label="Hapus transaksi"
                      className="flex h-11 w-11 items-center justify-center rounded-xl text-red-600 active:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        onConfirm={handleDelete}
        title="Hapus Transaksi Pembayaran"
        description={`Batalkan dan hapus transaksi ${toDelete?.personName ?? ''} sebesar ${
          toDelete ? formatRupiah(toDelete.amount) : ''
        } pada ${toDelete ? formatDateID(toDelete.paymentDate) : ''}? Seluruh total dan status pembayaran akan diperbarui otomatis.`}
        confirmLabel="Ya, Hapus Transaksi"
        loading={deleting}
      />
    </div>
  );
}
