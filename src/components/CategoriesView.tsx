import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserMinus,
  UserPlus,
} from 'lucide-react';
import {
  LocalDataError,
  createCategory,
  deleteCategory,
  getCategoryDetail,
  listCategories,
  listPeople,
  removeParticipantTarget,
  updateCategory,
} from '../lib/localStore';
import {
  formatDateID,
  formatRupiah,
  getStatusLabel,
  getStatusTextClass,
  todayISO,
} from '../lib/format';
import { Modal } from './ui/Modal';
import { ConfirmDialog } from './ui/ConfirmDialog';
import { ProgressBar } from './ui/ProgressBar';
import type { PaymentModalContext } from './PaymentModal';
import type { TargetModalContext } from './TargetModal';
import type {
  CategoryDetailResponse,
  CategoryParticipantRow,
  CategoryStatus,
  CategorySummary,
  PersonSummary,
} from '../types';

interface CategoriesViewProps {
  refreshToken: number;
  selectedCategoryId: number | null;
  onSelectCategory: (categoryId: number | null) => void;
  onOpenPerson: (personId: number) => void;
  onOpenPaymentModal: (ctx: PaymentModalContext) => void;
  onOpenTargetModal: (ctx: TargetModalContext) => void;
  onDataChanged: (message: string) => void;
  onError: (message: string) => void;
}

export function CategoriesView({
  refreshToken,
  selectedCategoryId,
  onSelectCategory,
  onOpenPerson,
  onOpenPaymentModal,
  onOpenTargetModal,
  onDataChanged,
  onError,
}: CategoriesViewProps) {
  const [categories, setCategories] = useState<CategorySummary[]>([]);
  const [allPeople, setAllPeople] = useState<PersonSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'all' | CategoryStatus>('all');

  // Detail state
  const [detail, setDetail] = useState<CategoryDetailResponse | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [participantSearch, setParticipantSearch] = useState('');
  const [participantStatusFilter, setParticipantStatusFilter] = useState<
    'all' | 'LUNAS' | 'BELUM_LUNAS' | 'BELUM_BAYAR'
  >('all');

  // Create/Edit category modal
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<CategorySummary | null>(null);
  const [formName, setFormName] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formStart, setFormStart] = useState(todayISO());
  const [formEnd, setFormEnd] = useState('');
  const [formStatus, setFormStatus] = useState<CategoryStatus>('active');
  const [savingCat, setSavingCat] = useState(false);
  const [catFormError, setCatFormError] = useState<string | null>(null);

  // Confirmations
  const [catToDelete, setCatToDelete] = useState<CategorySummary | null>(null);
  const [deletingCat, setDeletingCat] = useState(false);
  const [targetToRemove, setTargetToRemove] = useState<{
    row: CategoryParticipantRow;
    paymentCountWarning?: number;
  } | null>(null);
  const [removingTarget, setRemovingTarget] = useState(false);

  useEffect(() => {
    try {
      setCategories(listCategories());
      setAllPeople(listPeople());
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal memuat kategori.');
    } finally {
      setLoading(false);
    }
  }, [refreshToken, onError]);

  useEffect(() => {
    if (!selectedCategoryId) {
      setDetail(null);
      return;
    }
    setLoadingDetail(true);
    try {
      setDetail(getCategoryDetail(selectedCategoryId));
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal memuat detail kategori.');
      onSelectCategory(null);
    } finally {
      setLoadingDetail(false);
    }
  }, [selectedCategoryId, refreshToken, onError, onSelectCategory]);

  const filteredCategories = useMemo(() => {
    if (statusFilter === 'all') return categories;
    return categories.filter((c) => c.status === statusFilter);
  }, [categories, statusFilter]);

  const filteredParticipants = useMemo(() => {
    if (!detail) return [];
    const q = participantSearch.trim().toLowerCase();
    return detail.participants.filter((p) => {
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.phone.toLowerCase().includes(q);
      const matchStatus =
        participantStatusFilter === 'all' || p.status === participantStatusFilter;
      return matchSearch && matchStatus;
    });
  }, [detail, participantSearch, participantStatusFilter]);

  const openCreateCat = () => {
    setEditingCat(null);
    setFormName('');
    setFormDesc('');
    setFormStart(todayISO());
    setFormEnd('');
    setFormStatus('active');
    setCatFormError(null);
    setCatModalOpen(true);
  };

  const openEditCat = (cat: CategorySummary) => {
    setEditingCat(cat);
    setFormName(cat.name);
    setFormDesc(cat.description);
    setFormStart(cat.startDate);
    setFormEnd(cat.endDate ?? '');
    setFormStatus(cat.status);
    setCatFormError(null);
    setCatModalOpen(true);
  };

  const handleSaveCat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      setCatFormError('Nama kategori wajib diisi.');
      return;
    }
    if (formEnd && formEnd < formStart) {
      setCatFormError('Tanggal selesai tidak boleh lebih awal dari tanggal mulai.');
      return;
    }
    setSavingCat(true);
    setCatFormError(null);
    try {
      const payload = {
        name: formName.trim(),
        description: formDesc.trim(),
        startDate: formStart,
        endDate: formEnd || null,
        status: formStatus,
      };
      if (editingCat) {
        updateCategory(editingCat.id, payload);
        setCatModalOpen(false);
        onDataChanged('Kategori berhasil diperbarui.');
      } else {
        createCategory(payload);
        setCatModalOpen(false);
        onDataChanged('Kategori baru berhasil dibuat.');
      }
    } catch (err) {
      setCatFormError(err instanceof Error ? err.message : 'Gagal menyimpan kategori.');
    } finally {
      setSavingCat(false);
    }
  };

  const handleDeleteCat = async () => {
    if (!catToDelete) return;
    setDeletingCat(true);
    try {
      deleteCategory(catToDelete.id);
      const deletedId = catToDelete.id;
      setCatToDelete(null);
      if (selectedCategoryId === deletedId) onSelectCategory(null);
      onDataChanged('Kategori berhasil dihapus.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menghapus kategori.');
    } finally {
      setDeletingCat(false);
    }
  };

  const handleRemoveParticipant = async (forceDeletePayments: boolean) => {
    if (!targetToRemove) return;
    setRemovingTarget(true);
    try {
      removeParticipantTarget(targetToRemove.row.targetId, forceDeletePayments);
      setTargetToRemove(null);
      onDataChanged('Peserta dikeluarkan dari kategori.');
    } catch (err) {
      if (
        err instanceof LocalDataError &&
        err.code === 'HAS_PAYMENTS' &&
        err.details?.paymentCount
      ) {
        setTargetToRemove({
          row: targetToRemove.row,
          paymentCountWarning: Number(err.details.paymentCount),
        });
        return;
      }
      onError(
        err instanceof Error
          ? err.message
          : 'Gagal mengeluarkan peserta dari kategori.',
      );
    } finally {
      setRemovingTarget(false);
    }
  };

  // --- Category Detail View (Quick payment by clicking participant name) ---
  if (selectedCategoryId) {
    const enrolledIds = new Set(detail?.participants.map((p) => p.personId) ?? []);
    const availablePeople = allPeople
      .filter((p) => !enrolledIds.has(p.id))
      .map((p) => ({ id: p.id, name: p.name, sub: p.phone || undefined }));

    return (
      <div className="space-y-4 sm:space-y-6 animate-fade-up">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onSelectCategory(null)}
              className="inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-2 rounded-xl sm:rounded-lg border border-[#E4E4E7] bg-white px-3.5 text-sm font-medium text-[#27272A] active:bg-[#EAEAEF] hover:bg-[#EAEAEF] hover:text-[#0A0A0B]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Semua Kategori</span>
            </button>

            {detail ? (
              <div className="flex sm:hidden items-center gap-2">
                <button
                  type="button"
                  onClick={() => openEditCat(detail.category)}
                  aria-label="Edit kategori"
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E4E4E7] bg-white text-[#27272A] active:bg-[#EAEAEF]"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setCatToDelete(detail.category)}
                  aria-label="Hapus kategori"
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E4E4E7] bg-white text-red-600 active:bg-red-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ) : null}
          </div>

          {detail ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onOpenTargetModal({
                    mode: 'create',
                    categoryId: detail.category.id,
                    categoryName: detail.category.name,
                    selectType: 'person',
                    availableOptions: availablePeople,
                  })
                }
                className="flex flex-1 sm:flex-none min-h-[44px] sm:min-h-[40px] items-center justify-center gap-1.5 rounded-xl sm:rounded-lg bg-[#0A0A0B] px-4 text-sm font-semibold text-white active:bg-[#27272A] hover:bg-[#27272A] whitespace-nowrap"
              >
                <UserPlus className="h-4 w-4" />
                <span>Tambah Peserta</span>
              </button>
              <button
                type="button"
                onClick={() => openEditCat(detail.category)}
                aria-label="Edit kategori"
                className="hidden sm:flex h-10 w-10 items-center justify-center rounded-lg border border-[#E4E4E7] bg-white text-[#27272A] hover:bg-[#EAEAEF] hover:text-[#0A0A0B]"
              >
                <Pencil className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setCatToDelete(detail.category)}
                aria-label="Hapus kategori"
                className="hidden sm:flex h-10 w-10 items-center justify-center rounded-lg border border-[#E4E4E7] bg-white text-red-600 hover:bg-red-50"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ) : null}
        </div>

        {loadingDetail && !detail ? (
          <div className="h-64 rounded-xl border border-[#E4E4E7] bg-white animate-pulse" />
        ) : detail ? (
          <>
            {/* Category financial summary card */}
            <div className="rounded-2xl sm:rounded-xl border border-[#E4E4E7] bg-white p-4 sm:p-5 md:p-6">
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-2.5 sm:gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-lg sm:text-xl font-bold text-[#0A0A0B]">
                      {detail.category.name}
                    </h2>
                    <span
                      className={`text-xs font-medium ${
                        detail.category.status === 'active'
                          ? 'text-[#0A0A0B]'
                          : 'text-[#63636B]'
                      }`}
                    >
                      · {detail.category.status === 'active' ? 'Aktif' : 'Tidak Aktif'}
                    </span>
                  </div>
                  {detail.category.description ? (
                    <p className="mt-1 text-xs sm:text-sm text-[#52525B]">
                      {detail.category.description}
                    </p>
                  ) : null}
                  <div className="mt-1 text-xs text-[#63636B]">
                    Periode: {formatDateID(detail.category.startDate)} –{' '}
                    {detail.category.endDate
                      ? formatDateID(detail.category.endDate)
                      : 'Berjalan'}
                  </div>
                </div>

                <div className="text-left md:text-right text-xs text-[#52525B] shrink-0">
                  <div>
                    <span className="text-emerald-700 font-mono tabular-nums font-semibold">
                      {detail.category.paidCount}
                    </span>{' '}
                    Lunas ·{' '}
                    <span className="text-amber-700 font-mono tabular-nums font-semibold">
                      {detail.category.partialCount}
                    </span>{' '}
                    Belum Lunas ·{' '}
                    <span className="text-[#27272A] font-mono tabular-nums font-semibold">
                      {detail.category.unpaidCount}
                    </span>{' '}
                    Belum Bayar
                  </div>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-4 border-t border-[#E4E4E7] pt-4">
                <div className="min-w-0">
                  <div className="text-[11px] sm:text-xs text-[#63636B]">Target</div>
                  <div className="mt-0.5 font-mono tabular-nums text-xs sm:text-lg font-semibold text-[#0A0A0B] truncate">
                    {formatRupiah(detail.category.totalTarget)}
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] sm:text-xs text-[#63636B]">Terkumpul</div>
                  <div className="mt-0.5 font-mono tabular-nums text-xs sm:text-lg font-semibold text-emerald-700 truncate">
                    {formatRupiah(detail.category.totalCollected)}
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] sm:text-xs text-[#63636B]">Kekurangan</div>
                  <div className="mt-0.5 font-mono tabular-nums text-xs sm:text-lg font-semibold text-amber-700 truncate">
                    {formatRupiah(detail.category.totalRemaining)}
                  </div>
                </div>
              </div>

              <div className="mt-3.5">
                <ProgressBar
                  progress={detail.category.progress}
                  status={
                    detail.category.totalCollected === 0
                      ? 'BELUM_BAYAR'
                      : detail.category.totalRemaining === 0 &&
                          detail.category.totalTarget > 0
                        ? 'LUNAS'
                        : 'BELUM_LUNAS'
                  }
                  heightClass="h-2"
                />
              </div>
            </div>

            {/* Quick payment hint & participant filters */}
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-sm font-semibold text-[#0A0A0B]">
                    Daftar Peserta ({detail.participants.length})
                  </h3>
                  <p className="text-xs text-[#63636B]">
                    Klik nama peserta untuk langsung mencatat pembayaran cicilan baru.
                  </p>
                </div>

                <div className="grid grid-cols-[1fr_auto] sm:flex items-center gap-2">
                  <div className="relative flex-1 sm:w-52">
                    <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 sm:h-3.5 sm:w-3.5 text-[#63636B]" />
                    <input
                      type="search"
                      value={participantSearch}
                      onChange={(e) => setParticipantSearch(e.target.value)}
                      placeholder="Cari peserta..."
                      className="w-full min-h-[44px] sm:min-h-[38px] rounded-xl sm:rounded-lg border border-[#E4E4E7] bg-white pl-9 sm:pl-8 pr-3 text-base sm:text-xs text-[#0A0A0B] placeholder-[#71717A] outline-none focus:border-[#0A0A0B]"
                    />
                  </div>
                  <select
                    aria-label="Filter status peserta"
                    value={participantStatusFilter}
                    onChange={(e) =>
                      setParticipantStatusFilter(
                        e.target.value as 'all' | 'LUNAS' | 'BELUM_LUNAS' | 'BELUM_BAYAR',
                      )
                    }
                    className="min-h-[44px] sm:min-h-[38px] rounded-xl sm:rounded-lg border border-[#E4E4E7] bg-white px-2.5 text-sm sm:text-xs text-[#0A0A0B] outline-none focus:border-[#0A0A0B]"
                  >
                    <option value="all">Semua</option>
                    <option value="LUNAS">Lunas</option>
                    <option value="BELUM_LUNAS">Cicil</option>
                    <option value="BELUM_BAYAR">Belum</option>
                  </select>
                </div>
              </div>

              {filteredParticipants.length === 0 ? (
                <div className="rounded-xl border border-[#E4E4E7] bg-white p-8 text-center">
                  <p className="text-sm text-[#52525B]">
                    {detail.participants.length === 0
                      ? 'Belum ada peserta terdaftar di kategori ini.'
                      : 'Tidak ada peserta sesuai filter.'}
                  </p>
                  {detail.participants.length === 0 ? (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenTargetModal({
                          mode: 'create',
                          categoryId: detail.category.id,
                          categoryName: detail.category.name,
                          selectType: 'person',
                          availableOptions: availablePeople,
                        })
                      }
                      className="mt-4 inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0A0A0B] px-4 text-sm font-semibold text-white hover:bg-[#27272A]"
                    >
                      <UserPlus className="h-4 w-4" />
                      <span>Tambah Peserta ke Kategori</span>
                    </button>
                  ) : null}
                </div>
              ) : (
                <div className="rounded-2xl sm:rounded-xl border border-[#E4E4E7] bg-white divide-y divide-[#E4E4E7]">
                  {filteredParticipants.map((row) => (
                    <div
                      key={row.targetId}
                      className="p-4 sm:px-5 transition-colors hover:bg-[#F4F4F5]"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        {/* Click participant name directly -> instant payment modal */}
                        <button
                          type="button"
                          onClick={() =>
                            onOpenPaymentModal({
                              mode: 'create',
                              personId: row.personId,
                              personName: row.name,
                              categoryId: detail.category.id,
                              categoryName: detail.category.name,
                              targetAmount: row.targetAmount,
                              currentPaid: row.totalPaid,
                            })
                          }
                          className="group min-w-0 flex-1 text-left"
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-[15px] sm:text-base font-semibold text-[#0A0A0B] group-hover:underline transition-colors truncate">
                              {row.name}
                            </span>
                            <ChevronRight className="h-4 w-4 shrink-0 text-[#71717A] group-hover:underline" />
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#52525B]">
                            <span>
                              Target{' '}
                              <span className="font-mono tabular-nums text-[#0A0A0B]">
                                {formatRupiah(row.targetAmount)}
                              </span>
                            </span>
                            <span>·</span>
                            <span>
                              Dibayar{' '}
                              <span className="font-mono tabular-nums text-emerald-700">
                                {formatRupiah(row.totalPaid)}
                              </span>
                            </span>
                            <span>·</span>
                            <span>
                              Sisa{' '}
                              <span className="font-mono tabular-nums text-amber-700">
                                {formatRupiah(row.remaining)}
                              </span>
                            </span>
                            {row.overpayment > 0 ? (
                              <>
                                <span>·</span>
                                <span className="font-mono tabular-nums text-emerald-700">
                                  Lebih {formatRupiah(row.overpayment)}
                                </span>
                              </>
                            ) : null}
                          </div>
                        </button>

                        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              onOpenPaymentModal({
                                mode: 'create',
                                personId: row.personId,
                                personName: row.name,
                                categoryId: detail.category.id,
                                categoryName: detail.category.name,
                                targetAmount: row.targetAmount,
                                currentPaid: row.totalPaid,
                              })
                            }
                            className="flex-1 sm:flex-none min-h-[42px] sm:min-h-[38px] rounded-xl sm:rounded-lg bg-[#0A0A0B] px-3 text-xs font-semibold text-white active:bg-[#27272A] hover:bg-[#27272A] whitespace-nowrap"
                          >
                            Catat Bayar
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onOpenTargetModal({
                                mode: 'edit',
                                targetId: row.targetId,
                                personId: row.personId,
                                personName: row.name,
                                categoryId: detail.category.id,
                                categoryName: detail.category.name,
                                currentTarget: row.targetAmount,
                              })
                            }
                            className="min-h-[42px] sm:min-h-[38px] rounded-xl sm:rounded-lg border border-[#E4E4E7] px-2.5 text-xs font-medium text-[#27272A] active:bg-[#EAEAEF] hover:bg-[#EAEAEF] hover:text-[#0A0A0B] whitespace-nowrap"
                          >
                            Target
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenPerson(row.personId)}
                            title="Lihat detail peserta"
                            className="min-h-[42px] sm:min-h-[38px] rounded-xl sm:rounded-lg border border-[#E4E4E7] px-2.5 text-xs font-medium text-[#52525B] active:bg-[#EAEAEF] hover:bg-[#EAEAEF] hover:text-[#0A0A0B] whitespace-nowrap"
                          >
                            Detail
                          </button>
                          <button
                            type="button"
                            onClick={() => setTargetToRemove({ row })}
                            aria-label={`Keluarkan ${row.name} dari kategori`}
                            className="flex h-[42px] w-[42px] sm:h-[38px] sm:w-[38px] shrink-0 items-center justify-center rounded-xl sm:rounded-lg border border-[#E4E4E7] text-red-600 active:bg-red-50 hover:bg-red-50"
                          >
                            <UserMinus className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="mt-3">
                        <ProgressBar progress={row.progress} status={row.status} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Category Transaction History */}
            <div className="rounded-xl border border-[#E4E4E7] bg-white p-5">
              <h3 className="font-display text-sm font-semibold text-[#0A0A0B] mb-3">
                Riwayat Transaksi Kategori ({detail.payments.length})
              </h3>
              {detail.payments.length === 0 ? (
                <p className="text-xs text-[#63636B]">
                  Belum ada transaksi pembayaran pada kategori ini.
                </p>
              ) : (
                <div className="divide-y divide-[#E4E4E7]">
                  {detail.payments.slice(0, 10).map((pay) => (
                    <div
                      key={pay.id}
                      className="flex items-center justify-between gap-4 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-[#0A0A0B] truncate">
                          {pay.personName}
                        </div>
                        <div className="text-[#63636B]">
                          {formatDateID(pay.paymentDate)} · {pay.paymentMethod}
                          {pay.description ? ` · ${pay.description}` : ''}
                          {pay.isOverpayment ? ' · Lebih bayar' : ''}
                        </div>
                      </div>
                      <div className="font-mono tabular-nums font-semibold text-emerald-700 shrink-0">
                        +{formatRupiah(pay.amount)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        ) : null}

        {/* Edit Category Modal */}
        <Modal
          open={catModalOpen}
          onClose={savingCat ? () => {} : () => setCatModalOpen(false)}
          title={editingCat ? 'Edit Kategori' : 'Buat Kategori'}
          subtitle="Atur nama, periode, dan status kategori"
          maxWidthClass="max-w-md"
          footer={
            <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center sm:justify-end">
              <button
                type="button"
                onClick={() => setCatModalOpen(false)}
                className="min-h-[46px] sm:min-h-[42px] rounded-xl sm:rounded-lg border border-[#E4E4E7] px-4 text-sm font-medium text-[#27272A] active:bg-[#EAEAEF] hover:bg-[#EAEAEF]"
              >
                Batal
              </button>
              <button
                type="submit"
                form="category-detail-form"
                disabled={savingCat}
                className="min-h-[46px] sm:min-h-[42px] rounded-xl sm:rounded-lg bg-[#0A0A0B] px-5 text-sm font-semibold text-white active:bg-[#27272A] hover:bg-[#27272A] disabled:opacity-50"
              >
                {savingCat ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          }
        >
          <CategoryForm
            formId="category-detail-form"
            formName={formName}
            setFormName={setFormName}
            formDesc={formDesc}
            setFormDesc={setFormDesc}
            formStart={formStart}
            setFormStart={setFormStart}
            formEnd={formEnd}
            setFormEnd={setFormEnd}
            formStatus={formStatus}
            setFormStatus={setFormStatus}
            formError={catFormError}
            onSubmit={handleSaveCat}
          />
        </Modal>

        <ConfirmDialog
          open={Boolean(catToDelete)}
          onClose={() => setCatToDelete(null)}
          onConfirm={handleDeleteCat}
          title="Hapus Kategori"
          description={`Hapus kategori ${catToDelete?.name ?? ''}? Semua target peserta dan transaksi pembayaran di dalam kategori ini akan ikut terhapus permanen.`}
          confirmLabel="Hapus Kategori"
          loading={deletingCat}
        />

        <ConfirmDialog
          open={Boolean(targetToRemove)}
          onClose={() => setTargetToRemove(null)}
          onConfirm={() =>
            handleRemoveParticipant(Boolean(targetToRemove?.paymentCountWarning))
          }
          title="Keluarkan Peserta dari Kategori"
          description={
            targetToRemove?.paymentCountWarning
              ? `${targetToRemove.row.name} memiliki ${targetToRemove.paymentCountWarning} transaksi pembayaran di kategori ini. Mengeluarkannya akan ikut menghapus riwayat pembayaran tersebut.`
              : `Keluarkan ${targetToRemove?.row.name ?? ''} dari kategori ${detail?.category.name ?? ''}?`
          }
          confirmLabel={
            targetToRemove?.paymentCountWarning
              ? 'Keluarkan & Hapus Riwayat'
              : 'Keluarkan'
          }
          loading={removingTarget}
        />
      </div>
    );
  }

  // --- Categories List View ---
  return (
    <div className="space-y-5 animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
        <div className="grid grid-cols-3 sm:flex items-center gap-1 p-1 rounded-xl sm:rounded-lg bg-white border border-[#E4E4E7] w-full sm:w-auto sm:self-start">
          {(
            [
              { id: 'all', label: 'Semua' },
              { id: 'active', label: 'Aktif' },
              { id: 'inactive', label: 'Tidak Aktif' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`min-h-[40px] sm:min-h-[34px] rounded-lg sm:rounded-md px-2 sm:px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                statusFilter === tab.id
                  ? 'bg-white shadow-xs text-[#0A0A0B]'
                  : 'text-[#63636B] hover:text-[#0A0A0B]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={openCreateCat}
          className="flex min-h-[46px] sm:min-h-[42px] items-center justify-center gap-2 rounded-xl sm:rounded-lg bg-[#0A0A0B] px-4 text-sm font-semibold text-white active:bg-[#27272A] hover:bg-[#27272A] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>Tambah Kategori</span>
        </button>
      </div>

      {loading && categories.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-44 rounded-xl border border-[#E4E4E7] bg-white animate-pulse"
            />
          ))}
        </div>
      ) : filteredCategories.length === 0 ? (
        <div className="rounded-xl border border-[#E4E4E7] bg-white p-10 text-center">
          <p className="text-sm font-medium text-[#0A0A0B]">
            {statusFilter === 'all'
              ? 'Belum ada kategori.'
              : 'Tidak ada kategori pada filter ini.'}
          </p>
          <p className="mt-1 text-xs text-[#63636B]">
            Buat kategori seperti Kas Bulanan, Dana Liburan, atau Dana Acara agar perhitungan keuangan tetap terpisah rapi.
          </p>
          {statusFilter === 'all' ? (
            <button
              type="button"
              onClick={openCreateCat}
              className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0A0A0B] px-4 text-sm font-semibold text-white hover:bg-[#27272A]"
            >
              <Plus className="h-4 w-4" />
              <span>Buat Kategori Pertama</span>
            </button>
          ) : null}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredCategories.map((cat) => {
            const barStatus =
              cat.totalCollected === 0
                ? 'BELUM_BAYAR'
                : cat.totalRemaining === 0 && cat.totalTarget > 0
                  ? 'LUNAS'
                  : 'BELUM_LUNAS';

            return (
              <div
                key={cat.id}
                className="flex flex-col rounded-2xl sm:rounded-xl border border-[#E4E4E7] bg-white p-4 sm:p-5 transition-colors hover:border-[#D4D4D8]"
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectCategory(cat.id)}
                    className="min-w-0 min-h-[44px] flex-1 text-left group"
                  >
                    <h3 className="font-display text-base font-semibold text-[#0A0A0B] group-hover:underline transition-colors truncate">
                      {cat.name}
                    </h3>
                    <div className="mt-0.5 text-xs text-[#63636B]">
                      {cat.status === 'active' ? 'Aktif' : 'Tidak Aktif'} ·{' '}
                      {cat.participantCount} peserta · Mulai {formatDateID(cat.startDate)}
                    </div>
                  </button>

                  <div className="flex items-center gap-0.5 -mr-1.5 -mt-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditCat(cat)}
                      aria-label={`Edit ${cat.name}`}
                      className="flex h-10 w-10 sm:h-8 sm:w-8 items-center justify-center rounded-xl sm:rounded-md text-[#52525B] active:bg-[#EAEAEF] hover:bg-[#EAEAEF] hover:text-[#0A0A0B]"
                    >
                      <Pencil className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setCatToDelete(cat)}
                      aria-label={`Hapus ${cat.name}`}
                      className="flex h-10 w-10 sm:h-8 sm:w-8 items-center justify-center rounded-xl sm:rounded-md text-red-600 active:bg-red-50 hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                    </button>
                  </div>
                </div>

                {cat.description ? (
                  <p className="mt-2 text-xs text-[#52525B] line-clamp-2">
                    {cat.description}
                  </p>
                ) : null}

                <div className="mt-3.5 grid grid-cols-3 gap-1.5 sm:gap-2 border-t border-[#E4E4E7] pt-3.5 text-xs">
                  <div className="min-w-0">
                    <div className="text-[11px] text-[#63636B]">Target</div>
                    <div className="mt-0.5 font-mono tabular-nums text-[11px] sm:text-xs font-medium text-[#0A0A0B] truncate">
                      {formatRupiah(cat.totalTarget)}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] text-[#63636B]">Terkumpul</div>
                    <div className="mt-0.5 font-mono tabular-nums text-[11px] sm:text-xs font-medium text-emerald-700 truncate">
                      {formatRupiah(cat.totalCollected)}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] text-[#63636B]">Kurang</div>
                    <div className="mt-0.5 font-mono tabular-nums text-[11px] sm:text-xs font-medium text-amber-700 truncate">
                      {formatRupiah(cat.totalRemaining)}
                    </div>
                  </div>
                </div>

                <div className="mt-3.5">
                  <ProgressBar progress={cat.progress} status={barStatus} />
                </div>

                <div className="mt-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-3 border-t border-[#E4E4E7] text-xs">
                  <span className="text-[#63636B]">
                    <span className={getStatusTextClass('LUNAS')}>
                      {cat.paidCount} lunas
                    </span>{' '}
                    · {cat.partialCount} cicil · {cat.unpaidCount} belum bayar
                  </span>
                  <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        const enrolledSet = new Set(cat.enrolledPersonIds ?? []);
                        const availablePeople = allPeople
                          .filter((p) => !enrolledSet.has(p.id))
                          .map((p) => ({
                            id: p.id,
                            name: p.name,
                            sub: p.phone || undefined,
                          }));
                        onOpenTargetModal({
                          mode: 'create',
                          categoryId: cat.id,
                          categoryName: cat.name,
                          selectType: 'person',
                          availableOptions: availablePeople,
                        });
                      }}
                      className="inline-flex min-h-[42px] sm:min-h-[36px] items-center justify-center gap-1.5 rounded-xl sm:rounded-lg border border-[#E4E4E7] bg-[#F4F4F5] px-3 text-xs font-medium text-[#0A0A0B] transition-colors active:border-[#0A0A0B]/40 hover:border-[#0A0A0B]/40 hover:text-[#0A0A0B] whitespace-nowrap"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      <span>Tambah Peserta</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectCategory(cat.id)}
                      className="inline-flex min-h-[42px] sm:min-h-[36px] items-center justify-center gap-1 rounded-xl sm:rounded-lg bg-[#F4F4F5] sm:bg-transparent px-3 sm:px-1.5 font-semibold text-[#0A0A0B] active:bg-[#E4E4E7] hover:underline whitespace-nowrap"
                    >
                      <span>Buka</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Category Modal */}
      <Modal
        open={catModalOpen}
        onClose={savingCat ? () => {} : () => setCatModalOpen(false)}
        title={editingCat ? 'Edit Kategori' : 'Buat Kategori Baru'}
        subtitle="Atur nama, periode, dan status kategori"
        maxWidthClass="max-w-md"
        footer={
          <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center sm:justify-end">
            <button
              type="button"
              onClick={() => setCatModalOpen(false)}
              className="min-h-[46px] sm:min-h-[42px] rounded-xl sm:rounded-lg border border-[#E4E4E7] px-4 text-sm font-medium text-[#27272A] active:bg-[#EAEAEF] hover:bg-[#EAEAEF]"
            >
              Batal
            </button>
            <button
              type="submit"
              form="category-list-form"
              disabled={savingCat}
              className="min-h-[46px] sm:min-h-[42px] rounded-xl sm:rounded-lg bg-[#0A0A0B] px-5 text-sm font-semibold text-white active:bg-[#27272A] hover:bg-[#27272A] disabled:opacity-50"
            >
              {savingCat ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        }
      >
        <CategoryForm
          formId="category-list-form"
          formName={formName}
          setFormName={setFormName}
          formDesc={formDesc}
          setFormDesc={setFormDesc}
          formStart={formStart}
          setFormStart={setFormStart}
          formEnd={formEnd}
          setFormEnd={setFormEnd}
          formStatus={formStatus}
          setFormStatus={setFormStatus}
          formError={catFormError}
          onSubmit={handleSaveCat}
        />
      </Modal>

      <ConfirmDialog
        open={Boolean(catToDelete)}
        onClose={() => setCatToDelete(null)}
        onConfirm={handleDeleteCat}
        title="Hapus Kategori"
        description={`Hapus kategori ${catToDelete?.name ?? ''}? Semua target peserta dan transaksi pembayaran di dalam kategori ini akan ikut terhapus permanen.`}
        confirmLabel="Hapus Kategori"
        loading={deletingCat}
      />
    </div>
  );
}

interface CategoryFormProps {
  formId: string;
  formName: string;
  setFormName: (v: string) => void;
  formDesc: string;
  setFormDesc: (v: string) => void;
  formStart: string;
  setFormStart: (v: string) => void;
  formEnd: string;
  setFormEnd: (v: string) => void;
  formStatus: CategoryStatus;
  setFormStatus: (v: CategoryStatus) => void;
  formError: string | null;
  onSubmit: (e: React.FormEvent) => void;
}

function CategoryForm({
  formId,
  formName,
  setFormName,
  formDesc,
  setFormDesc,
  formStart,
  setFormStart,
  formEnd,
  setFormEnd,
  formStatus,
  setFormStatus,
  formError,
  onSubmit,
}: CategoryFormProps) {
  return (
    <form id={formId} onSubmit={(e) => void onSubmit(e)} className="space-y-3.5 sm:space-y-4">
      {formError ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
          {formError}
        </div>
      ) : null}

      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-[#27272A]">
          Nama Kategori
        </label>
        <input
          type="text"
          required
          value={formName}
          onChange={(e) => setFormName(e.target.value)}
          placeholder="Contoh: Kas Bulanan / Dana Liburan"
          className="block w-full min-w-0 max-w-full min-h-[46px] rounded-xl border border-[#E4E4E7] bg-[#F7F7F8] px-3 text-base sm:text-sm text-[#0A0A0B] placeholder-[#8E8E93] outline-none focus:border-[#0A0A0B]"
        />
      </div>

      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-[#27272A]">
          Deskripsi <span className="font-normal text-[#63636B]">(opsional)</span>
        </label>
        <textarea
          rows={2}
          value={formDesc}
          onChange={(e) => setFormDesc(e.target.value)}
          placeholder="Keterangan singkat tujuan kategori..."
          className="block w-full min-w-0 max-w-full rounded-xl border border-[#E4E4E7] bg-[#F7F7F8] px-3 py-2.5 text-base sm:text-sm text-[#0A0A0B] placeholder-[#8E8E93] outline-none focus:border-[#0A0A0B] resize-none"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className="min-w-0 space-y-1.5">
          <label className="block text-xs font-medium text-[#27272A]">
            Tanggal Mulai
          </label>
          <input
            type="date"
            required
            value={formStart}
            onChange={(e) => setFormStart(e.target.value)}
            className="block w-full min-w-0 max-w-full min-h-[46px] rounded-xl border border-[#E4E4E7] bg-[#F7F7F8] px-3 font-mono text-base sm:text-sm text-[#0A0A0B] outline-none focus:border-[#0A0A0B]"
          />
        </div>
        <div className="min-w-0 space-y-1.5">
          <label className="block text-xs font-medium text-[#27272A]">
            Tanggal Selesai <span className="font-normal text-[#63636B]">(opsional)</span>
          </label>
          <input
            type="date"
            value={formEnd}
            onChange={(e) => setFormEnd(e.target.value)}
            className="block w-full min-w-0 max-w-full min-h-[46px] rounded-xl border border-[#E4E4E7] bg-[#F7F7F8] px-3 font-mono text-base sm:text-sm text-[#0A0A0B] outline-none focus:border-[#0A0A0B]"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-[#27272A]">
          Status Kategori
        </label>
        <select
          value={formStatus}
          onChange={(e) => setFormStatus(e.target.value as CategoryStatus)}
          className="block w-full min-w-0 max-w-full min-h-[46px] rounded-xl border border-[#E4E4E7] bg-[#F7F7F8] px-3 text-base sm:text-sm text-[#0A0A0B] outline-none focus:border-[#0A0A0B]"
        >
          <option value="active">Aktif</option>
          <option value="inactive">Tidak Aktif</option>
        </select>
      </div>
    </form>
  );
}
