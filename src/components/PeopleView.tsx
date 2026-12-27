import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  History,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  createPerson,
  deletePayment,
  deletePerson,
  getPersonDetail,
  listCategories,
  listPeople,
  updatePerson,
} from '../lib/localStore';
import {
  formatDateID,
  formatDateTimeID,
  formatRupiah,
  getStatusLabel,
  getStatusTextClass,
} from '../lib/format';
import { Modal } from './ui/Modal';
import { ConfirmDialog } from './ui/ConfirmDialog';
import { ProgressBar } from './ui/ProgressBar';
import type { PaymentModalContext } from './PaymentModal';
import type { TargetModalContext } from './TargetModal';
import type {
  CategorySummary,
  PaymentRecord,
  PersonDetailResponse,
  PersonSummary,
} from '../types';

interface PeopleViewProps {
  refreshToken: number;
  selectedPersonId: number | null;
  onSelectPerson: (personId: number | null) => void;
  onOpenPaymentModal: (ctx: PaymentModalContext) => void;
  onOpenTargetModal: (ctx: TargetModalContext) => void;
  onDataChanged: (message: string) => void;
  onError: (message: string) => void;
}

export function PeopleView({
  refreshToken,
  selectedPersonId,
  onSelectPerson,
  onOpenPaymentModal,
  onOpenTargetModal,
  onDataChanged,
  onError,
}: PeopleViewProps) {
  const [peopleList, setPeopleList] = useState<PersonSummary[]>([]);
  const [categories, setCategories] = useState<CategorySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Person detail state
  const [detail, setDetail] = useState<PersonDetailResponse | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [expandedCategoryId, setExpandedCategoryId] = useState<number | null>(null);

  // Person form modal
  const [personModalOpen, setPersonModalOpen] = useState(false);
  const [editingPerson, setEditingPerson] = useState<PersonSummary | PersonDetailResponse['person'] | null>(null);
  const [formName, setFormName] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formNotes, setFormNotes] = useState('');
  const [savingPerson, setSavingPerson] = useState(false);
  const [personFormError, setPersonFormError] = useState<string | null>(null);

  // Delete confirmations
  const [personToDelete, setPersonToDelete] = useState<{ id: number; name: string } | null>(null);
  const [deletingPerson, setDeletingPerson] = useState(false);
  const [paymentToDelete, setPaymentToDelete] = useState<PaymentRecord | null>(null);
  const [deletingPayment, setDeletingPayment] = useState(false);

  useEffect(() => {
    try {
      setPeopleList(listPeople());
      setCategories(listCategories());
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal memuat data peserta.');
    } finally {
      setLoading(false);
    }
  }, [refreshToken, onError]);

  useEffect(() => {
    if (!selectedPersonId) {
      setDetail(null);
      return;
    }
    setLoadingDetail(true);
    try {
      const res = getPersonDetail(selectedPersonId);
      setDetail(res);
      setExpandedCategoryId((prev) =>
        prev && res.categories.some((c) => c.categoryId === prev)
          ? prev
          : res.categories[0]?.categoryId ?? null,
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal memuat detail peserta.');
      onSelectPerson(null);
    } finally {
      setLoadingDetail(false);
    }
  }, [selectedPersonId, refreshToken, onError, onSelectPerson]);

  const filteredPeople = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return peopleList;
    return peopleList.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.phone.toLowerCase().includes(q) ||
        p.notes.toLowerCase().includes(q),
    );
  }, [peopleList, search]);

  const openCreateModal = () => {
    setEditingPerson(null);
    setFormName('');
    setFormPhone('');
    setFormNotes('');
    setPersonFormError(null);
    setPersonModalOpen(true);
  };

  const openEditModal = (person: PersonSummary | PersonDetailResponse['person']) => {
    setEditingPerson(person);
    setFormName(person.name);
    setFormPhone(person.phone);
    setFormNotes(person.notes);
    setPersonFormError(null);
    setPersonModalOpen(true);
  };

  const handleSavePerson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      setPersonFormError('Nama peserta wajib diisi.');
      return;
    }
    setSavingPerson(true);
    setPersonFormError(null);
    try {
      if (editingPerson) {
        updatePerson(editingPerson.id, {
          name: formName.trim(),
          phone: formPhone.trim(),
          notes: formNotes.trim(),
        });
        setPersonModalOpen(false);
        onDataChanged('Data peserta berhasil diperbarui.');
      } else {
        createPerson({
          name: formName.trim(),
          phone: formPhone.trim(),
          notes: formNotes.trim(),
        });
        setPersonModalOpen(false);
        onDataChanged('Peserta baru berhasil ditambahkan.');
      }
    } catch (err) {
      setPersonFormError(err instanceof Error ? err.message : 'Gagal menyimpan peserta.');
    } finally {
      setSavingPerson(false);
    }
  };

  const handleDeletePerson = async () => {
    if (!personToDelete) return;
    setDeletingPerson(true);
    try {
      deletePerson(personToDelete.id);
      const deletedId = personToDelete.id;
      setPersonToDelete(null);
      if (selectedPersonId === deletedId) onSelectPerson(null);
      onDataChanged('Peserta berhasil dihapus.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menghapus peserta.');
    } finally {
      setDeletingPerson(false);
    }
  };

  const handleDeletePayment = async () => {
    if (!paymentToDelete) return;
    setDeletingPayment(true);
    try {
      deletePayment(paymentToDelete.id);
      setPaymentToDelete(null);
      onDataChanged('Transaksi pembayaran berhasil dihapus.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menghapus transaksi.');
    } finally {
      setDeletingPayment(false);
    }
  };

  // Person Detail View
  if (selectedPersonId) {
    const enrolledIds = new Set(detail?.categories.map((c) => c.categoryId) ?? []);
    const availableCategories = categories
      .filter((c) => !enrolledIds.has(c.id))
      .map((c) => ({
        id: c.id,
        name: c.name,
        sub: c.status === 'active' ? 'Aktif' : 'Tidak Aktif',
      }));

    return (
      <div className="space-y-4 sm:space-y-6 animate-fade-up">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onSelectPerson(null)}
              className="inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-2 rounded-xl sm:rounded-lg border border-[#232E25] bg-[#111612] px-3.5 text-sm font-medium text-[#CBD4CD] active:bg-[#1B241D] hover:bg-[#1B241D] hover:text-[#F4F7F4]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Kembali</span>
            </button>

            {detail ? (
              <div className="flex sm:hidden items-center gap-2">
                <button
                  type="button"
                  onClick={() => openEditModal(detail.person)}
                  aria-label="Edit peserta"
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#232E25] bg-[#111612] text-[#CBD4CD] active:bg-[#1B241D]"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPersonToDelete({ id: detail.person.id, name: detail.person.name })
                  }
                  aria-label="Hapus peserta"
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#232E25] bg-[#111612] text-red-400 active:bg-red-500/10"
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
                    personId: detail.person.id,
                    personName: detail.person.name,
                    selectType: 'category',
                    availableOptions: availableCategories,
                  })
                }
                className="flex flex-1 sm:flex-none min-h-[44px] sm:min-h-[40px] items-center justify-center gap-1.5 rounded-xl sm:rounded-lg bg-[#7CFC00] px-4 text-sm font-semibold text-[#090C0A] active:bg-[#6EE000] hover:bg-[#6EE000] whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                <span>Ikutkan Kategori</span>
              </button>
              <button
                type="button"
                onClick={() => openEditModal(detail.person)}
                aria-label="Edit peserta"
                className="hidden sm:flex h-10 w-10 items-center justify-center rounded-lg border border-[#232E25] bg-[#111612] text-[#CBD4CD] hover:bg-[#1B241D] hover:text-[#F4F7F4]"
              >
                <Pencil className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setPersonToDelete({ id: detail.person.id, name: detail.person.name })
                }
                aria-label="Hapus peserta"
                className="hidden sm:flex h-10 w-10 items-center justify-center rounded-lg border border-[#232E25] bg-[#111612] text-red-400 hover:bg-red-500/10"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ) : null}
        </div>

        {loadingDetail && !detail ? (
          <div className="h-64 rounded-xl border border-[#232E25] bg-[#111612] animate-pulse" />
        ) : detail ? (
          <>
            <div className="rounded-2xl sm:rounded-xl border border-[#232E25] bg-[#111612] p-4 sm:p-5 md:p-6">
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-display text-lg sm:text-xl font-bold text-[#F4F7F4]">
                    {detail.person.name}
                  </h2>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#9AA89D]">
                    {detail.person.phone ? (
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Phone className="h-3 w-3" />
                        {detail.person.phone}
                      </span>
                    ) : (
                      <span>Tanpa nomor HP</span>
                    )}
                    <span>·</span>
                    <span>{detail.categories.length} kategori</span>
                    {detail.person.notes ? (
                      <>
                        <span>·</span>
                        <span>{detail.person.notes}</span>
                      </>
                    ) : null}
                  </div>
                </div>
                <div className="text-left md:text-right shrink-0">
                  <div className="text-[11px] sm:text-xs text-[#8C9B8F]">Status Keseluruhan</div>
                  <div className={`mt-0.5 text-sm font-semibold ${getStatusTextClass(detail.totals.status)}`}>
                    {getStatusLabel(detail.totals.status)} · {detail.totals.progress}%
                  </div>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-4 border-t border-[#232E25] pt-4">
                <div className="min-w-0">
                  <div className="text-[11px] sm:text-xs text-[#8C9B8F]">Target</div>
                  <div className="mt-0.5 font-mono tabular-nums text-xs sm:text-lg font-semibold text-[#F4F7F4] truncate">
                    {formatRupiah(detail.totals.totalTarget)}
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] sm:text-xs text-[#8C9B8F]">Dibayar</div>
                  <div className="mt-0.5 font-mono tabular-nums text-xs sm:text-lg font-semibold text-[#7CFC00] truncate">
                    {formatRupiah(detail.totals.totalPaid)}
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] sm:text-xs text-[#8C9B8F]">Sisa</div>
                  <div className="mt-0.5 font-mono tabular-nums text-xs sm:text-lg font-semibold text-amber-400 truncate">
                    {formatRupiah(detail.totals.remaining)}
                  </div>
                </div>
              </div>
              <div className="mt-3.5">
                <ProgressBar
                  progress={detail.totals.progress}
                  status={detail.totals.status}
                  showLabel={false}
                  heightClass="h-2"
                />
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="font-display text-sm font-semibold text-[#F4F7F4]">
                Rincian per Kategori Iuran
              </h3>

              {detail.categories.length === 0 ? (
                <div className="rounded-xl border border-[#232E25] bg-[#111612] p-8 text-center">
                  <p className="text-sm text-[#9AA89D]">
                    Peserta ini belum terdaftar pada kategori iuran mana pun.
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenTargetModal({
                        mode: 'create',
                        personId: detail.person.id,
                        personName: detail.person.name,
                        selectType: 'category',
                        availableOptions: availableCategories,
                      })
                    }
                    className="mt-4 inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-[#7CFC00] px-4 text-sm font-semibold text-[#090C0A] hover:bg-[#6EE000]"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Ikutkan ke Kategori</span>
                  </button>
                </div>
              ) : (
                detail.categories.map((cat) => {
                  const isExpanded = expandedCategoryId === cat.categoryId;
                  return (
                    <div
                      key={cat.categoryId}
                      className="rounded-2xl sm:rounded-xl border border-[#232E25] bg-[#111612] overflow-hidden"
                    >
                      <div className="p-4 sm:p-5">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedCategoryId(isExpanded ? null : cat.categoryId)
                              }
                              className="flex w-full min-h-[36px] items-center justify-between sm:justify-start gap-2 text-left"
                            >
                              <span className="font-display text-base font-semibold text-[#F4F7F4] truncate">
                                {cat.categoryName}
                              </span>
                              {isExpanded ? (
                                <ChevronUp className="h-4.5 w-4.5 shrink-0 text-[#8C9B8F]" />
                              ) : (
                                <ChevronDown className="h-4.5 w-4.5 shrink-0 text-[#8C9B8F]" />
                              )}
                            </button>
                            <div className="mt-0.5 text-xs leading-relaxed text-[#8C9B8F]">
                              Target {formatRupiah(cat.targetAmount)} · Dibayar{' '}
                              <span className="text-[#CBD4CD] font-mono tabular-nums">
                                {formatRupiah(cat.totalPaid)}
                              </span>{' '}
                              · Sisa{' '}
                              <span className="text-amber-400 font-mono tabular-nums">
                                {formatRupiah(cat.remaining)}
                              </span>
                              {cat.overpayment > 0
                                ? ` · Lebih ${formatRupiah(cat.overpayment)}`
                                : ''}
                            </div>
                          </div>

                          <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                onOpenTargetModal({
                                  mode: 'edit',
                                  targetId: cat.targetId,
                                  personId: detail.person.id,
                                  personName: detail.person.name,
                                  categoryId: cat.categoryId,
                                  categoryName: cat.categoryName,
                                  currentTarget: cat.targetAmount,
                                })
                              }
                              className="min-h-[44px] sm:min-h-[38px] rounded-xl sm:rounded-lg border border-[#232E25] px-3 text-xs font-medium text-[#CBD4CD] active:bg-[#1B241D] hover:bg-[#1B241D] hover:text-[#F4F7F4] whitespace-nowrap"
                            >
                              Ubah Target
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onOpenPaymentModal({
                                  mode: 'create',
                                  personId: detail.person.id,
                                  personName: detail.person.name,
                                  categoryId: cat.categoryId,
                                  categoryName: cat.categoryName,
                                  targetAmount: cat.targetAmount,
                                  currentPaid: cat.totalPaid,
                                })
                              }
                              className="min-h-[44px] sm:min-h-[38px] rounded-xl sm:rounded-lg bg-[#7CFC00] px-3.5 text-xs font-semibold text-[#090C0A] active:bg-[#6EE000] hover:bg-[#6EE000] whitespace-nowrap"
                            >
                              Catat Bayar
                            </button>
                          </div>
                        </div>

                        <div className="mt-3.5">
                          <ProgressBar progress={cat.progress} status={cat.status} />
                        </div>
                      </div>

                      {isExpanded ? (
                        <div className="border-t border-[#232E25] bg-[#0D110E] p-4 sm:p-5 space-y-5">
                          <div>
                            <h4 className="mb-2 text-xs font-semibold text-[#CBD4CD]">
                              Riwayat Cicilan ({cat.payments.length})
                            </h4>
                            {cat.payments.length === 0 ? (
                              <p className="text-xs text-[#8C9B8F]">
                                Belum ada pembayaran tercatat di kategori ini.
                              </p>
                            ) : (
                              <div className="divide-y divide-[#232E25]">
                                {cat.payments.map((pay) => (
                                  <div
                                    key={pay.id}
                                    className="flex items-center justify-between gap-2 py-2.5 text-xs"
                                  >
                                    <div className="min-w-0">
                                      <div className="font-mono tabular-nums text-sm sm:text-xs font-semibold text-[#7CFC00]">
                                        {formatRupiah(pay.amount)}
                                        {pay.isOverpayment ? (
                                          <span className="ml-2 font-sans text-[11px] font-normal text-amber-400">
                                            (Lebih bayar)
                                          </span>
                                        ) : null}
                                      </div>
                                      <div className="mt-0.5 text-[#8C9B8F]">
                                        {formatDateID(pay.paymentDate)} · {pay.paymentMethod}
                                        {pay.description ? ` · ${pay.description}` : ''}
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-0.5 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onOpenPaymentModal({
                                            mode: 'edit',
                                            payment: pay,
                                          })
                                        }
                                        aria-label="Edit transaksi"
                                        className="flex h-10 w-10 sm:h-8 sm:w-8 items-center justify-center rounded-lg sm:rounded-md text-[#9AA89D] active:bg-[#1B241D] hover:bg-[#1B241D] hover:text-[#F4F7F4]"
                                      >
                                        <Pencil className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setPaymentToDelete(pay)}
                                        aria-label="Hapus transaksi"
                                        className="flex h-10 w-10 sm:h-8 sm:w-8 items-center justify-center rounded-lg sm:rounded-md text-red-400 active:bg-red-500/10 hover:bg-red-500/10"
                                      >
                                        <Trash2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>

                          {cat.targetHistory.length > 0 ? (
                            <div className="border-t border-[#232E25] pt-4">
                              <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#CBD4CD]">
                                <History className="h-3.5 w-3.5 text-[#8C9B8F]" />
                                <span>Riwayat Perubahan Target</span>
                              </h4>
                              <div className="divide-y divide-[#232E25]">
                                {cat.targetHistory.map((h) => (
                                  <div
                                    key={h.id}
                                    className="flex flex-wrap items-baseline justify-between gap-2 py-2 text-xs"
                                  >
                                    <div>
                                      <span className="font-mono tabular-nums text-[#F4F7F4]">
                                        {h.oldTarget === 0
                                          ? `Target awal ${formatRupiah(h.newTarget)}`
                                          : `${formatRupiah(h.oldTarget)} → ${formatRupiah(h.newTarget)}`}
                                      </span>
                                      {h.changeNote ? (
                                        <span className="ml-2 text-[#9AA89D]">
                                          · {h.changeNote}
                                        </span>
                                      ) : null}
                                    </div>
                                    <span className="text-[11px] text-[#8C9B8F]">
                                      {formatDateTimeID(h.changedAt)}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  );
                })
              )}
            </div>
          </>
        ) : null}

        {/* Edit Person Modal & Delete Confirm */}
        <Modal
          open={personModalOpen}
          onClose={savingPerson ? () => {} : () => setPersonModalOpen(false)}
          title={editingPerson ? 'Edit Peserta' : 'Tambah Peserta'}
          maxWidthClass="max-w-md"
          footer={
            <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center sm:justify-end">
              <button
                type="button"
                onClick={() => setPersonModalOpen(false)}
                className="min-h-[46px] sm:min-h-[42px] rounded-xl sm:rounded-lg border border-[#232E25] px-4 text-sm font-medium text-[#CBD4CD] active:bg-[#1B241D] hover:bg-[#1B241D]"
              >
                Batal
              </button>
              <button
                type="submit"
                form="person-detail-form"
                disabled={savingPerson}
                className="min-h-[46px] sm:min-h-[42px] rounded-xl sm:rounded-lg bg-[#7CFC00] px-5 text-sm font-semibold text-[#090C0A] active:bg-[#6EE000] hover:bg-[#6EE000] disabled:opacity-50"
              >
                {savingPerson ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          }
        >
          <form id="person-detail-form" onSubmit={(e) => void handleSavePerson(e)} className="space-y-4">
            {personFormError ? (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
                {personFormError}
              </div>
            ) : null}
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#CBD4CD]">Nama Peserta</label>
              <input
                type="text"
                required
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="Contoh: Andi Saputra"
                className="w-full min-h-[46px] rounded-xl border border-[#232E25] bg-[#0D110E] px-3 text-base sm:text-sm text-[#F4F7F4] placeholder-[#5B685E] outline-none focus:border-[#7CFC00]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#CBD4CD]">Nomor HP (opsional)</label>
              <input
                type="tel"
                value={formPhone}
                onChange={(e) => setFormPhone(e.target.value)}
                placeholder="0812..."
                className="w-full min-h-[46px] rounded-xl border border-[#232E25] bg-[#0D110E] px-3 font-mono text-base sm:text-sm text-[#F4F7F4] placeholder-[#5B685E] outline-none focus:border-[#7CFC00]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#CBD4CD]">Catatan (opsional)</label>
              <textarea
                rows={3}
                value={formNotes}
                onChange={(e) => setFormNotes(e.target.value)}
                placeholder="Catatan tambahan peserta..."
                className="w-full rounded-xl border border-[#232E25] bg-[#0D110E] px-3 py-2.5 text-base sm:text-sm text-[#F4F7F4] placeholder-[#5B685E] outline-none focus:border-[#7CFC00]"
              />
            </div>
          </form>
        </Modal>

        <ConfirmDialog
          open={Boolean(personToDelete)}
          onClose={() => setPersonToDelete(null)}
          onConfirm={handleDeletePerson}
          title="Hapus Peserta"
          description={`Yakin ingin menghapus ${personToDelete?.name ?? ''}? Seluruh target dan riwayat pembayaran peserta ini di semua kategori akan ikut terhapus permanen.`}
          confirmLabel="Ya, Hapus"
          loading={deletingPerson}
        />

        <ConfirmDialog
          open={Boolean(paymentToDelete)}
          onClose={() => setPaymentToDelete(null)}
          onConfirm={handleDeletePayment}
          title="Hapus Transaksi Pembayaran"
          description={`Hapus transaksi sebesar ${
            paymentToDelete ? formatRupiah(paymentToDelete.amount) : ''
          } pada ${paymentToDelete ? formatDateID(paymentToDelete.paymentDate) : ''}? Perhitungan sisa dan status akan diperbarui otomatis.`}
          confirmLabel="Hapus Transaksi"
          loading={deletingPayment}
        />
      </div>
    );
  }

  // People List View
  return (
    <div className="space-y-5 animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8C9B8F]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama atau nomor HP..."
            className="w-full min-h-[44px] sm:min-h-[42px] rounded-xl sm:rounded-lg border border-[#232E25] bg-[#111612] pl-10 pr-3 text-base sm:text-sm text-[#F4F7F4] placeholder-[#6F7E72] outline-none focus:border-[#7CFC00]"
          />
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="flex min-h-[46px] sm:min-h-[42px] items-center justify-center gap-2 rounded-xl sm:rounded-lg bg-[#7CFC00] px-4 text-sm font-semibold text-[#090C0A] active:bg-[#6EE000] hover:bg-[#6EE000] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>Tambah Peserta</span>
        </button>
      </div>

      {loading && peopleList.length === 0 ? (
        <div className="space-y-2.5">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-16 rounded-xl border border-[#232E25] bg-[#111612] animate-pulse"
            />
          ))}
        </div>
      ) : filteredPeople.length === 0 ? (
        <div className="rounded-xl border border-[#232E25] bg-[#111612] p-10 text-center">
          <p className="text-sm font-medium text-[#F4F7F4]">
            {search.trim()
              ? 'Peserta tidak ditemukan.'
              : 'Belum ada data peserta.'}
          </p>
          <p className="mt-1 text-xs text-[#8C9B8F]">
            {search.trim()
              ? 'Coba kata kunci pencarian lain.'
              : 'Tambahkan peserta agar dapat dimasukkan ke berbagai kategori iuran.'}
          </p>
          {!search.trim() ? (
            <button
              type="button"
              onClick={openCreateModal}
              className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#7CFC00] px-4 text-sm font-semibold text-[#090C0A] hover:bg-[#6EE000]"
            >
              <Plus className="h-4 w-4" />
              <span>Tambah Peserta Pertama</span>
            </button>
          ) : null}
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden md:block rounded-xl border border-[#232E25] bg-[#111612] overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#232E25] text-xs font-medium text-[#8C9B8F]">
                  <th className="py-3.5 px-5">Nama Peserta</th>
                  <th className="py-3.5 px-4">Kategori</th>
                  <th className="py-3.5 px-4 text-right">Total Target</th>
                  <th className="py-3.5 px-4 text-right">Sudah Dibayar</th>
                  <th className="py-3.5 px-4 text-right">Sisa</th>
                  <th className="py-3.5 px-4 w-40">Progres</th>
                  <th className="py-3.5 px-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#232E25] text-sm">
                {filteredPeople.map((person) => (
                  <tr
                    key={person.id}
                    className="transition-colors hover:bg-[#161D17]"
                  >
                    <td className="py-3.5 px-5">
                      <button
                        type="button"
                        onClick={() => onSelectPerson(person.id)}
                        className="font-medium text-[#F4F7F4] hover:text-[#7CFC00] transition-colors text-left"
                      >
                        {person.name}
                      </button>
                      <div className="mt-0.5 text-xs text-[#8C9B8F]">
                        {person.phone || 'Tanpa No. HP'}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-[#CBD4CD]">
                      {person.categoryCount}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-[#F4F7F4]">
                      {formatRupiah(person.totalTarget)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-[#7CFC00]">
                      {formatRupiah(person.totalPaid)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-amber-400">
                      {formatRupiah(person.remaining)}
                    </td>
                    <td className="py-3.5 px-4">
                      <ProgressBar
                        progress={person.progress}
                        status={person.status}
                        heightClass="h-1.5"
                      />
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(person)}
                          aria-label={`Edit ${person.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded-md text-[#9AA89D] hover:bg-[#1B241D] hover:text-[#F4F7F4]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPersonToDelete({ id: person.id, name: person.name })
                          }
                          aria-label={`Hapus ${person.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded-md text-red-400 hover:bg-red-500/10"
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

          {/* Mobile touch cards */}
          <div className="md:hidden space-y-2.5">
            {filteredPeople.map((person) => (
              <div
                key={person.id}
                className="rounded-2xl border border-[#232E25] bg-[#111612] p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectPerson(person.id)}
                    className="min-w-0 min-h-[44px] flex-1 text-left"
                  >
                    <div className="text-base font-semibold text-[#F4F7F4] truncate">
                      {person.name}
                    </div>
                    <div className="mt-0.5 text-xs text-[#8C9B8F] truncate">
                      {person.categoryCount} kategori
                      {person.phone ? ` · ${person.phone}` : ''}
                    </div>
                  </button>
                  <div className="flex items-center gap-0.5 -mr-1.5 -mt-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditModal(person)}
                      aria-label={`Edit ${person.name}`}
                      className="flex h-11 w-11 items-center justify-center rounded-xl text-[#9AA89D] active:bg-[#1B241D]"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPersonToDelete({ id: person.id, name: person.name })
                      }
                      aria-label={`Hapus ${person.name}`}
                      className="flex h-11 w-11 items-center justify-center rounded-xl text-red-400 active:bg-red-500/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1.5 border-t border-[#232E25] pt-2.5 text-xs">
                  <div className="min-w-0">
                    <div className="text-[11px] text-[#8C9B8F]">Target</div>
                    <div className="mt-0.5 font-mono tabular-nums text-[11px] font-medium text-[#F4F7F4] truncate">
                      {formatRupiah(person.totalTarget)}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] text-[#8C9B8F]">Dibayar</div>
                    <div className="mt-0.5 font-mono tabular-nums text-[11px] font-medium text-[#7CFC00] truncate">
                      {formatRupiah(person.totalPaid)}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] text-[#8C9B8F]">Sisa</div>
                    <div className="mt-0.5 font-mono tabular-nums text-[11px] font-medium text-amber-400 truncate">
                      {formatRupiah(person.remaining)}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectPerson(person.id)}
                  className="block w-full text-left"
                >
                  <ProgressBar progress={person.progress} status={person.status} />
                </button>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Create / Edit Person Modal */}
      <Modal
        open={personModalOpen}
        onClose={savingPerson ? () => {} : () => setPersonModalOpen(false)}
        title={editingPerson ? 'Edit Peserta' : 'Tambah Peserta Baru'}
        maxWidthClass="max-w-md"
        footer={
          <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center sm:justify-end">
            <button
              type="button"
              onClick={() => setPersonModalOpen(false)}
              className="min-h-[46px] sm:min-h-[42px] rounded-xl sm:rounded-lg border border-[#232E25] px-4 text-sm font-medium text-[#CBD4CD] active:bg-[#1B241D] hover:bg-[#1B241D]"
            >
              Batal
            </button>
            <button
              type="submit"
              form="person-list-form"
              disabled={savingPerson}
              className="min-h-[46px] sm:min-h-[42px] rounded-xl sm:rounded-lg bg-[#7CFC00] px-5 text-sm font-semibold text-[#090C0A] active:bg-[#6EE000] hover:bg-[#6EE000] disabled:opacity-50"
            >
              {savingPerson ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        }
      >
        <form id="person-list-form" onSubmit={(e) => void handleSavePerson(e)} className="space-y-4">
          {personFormError ? (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
              {personFormError}
            </div>
          ) : null}

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#CBD4CD]">
              Nama Peserta
            </label>
            <input
              type="text"
              required
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="Contoh: Andi Saputra"
              className="w-full min-h-[46px] rounded-xl border border-[#232E25] bg-[#0D110E] px-3 text-base sm:text-sm text-[#F4F7F4] placeholder-[#5B685E] outline-none focus:border-[#7CFC00]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#CBD4CD]">
              Nomor HP (opsional)
            </label>
            <input
              type="tel"
              value={formPhone}
              onChange={(e) => setFormPhone(e.target.value)}
              placeholder="0812..."
              className="w-full min-h-[46px] rounded-xl border border-[#232E25] bg-[#0D110E] px-3 font-mono text-base sm:text-sm text-[#F4F7F4] placeholder-[#5B685E] outline-none focus:border-[#7CFC00]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#CBD4CD]">
              Catatan (opsional)
            </label>
            <textarea
              rows={3}
              value={formNotes}
              onChange={(e) => setFormNotes(e.target.value)}
              placeholder="Catatan tambahan peserta..."
              className="w-full rounded-xl border border-[#232E25] bg-[#0D110E] px-3 py-2.5 text-base sm:text-sm text-[#F4F7F4] placeholder-[#5B685E] outline-none focus:border-[#7CFC00]"
            />
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(personToDelete)}
        onClose={() => setPersonToDelete(null)}
        onConfirm={handleDeletePerson}
        title="Hapus Peserta"
        description={`Yakin ingin menghapus ${personToDelete?.name ?? ''}? Seluruh target dan riwayat pembayaran peserta ini di semua kategori akan ikut terhapus permanen.`}
        confirmLabel="Ya, Hapus"
        loading={deletingPerson}
      />
    </div>
  );
}
