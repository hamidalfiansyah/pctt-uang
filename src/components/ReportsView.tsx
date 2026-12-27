import React, { useEffect, useState } from 'react';
import { Download, FileText } from 'lucide-react';
import {
  getCategoryReport,
  getPersonReport,
  listCategories,
  listPeople,
} from '../lib/localStore';
import {
  exportCategoryReportExcel,
  exportCategoryReportPDF,
  exportPersonReportExcel,
  exportPersonReportPDF,
} from '../lib/export';
import {
  formatDateID,
  formatRupiah,
  getStatusLabel,
  getStatusTextClass,
} from '../lib/format';
import { ProgressBar } from './ui/ProgressBar';
import type {
  CategorySummary,
  PersonSummary,
  ReportCategoryResponse,
  ReportMode,
  ReportPersonResponse,
} from '../types';

interface ReportsViewProps {
  refreshToken: number;
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
}

export function ReportsView({ refreshToken, onSuccess, onError }: ReportsViewProps) {
  const [mode, setMode] = useState<ReportMode>('category');
  const [categories, setCategories] = useState<CategorySummary[]>([]);
  const [people, setPeople] = useState<PersonSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [loadingOptions, setLoadingOptions] = useState(true);

  const [report, setReport] = useState<
    ReportCategoryResponse | ReportPersonResponse | null
  >(null);
  const [loadingReport, setLoadingReport] = useState(false);

  useEffect(() => {
    try {
      setCategories(listCategories());
      setPeople(listPeople());
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal memuat opsi laporan.');
    } finally {
      setLoadingOptions(false);
    }
  }, [refreshToken, onError]);

  useEffect(() => {
    const list = mode === 'category' ? categories : people;
    if (list.length === 0) {
      setSelectedId('');
      setReport(null);
      return;
    }
    if (!list.some((item) => String(item.id) === selectedId)) {
      setSelectedId(String(list[0].id));
    }
  }, [mode, categories, people, selectedId]);

  useEffect(() => {
    if (!selectedId) {
      setReport(null);
      return;
    }
    setLoadingReport(true);
    try {
      const id = Number(selectedId);
      setReport(mode === 'person' ? getPersonReport(id) : getCategoryReport(id));
    } catch (err) {
      setReport(null);
      onError(err instanceof Error ? err.message : 'Gagal memuat laporan.');
    } finally {
      setLoadingReport(false);
    }
  }, [mode, selectedId, refreshToken, onError]);

  const handleExportExcel = () => {
    if (!report) return;
    try {
      if (report.mode === 'category') exportCategoryReportExcel(report);
      else exportPersonReportExcel(report);
      onSuccess('Laporan Excel (.xlsx) berhasil diunduh.');
    } catch {
      onError('Gagal mengekspor laporan Excel.');
    }
  };

  const handleExportPDF = () => {
    if (!report) return;
    try {
      if (report.mode === 'category') exportCategoryReportPDF(report);
      else exportPersonReportPDF(report);
      onSuccess('Laporan PDF (.pdf) berhasil diunduh.');
    } catch {
      onError('Gagal mengekspor laporan PDF.');
    }
  };

  const options = mode === 'category' ? categories : people;

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3">
          <div className="grid grid-cols-2 sm:flex items-center gap-1 rounded-xl sm:rounded-lg border border-[#232E25] bg-[#111612] p-1 w-full sm:w-auto sm:self-start">
            <button
              type="button"
              onClick={() => setMode('category')}
              className={`min-h-[42px] sm:min-h-[36px] rounded-lg sm:rounded-md px-3.5 text-xs font-medium transition-colors whitespace-nowrap ${
                mode === 'category'
                  ? 'bg-[#1F2B21] text-[#F4F7F4]'
                  : 'text-[#8C9B8F] hover:text-[#F4F7F4]'
              }`}
            >
              Per Kategori
            </button>
            <button
              type="button"
              onClick={() => setMode('person')}
              className={`min-h-[42px] sm:min-h-[36px] rounded-lg sm:rounded-md px-3.5 text-xs font-medium transition-colors whitespace-nowrap ${
                mode === 'person'
                  ? 'bg-[#1F2B21] text-[#F4F7F4]'
                  : 'text-[#8C9B8F] hover:text-[#F4F7F4]'
              }`}
            >
              Per Peserta
            </button>
          </div>

          <select
            value={selectedId}
            disabled={loadingOptions || options.length === 0}
            onChange={(e) => setSelectedId(e.target.value)}
            aria-label={mode === 'category' ? 'Pilih kategori laporan' : 'Pilih peserta laporan'}
            className="w-full sm:w-auto min-h-[44px] sm:min-h-[42px] sm:min-w-[220px] rounded-xl sm:rounded-lg border border-[#232E25] bg-[#111612] px-3 text-base sm:text-sm text-[#F4F7F4] outline-none focus:border-[#7CFC00] disabled:opacity-50"
          >
            {options.length === 0 ? (
              <option value="">
                {mode === 'category' ? 'Belum ada kategori' : 'Belum ada peserta'}
              </option>
            ) : (
              options.map((opt) => (
                <option key={opt.id} value={String(opt.id)}>
                  {opt.name}
                </option>
              ))
            )}
          </select>
        </div>

        <div className="grid grid-cols-2 sm:flex items-center gap-2">
          <button
            type="button"
            disabled={!report || loadingReport}
            onClick={handleExportExcel}
            className="inline-flex min-h-[44px] sm:min-h-[42px] items-center justify-center gap-2 rounded-xl sm:rounded-lg border border-[#232E25] bg-[#161D17] px-4 text-xs font-semibold text-[#F4F7F4] active:bg-[#1B241D] hover:bg-[#1B241D] disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="h-4 w-4 text-[#7CFC00]" />
            <span>Ekspor Excel</span>
          </button>
          <button
            type="button"
            disabled={!report || loadingReport}
            onClick={handleExportPDF}
            className="inline-flex min-h-[44px] sm:min-h-[42px] items-center justify-center gap-2 rounded-xl sm:rounded-lg bg-[#7CFC00] px-4 text-xs font-semibold text-[#090C0A] active:bg-[#6EE000] hover:bg-[#6EE000] disabled:opacity-50 whitespace-nowrap"
          >
            <FileText className="h-4 w-4" />
            <span>Ekspor PDF</span>
          </button>
        </div>
      </div>

      {loadingReport && !report ? (
        <div className="h-64 rounded-xl border border-[#232E25] bg-[#111612] animate-pulse" />
      ) : !report ? (
        <div className="rounded-xl border border-[#232E25] bg-[#111612] p-10 text-center">
          <p className="text-sm font-medium text-[#F4F7F4]">
            Belum ada data untuk laporan.
          </p>
          <p className="mt-1 text-xs text-[#8C9B8F]">
            Tambahkan kategori iuran dan peserta terlebih dahulu untuk melihat laporan dan mengekspor Excel/PDF.
          </p>
        </div>
      ) : report.mode === 'category' ? (
        <div className="space-y-5">
          {/* Category Report Summary */}
          <div className="rounded-2xl sm:rounded-xl border border-[#232E25] bg-[#111612] p-4 sm:p-5 md:p-6">
            <div className="mb-3.5">
              <h2 className="font-display text-base sm:text-lg font-bold text-[#F4F7F4]">
                Laporan Kategori: {report.category.name}
              </h2>
              <p className="mt-0.5 text-xs text-[#8C9B8F]">
                {report.organizationName} · Periode {formatDateID(report.category.startDate)} –{' '}
                {report.category.endDate ? formatDateID(report.category.endDate) : 'Berjalan'}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 sm:gap-4 border-t border-[#232E25] pt-4">
              <div className="min-w-0">
                <div className="text-[11px] sm:text-xs text-[#8C9B8F]">Target</div>
                <div className="mt-0.5 font-mono tabular-nums text-xs sm:text-lg font-semibold text-[#F4F7F4] truncate">
                  {formatRupiah(report.category.totalTarget)}
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[11px] sm:text-xs text-[#8C9B8F]">Terkumpul</div>
                <div className="mt-0.5 font-mono tabular-nums text-xs sm:text-lg font-semibold text-[#7CFC00] truncate">
                  {formatRupiah(report.category.totalCollected)}
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[11px] sm:text-xs text-[#8C9B8F]">Kurang</div>
                <div className="mt-0.5 font-mono tabular-nums text-xs sm:text-lg font-semibold text-amber-400 truncate">
                  {formatRupiah(report.category.totalRemaining)}
                </div>
              </div>
            </div>
            <div className="mt-3.5">
              <ProgressBar
                progress={report.category.progress}
                status={
                  report.category.totalCollected === 0
                    ? 'BELUM_BAYAR'
                    : report.category.totalRemaining === 0 &&
                        report.category.totalTarget > 0
                      ? 'LUNAS'
                      : 'BELUM_LUNAS'
                }
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Paid Participants */}
            <section className="rounded-xl border border-[#232E25] bg-[#111612] p-5">
              <h3 className="font-display text-sm font-semibold text-[#7CFC00] mb-3">
                Peserta Lunas ({report.paidParticipants.length})
              </h3>
              {report.paidParticipants.length === 0 ? (
                <p className="text-xs text-[#8C9B8F]">Belum ada peserta yang lunas.</p>
              ) : (
                <div className="divide-y divide-[#232E25] text-xs">
                  {report.paidParticipants.map((p) => (
                    <div key={p.targetId} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <div className="font-medium text-[#F4F7F4] truncate">{p.name}</div>
                        <div className="text-[#8C9B8F]">
                          Target {formatRupiah(p.targetAmount)}
                        </div>
                      </div>
                      <div className="text-right font-mono tabular-nums text-[#7CFC00] shrink-0">
                        {formatRupiah(p.totalPaid)}
                        {p.overpayment > 0 ? (
                          <div className="text-[10px] text-amber-400">
                            +{formatRupiah(p.overpayment)}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Unpaid / Partial Participants */}
            <section className="rounded-xl border border-[#232E25] bg-[#111612] p-5">
              <h3 className="font-display text-sm font-semibold text-amber-400 mb-3">
                Belum Lunas & Belum Bayar (
                {report.partialParticipants.length + report.unpaidParticipants.length})
              </h3>
              {report.partialParticipants.length + report.unpaidParticipants.length === 0 ? (
                <p className="text-xs text-[#8C9B8F]">Seluruh peserta sudah lunas.</p>
              ) : (
                <div className="divide-y divide-[#232E25] text-xs">
                  {[...report.partialParticipants, ...report.unpaidParticipants].map((p) => (
                    <div key={p.targetId} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <div className="font-medium text-[#F4F7F4] truncate">{p.name}</div>
                        <div className="text-[#8C9B8F]">
                          <span className={getStatusTextClass(p.status)}>
                            {getStatusLabel(p.status)}
                          </span>{' '}
                          · {formatRupiah(p.totalPaid)} / {formatRupiah(p.targetAmount)}
                        </div>
                      </div>
                      <div className="text-right font-mono tabular-nums text-amber-400 shrink-0">
                        Kurang {formatRupiah(p.remaining)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Income history */}
          <section className="rounded-2xl sm:rounded-xl border border-[#232E25] bg-[#111612] p-4 sm:p-5">
            <h3 className="font-display text-sm font-semibold text-[#F4F7F4] mb-3">
              Riwayat Pemasukan ({report.payments.length})
            </h3>
            {report.payments.length === 0 ? (
              <p className="text-xs text-[#8C9B8F]">Belum ada pemasukan tercatat.</p>
            ) : (
              <>
                <div className="md:hidden divide-y divide-[#232E25]">
                  {report.payments.map((pay) => (
                    <div key={pay.id} className="flex items-start justify-between gap-3 py-3 text-xs">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#F4F7F4] truncate">
                          {pay.personName}
                        </div>
                        <div className="mt-0.5 text-[#8C9B8F]">
                          {formatDateID(pay.paymentDate)} · {pay.paymentMethod}
                        </div>
                        {pay.description || pay.isOverpayment ? (
                          <div className="mt-0.5 text-[#9AA89D] truncate">
                            {pay.description || 'Kelebihan bayar'}
                          </div>
                        ) : null}
                      </div>
                      <div className="font-mono tabular-nums text-sm font-semibold text-[#7CFC00] shrink-0">
                        {formatRupiah(pay.amount)}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse min-w-[540px]">
                    <thead>
                      <tr className="border-b border-[#232E25] text-[#8C9B8F]">
                        <th className="py-2 pr-3">Tanggal</th>
                        <th className="py-2 px-3">Peserta</th>
                        <th className="py-2 px-3">Metode</th>
                        <th className="py-2 px-3">Keterangan</th>
                        <th className="py-2 pl-3 text-right">Nominal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#232E25]">
                      {report.payments.map((pay) => (
                        <tr key={pay.id}>
                          <td className="py-2.5 pr-3 font-mono tabular-nums text-[#CBD4CD] whitespace-nowrap">
                            {formatDateID(pay.paymentDate)}
                          </td>
                          <td className="py-2.5 px-3 font-medium text-[#F4F7F4]">
                            {pay.personName}
                          </td>
                          <td className="py-2.5 px-3 text-[#9AA89D]">{pay.paymentMethod}</td>
                          <td className="py-2.5 px-3 text-[#8C9B8F]">
                            {pay.description || (pay.isOverpayment ? 'Kelebihan bayar' : '-')}
                          </td>
                          <td className="py-2.5 pl-3 text-right font-mono tabular-nums font-semibold text-[#7CFC00] whitespace-nowrap">
                            {formatRupiah(pay.amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Person Report Summary */}
          <div className="rounded-2xl sm:rounded-xl border border-[#232E25] bg-[#111612] p-4 sm:p-5 md:p-6">
            <div className="mb-3.5">
              <h2 className="font-display text-base sm:text-lg font-bold text-[#F4F7F4]">
                Laporan Peserta: {report.person.name}
              </h2>
              <p className="mt-0.5 text-xs text-[#8C9B8F]">
                {report.organizationName}
                {report.person.phone ? ` · ${report.person.phone}` : ''}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 sm:gap-4 border-t border-[#232E25] pt-4">
              <div className="min-w-0">
                <div className="text-[11px] sm:text-xs text-[#8C9B8F]">Target</div>
                <div className="mt-0.5 font-mono tabular-nums text-xs sm:text-lg font-semibold text-[#F4F7F4] truncate">
                  {formatRupiah(report.totals.totalTarget)}
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[11px] sm:text-xs text-[#8C9B8F]">Dibayar</div>
                <div className="mt-0.5 font-mono tabular-nums text-xs sm:text-lg font-semibold text-[#7CFC00] truncate">
                  {formatRupiah(report.totals.totalPaid)}
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[11px] sm:text-xs text-[#8C9B8F]">Kurang</div>
                <div className="mt-0.5 font-mono tabular-nums text-xs sm:text-lg font-semibold text-amber-400 truncate">
                  {formatRupiah(report.totals.remaining)}
                </div>
              </div>
            </div>
            <div className="mt-3.5">
              <ProgressBar
                progress={report.totals.progress}
                status={report.totals.status}
              />
            </div>
          </div>

          <section className="rounded-xl border border-[#232E25] bg-[#111612] p-5">
            <h3 className="font-display text-sm font-semibold text-[#F4F7F4] mb-3">
              Rincian per Kategori ({report.categories.length})
            </h3>
            {report.categories.length === 0 ? (
              <p className="text-xs text-[#8C9B8F]">
                Peserta belum mengikuti kategori apa pun.
              </p>
            ) : (
              <div className="divide-y divide-[#232E25]">
                {report.categories.map((cat) => (
                  <div key={cat.categoryId} className="py-3 space-y-2">
                    <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                      <span className="text-sm font-medium text-[#F4F7F4]">
                        {cat.categoryName}
                      </span>
                      <span className="font-mono tabular-nums text-[#CBD4CD]">
                        {formatRupiah(cat.totalPaid)} / {formatRupiah(cat.targetAmount)}
                      </span>
                    </div>
                    <ProgressBar progress={cat.progress} status={cat.status} />
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl sm:rounded-xl border border-[#232E25] bg-[#111612] p-4 sm:p-5">
            <h3 className="font-display text-sm font-semibold text-[#F4F7F4] mb-3">
              Riwayat Pembayaran ({report.payments.length})
            </h3>
            {report.payments.length === 0 ? (
              <p className="text-xs text-[#8C9B8F]">Belum ada pembayaran tercatat.</p>
            ) : (
              <>
                <div className="md:hidden divide-y divide-[#232E25]">
                  {report.payments.map((pay) => (
                    <div key={pay.id} className="flex items-start justify-between gap-3 py-3 text-xs">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#F4F7F4] truncate">
                          {pay.categoryName}
                        </div>
                        <div className="mt-0.5 text-[#8C9B8F]">
                          {formatDateID(pay.paymentDate)} · {pay.paymentMethod}
                        </div>
                        {pay.description || pay.isOverpayment ? (
                          <div className="mt-0.5 text-[#9AA89D] truncate">
                            {pay.description || 'Kelebihan bayar'}
                          </div>
                        ) : null}
                      </div>
                      <div className="font-mono tabular-nums text-sm font-semibold text-[#7CFC00] shrink-0">
                        {formatRupiah(pay.amount)}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse min-w-[540px]">
                    <thead>
                      <tr className="border-b border-[#232E25] text-[#8C9B8F]">
                        <th className="py-2 pr-3">Tanggal</th>
                        <th className="py-2 px-3">Kategori</th>
                        <th className="py-2 px-3">Metode</th>
                        <th className="py-2 px-3">Keterangan</th>
                        <th className="py-2 pl-3 text-right">Nominal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#232E25]">
                      {report.payments.map((pay) => (
                        <tr key={pay.id}>
                          <td className="py-2.5 pr-3 font-mono tabular-nums text-[#CBD4CD] whitespace-nowrap">
                            {formatDateID(pay.paymentDate)}
                          </td>
                          <td className="py-2.5 px-3 font-medium text-[#F4F7F4]">
                            {pay.categoryName}
                          </td>
                          <td className="py-2.5 px-3 text-[#9AA89D]">{pay.paymentMethod}</td>
                          <td className="py-2.5 px-3 text-[#8C9B8F]">
                            {pay.description || (pay.isOverpayment ? 'Kelebihan bayar' : '-')}
                          </td>
                          <td className="py-2.5 pl-3 text-right font-mono tabular-nums font-semibold text-[#7CFC00] whitespace-nowrap">
                            {formatRupiah(pay.amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
