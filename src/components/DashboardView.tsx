import React, { useEffect, useState } from 'react';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { ArrowRight, FolderPlus, UserPlus } from 'lucide-react';
import { getDashboard } from '../lib/localStore';
import { formatDateID, formatRupiah } from '../lib/format';
import { ProgressBar } from './ui/ProgressBar';
import type { DashboardResponse } from '../types';
import type { NavSection } from './AppShell';

interface DashboardViewProps {
  refreshToken: number;
  onNavigate: (section: NavSection) => void;
  onOpenCategory: (categoryId: number) => void;
  onOpenPerson: (personId: number) => void;
  onError: (message: string) => void;
}

const CHART_COLORS = {
  paid: '#7CFC00',
  partial: '#F59E0B',
  unpaid: '#39483C',
};

export function DashboardView({
  refreshToken,
  onNavigate,
  onOpenCategory,
  onOpenPerson,
  onError,
}: DashboardViewProps) {
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    try {
      const catId = selectedCategoryId !== 'all' ? Number(selectedCategoryId) : null;
      setData(getDashboard(catId));
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal memuat dashboard.');
    } finally {
      setLoading(false);
    }
  }, [selectedCategoryId, refreshToken, onError]);

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="h-24 rounded-xl border border-[#232E25] bg-[#111612] animate-pulse"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
          <div className="lg:col-span-2 h-80 rounded-xl border border-[#232E25] bg-[#111612] animate-pulse" />
          <div className="lg:col-span-3 h-80 rounded-xl border border-[#232E25] bg-[#111612] animate-pulse" />
        </div>
      </div>
    );
  }

  if (!data) return null;

  const { summary, categories, recentPayments } = data;
  const totalChart = summary.paidCount + summary.partialCount + summary.unpaidCount;
  const chartData = [
    { name: 'Lunas', value: summary.paidCount, color: CHART_COLORS.paid },
    { name: 'Belum Lunas', value: summary.partialCount, color: CHART_COLORS.partial },
    { name: 'Belum Bayar', value: summary.unpaidCount, color: CHART_COLORS.unpaid },
  ].filter((d) => d.value > 0);

  const isBrandEmpty =
    categories.length === 0 && summary.totalPeople === 0 && recentPayments.length === 0;

  return (
    <div className="space-y-4 sm:space-y-6 animate-fade-up">
      {/* Category filter bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
        <div className="text-xs sm:text-sm text-[#9AA89D]">
          {selectedCategoryId === 'all'
            ? 'Ringkasan gabungan seluruh kategori iuran.'
            : `Menampilkan ringkasan kategori ${
                categories.find((c) => String(c.id) === selectedCategoryId)?.name ?? ''
              }.`}
        </div>
        <div className="flex items-center gap-2 sm:shrink-0">
          <label
            htmlFor="dashboard-category-filter"
            className="hidden sm:inline text-xs text-[#8C9B8F] whitespace-nowrap"
          >
            Filter Kategori
          </label>
          <select
            id="dashboard-category-filter"
            aria-label="Filter kategori iuran"
            value={selectedCategoryId}
            onChange={(e) => setSelectedCategoryId(e.target.value)}
            className="w-full sm:w-auto min-h-[44px] sm:min-h-[40px] rounded-xl sm:rounded-lg border border-[#232E25] bg-[#111612] px-3 text-base sm:text-sm text-[#F4F7F4] outline-none focus:border-[#7CFC00]"
          >
            <option value="all">Semua Kategori</option>
            {categories.map((cat) => (
              <option key={cat.id} value={String(cat.id)}>
                {cat.name}
                {cat.status === 'inactive' ? ' (Tidak Aktif)' : ''}
              </option>
            ))}
          </select>
        </div>
      </div>

      {isBrandEmpty ? (
        <div className="rounded-2xl sm:rounded-xl border border-[#232E25] bg-[#111612] p-6 sm:p-8 md:p-10 text-center">
          <h2 className="font-display text-lg sm:text-xl font-semibold text-[#F4F7F4]">
            Mulai Catat Iuran Pertama Anda
          </h2>
          <p className="mx-auto mt-2 max-w-md text-xs sm:text-sm leading-relaxed text-[#9AA89D]">
            Data Anda tersimpan langsung di perangkat ini tanpa perlu login. Buat kategori iuran dan tambahkan data peserta untuk mulai menetapkan target serta mencatat pembayaran.
          </p>
          <div className="mt-5 flex flex-col sm:flex-row items-center justify-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => onNavigate('categories')}
              className="flex w-full sm:w-auto min-h-[46px] sm:min-h-[44px] items-center justify-center gap-2 rounded-xl sm:rounded-lg bg-[#7CFC00] px-5 text-sm font-semibold text-[#090C0A] active:bg-[#6EE000] hover:bg-[#6EE000]"
            >
              <FolderPlus className="h-4 w-4" />
              <span>Buat Kategori Iuran</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('people')}
              className="flex w-full sm:w-auto min-h-[46px] sm:min-h-[44px] items-center justify-center gap-2 rounded-xl sm:rounded-lg border border-[#232E25] bg-[#161D17] px-5 text-sm font-medium text-[#F4F7F4] active:bg-[#1B241D] hover:bg-[#1B241D]"
            >
              <UserPlus className="h-4 w-4" />
              <span>Tambah Peserta</span>
            </button>
          </div>
        </div>
      ) : null}

      {/* Summary Metrics: Compact mobile hero + pairs, clean 4x2 grid on desktop */}
      <section aria-label="Ringkasan statistik">
        {/* Mobile layout (< lg) */}
        <div className="lg:hidden space-y-2.5">
          <div className="rounded-2xl border border-[#232E25] bg-[#111612] p-4 space-y-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs text-[#9AA89D]">Total Terkumpul</div>
                <div className="mt-1 font-mono tabular-nums text-2xl font-bold tracking-tight text-[#7CFC00] truncate">
                  {formatRupiah(summary.totalCollected)}
                </div>
                {summary.totalOverpayment > 0 ? (
                  <div className="mt-0.5 text-[11px] text-[#8C9B8F]">
                    Termasuk lebih bayar {formatRupiah(summary.totalOverpayment)}
                  </div>
                ) : null}
              </div>
              <div className="text-right shrink-0">
                <div className="text-[11px] text-[#8C9B8F]">Progres</div>
                <div className="mt-0.5 font-mono tabular-nums text-base font-semibold text-[#F4F7F4]">
                  {summary.progress}%
                </div>
              </div>
            </div>

            <ProgressBar
              progress={summary.progress}
              status={
                summary.totalCollected === 0
                  ? 'BELUM_BAYAR'
                  : summary.totalRemaining === 0 && summary.totalTarget > 0
                    ? 'LUNAS'
                    : 'BELUM_LUNAS'
              }
              showLabel={false}
              heightClass="h-2"
            />

            <div className="grid grid-cols-2 gap-3 border-t border-[#232E25] pt-3">
              <div className="min-w-0">
                <div className="text-[11px] text-[#8C9B8F]">Total Target</div>
                <div className="mt-0.5 font-mono tabular-nums text-sm font-semibold text-[#F4F7F4] truncate">
                  {formatRupiah(summary.totalTarget)}
                </div>
              </div>
              <div className="min-w-0 text-right">
                <div className="text-[11px] text-[#8C9B8F]">Kekurangan</div>
                <div className="mt-0.5 font-mono tabular-nums text-sm font-semibold text-amber-400 truncate">
                  {formatRupiah(summary.totalRemaining)}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl border border-[#232E25] bg-[#111612] p-3.5">
              <div className="text-[11px] text-[#9AA89D]">Kategori Aktif</div>
              <div className="mt-1 font-mono tabular-nums text-xl font-semibold text-[#F4F7F4]">
                {summary.activeCategoriesCount}
              </div>
              <div className="mt-0.5 text-[11px] text-[#8C9B8F]">
                Dari {categories.length} kategori
              </div>
            </div>
            <div className="rounded-2xl border border-[#232E25] bg-[#111612] p-3.5">
              <div className="text-[11px] text-[#9AA89D]">Total Peserta</div>
              <div className="mt-1 font-mono tabular-nums text-xl font-semibold text-[#F4F7F4]">
                {summary.totalPeople}
              </div>
              <div className="mt-0.5 text-[11px] text-[#8C9B8F]">
                {selectedCategoryId === 'all' ? 'Terdaftar' : 'Kategori ini'}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 rounded-2xl border border-[#232E25] bg-[#111612] py-3 px-2 text-center">
            <div>
              <div className="text-[11px] font-medium text-[#7CFC00]">Lunas</div>
              <div className="mt-0.5 font-mono tabular-nums text-lg font-semibold text-[#F4F7F4]">
                {summary.paidCount}
              </div>
            </div>
            <div className="border-x border-[#232E25]">
              <div className="text-[11px] font-medium text-amber-400">Belum Lunas</div>
              <div className="mt-0.5 font-mono tabular-nums text-lg font-semibold text-[#F4F7F4]">
                {summary.partialCount}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-[#9AA89D]">Belum Bayar</div>
              <div className="mt-0.5 font-mono tabular-nums text-lg font-semibold text-[#F4F7F4]">
                {summary.unpaidCount}
              </div>
            </div>
          </div>
        </div>

        {/* Desktop 4x2 grid (>= lg) */}
        <div className="hidden lg:grid lg:grid-cols-4 gap-3.5">
          <div className="rounded-xl border border-[#232E25] bg-[#111612] p-5">
            <div className="text-xs text-[#9AA89D]">Total Target Iuran</div>
            <div className="mt-2 font-mono tabular-nums text-xl font-semibold text-[#F4F7F4] truncate">
              {formatRupiah(summary.totalTarget)}
            </div>
            <div className="mt-1.5 text-[11px] text-[#8C9B8F]">
              Progres terkumpul {summary.progress}%
            </div>
          </div>

          <div className="rounded-xl border border-[#232E25] bg-[#111612] p-5">
            <div className="text-xs text-[#9AA89D]">Total Terkumpul</div>
            <div className="mt-2 font-mono tabular-nums text-xl font-semibold text-[#7CFC00] truncate">
              {formatRupiah(summary.totalCollected)}
            </div>
            <div className="mt-1.5 text-[11px] text-[#8C9B8F]">
              {summary.totalOverpayment > 0
                ? `Termasuk lebih bayar ${formatRupiah(summary.totalOverpayment)}`
                : 'Akumulasi seluruh pembayaran'}
            </div>
          </div>

          <div className="rounded-xl border border-[#232E25] bg-[#111612] p-5">
            <div className="text-xs text-[#9AA89D]">Total Kekurangan</div>
            <div className="mt-2 font-mono tabular-nums text-xl font-semibold text-amber-400 truncate">
              {formatRupiah(summary.totalRemaining)}
            </div>
            <div className="mt-1.5 text-[11px] text-[#8C9B8F]">
              Sisa tagihan belum lunas
            </div>
          </div>

          <div className="rounded-xl border border-[#232E25] bg-[#111612] p-5">
            <div className="text-xs text-[#9AA89D]">Kategori Iuran Aktif</div>
            <div className="mt-2 font-mono tabular-nums text-xl font-semibold text-[#F4F7F4]">
              {summary.activeCategoriesCount}
            </div>
            <div className="mt-1.5 text-[11px] text-[#8C9B8F]">
              Dari {categories.length} total kategori
            </div>
          </div>

          <div className="rounded-xl border border-[#232E25] bg-[#111612] p-5">
            <div className="text-xs text-[#9AA89D]">Total Peserta</div>
            <div className="mt-2 font-mono tabular-nums text-xl font-semibold text-[#F4F7F4]">
              {summary.totalPeople}
            </div>
            <div className="mt-1.5 text-[11px] text-[#8C9B8F]">
              {selectedCategoryId === 'all' ? 'Peserta terdaftar' : 'Peserta kategori ini'}
            </div>
          </div>

          <div className="rounded-xl border border-[#232E25] bg-[#111612] p-5">
            <div className="text-xs text-[#9AA89D]">Peserta Lunas</div>
            <div className="mt-2 font-mono tabular-nums text-xl font-semibold text-[#7CFC00]">
              {summary.paidCount}
            </div>
            <div className="mt-1.5 text-[11px] text-[#8C9B8F]">
              {totalChart > 0
                ? `${Math.round((summary.paidCount / totalChart) * 100)}% dari peserta`
                : '0% dari peserta'}
            </div>
          </div>

          <div className="rounded-xl border border-[#232E25] bg-[#111612] p-5">
            <div className="text-xs text-[#9AA89D]">Peserta Belum Lunas</div>
            <div className="mt-2 font-mono tabular-nums text-xl font-semibold text-amber-400">
              {summary.partialCount}
            </div>
            <div className="mt-1.5 text-[11px] text-[#8C9B8F]">
              {totalChart > 0
                ? `${Math.round((summary.partialCount / totalChart) * 100)}% sudah mencicil`
                : '0% sudah mencicil'}
            </div>
          </div>

          <div className="rounded-xl border border-[#232E25] bg-[#111612] p-5">
            <div className="text-xs text-[#9AA89D]">Peserta Belum Bayar</div>
            <div className="mt-2 font-mono tabular-nums text-xl font-semibold text-[#CBD4CD]">
              {summary.unpaidCount}
            </div>
            <div className="mt-1.5 text-[11px] text-[#8C9B8F]">
              {totalChart > 0
                ? `${Math.round((summary.unpaidCount / totalChart) * 100)}% belum ada setoran`
                : '0% belum ada setoran'}
            </div>
          </div>
        </div>
      </section>

      {/* Chart + Categories Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-3.5 sm:gap-4">
        <section className="lg:col-span-2 rounded-2xl sm:rounded-xl border border-[#232E25] bg-[#111612] p-4 sm:p-5 flex flex-col">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-semibold text-[#F4F7F4]">
                Persentase Pelunasan Peserta
              </h2>
              <p className="mt-0.5 text-xs text-[#8C9B8F]">
                Lunas, belum lunas, dan belum membayar
              </p>
            </div>
          </div>

          {totalChart === 0 ? (
            <div className="flex flex-1 min-h-[180px] sm:min-h-[220px] items-center justify-center text-xs text-[#8C9B8F]">
              Belum ada peserta untuk ditampilkan.
            </div>
          ) : (
            <div className="mt-2 sm:mt-3 flex flex-1 flex-col items-center justify-center">
              <div className="relative h-48 sm:h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={chartData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={80}
                      paddingAngle={chartData.length > 1 ? 3 : 0}
                      stroke="none"
                    >
                      {chartData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val: unknown, name: unknown) => {
                        const num = Number(val ?? 0);
                        const pct = totalChart > 0 ? Math.round((num / totalChart) * 100) : 0;
                        return [`${num} peserta (${pct}%)`, String(name ?? '')];
                      }}
                      contentStyle={{
                        backgroundColor: '#161D17',
                        borderColor: '#2F3E32',
                        borderRadius: '8px',
                        fontSize: '12px',
                        color: '#F4F7F4',
                      }}
                      itemStyle={{ color: '#F4F7F4' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-mono tabular-nums text-2xl font-bold text-[#F4F7F4]">
                    {totalChart > 0
                      ? `${Math.round((summary.paidCount / totalChart) * 100)}%`
                      : '0%'}
                  </span>
                  <span className="text-[11px] text-[#8C9B8F]">Lunas</span>
                </div>
              </div>

              <div className="mt-2 sm:mt-3 grid w-full grid-cols-3 gap-2 border-t border-[#232E25] pt-3 text-center">
                <div>
                  <div className="text-[11px] text-[#7CFC00] font-medium">Lunas</div>
                  <div className="mt-0.5 font-mono tabular-nums text-sm font-semibold text-[#F4F7F4]">
                    {summary.paidCount}
                  </div>
                </div>
                <div className="border-x border-[#232E25]">
                  <div className="text-[11px] text-amber-400 font-medium">Belum Lunas</div>
                  <div className="mt-0.5 font-mono tabular-nums text-sm font-semibold text-[#F4F7F4]">
                    {summary.partialCount}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#9AA89D] font-medium">Belum Bayar</div>
                  <div className="mt-0.5 font-mono tabular-nums text-sm font-semibold text-[#F4F7F4]">
                    {summary.unpaidCount}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        <section className="lg:col-span-3 rounded-2xl sm:rounded-xl border border-[#232E25] bg-[#111612] p-4 sm:p-5 flex flex-col">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="font-display text-sm font-semibold text-[#F4F7F4]">
                Progres per Kategori
              </h2>
              <p className="mt-0.5 text-xs text-[#8C9B8F]">
                Pilih kategori untuk mencatat pembayaran
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('categories')}
              className="inline-flex min-h-[40px] items-center gap-1 px-1 text-xs font-medium text-[#7CFC00] hover:underline whitespace-nowrap shrink-0"
            >
              <span>Kelola</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {categories.length === 0 ? (
            <div className="flex flex-1 min-h-[160px] sm:min-h-[200px] items-center justify-center text-xs text-[#8C9B8F]">
              Belum ada kategori iuran dibuat.
            </div>
          ) : (
            <div className="divide-y divide-[#232E25]">
              {categories.slice(0, 6).map((cat) => {
                const status =
                  cat.totalCollected === 0
                    ? 'BELUM_BAYAR'
                    : cat.totalRemaining === 0 && cat.totalTarget > 0
                      ? 'LUNAS'
                      : 'BELUM_LUNAS';
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => onOpenCategory(cat.id)}
                    className="group w-full py-3.5 text-left transition-colors active:bg-[#161D17] hover:bg-[#161D17] -mx-2 px-2 rounded-xl sm:rounded-lg"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 sm:gap-3">
                      <div className="min-w-0">
                        <span className="text-sm font-medium text-[#F4F7F4] group-hover:text-[#7CFC00] transition-colors block sm:inline truncate">
                          {cat.name}
                        </span>
                        <span className="sm:ml-2 text-[11px] text-[#8C9B8F]">
                          {cat.participantCount} peserta · {cat.status === 'active' ? 'Aktif' : 'Tidak Aktif'}
                        </span>
                      </div>
                      <span className="font-mono tabular-nums text-xs text-[#CBD4CD] shrink-0">
                        {formatRupiah(cat.totalCollected)} / {formatRupiah(cat.totalTarget)}
                      </span>
                    </div>
                    <div className="mt-2">
                      <ProgressBar progress={cat.progress} status={status} showLabel={false} />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Recent Payments */}
      <section className="rounded-2xl sm:rounded-xl border border-[#232E25] bg-[#111612] p-4 sm:p-5">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold text-[#F4F7F4]">
            Pembayaran Terbaru
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('transactions')}
            className="inline-flex min-h-[40px] items-center gap-1 px-1 text-xs font-medium text-[#7CFC00] hover:underline whitespace-nowrap shrink-0"
          >
            <span>Lihat Semua</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {recentPayments.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#8C9B8F]">
            Belum ada transaksi pembayaran tercatat.
          </p>
        ) : (
          <div className="divide-y divide-[#232E25]">
            {recentPayments.map((pay) => (
              <button
                key={pay.id}
                type="button"
                onClick={() => onOpenPerson(pay.personId)}
                className="flex w-full min-h-[58px] items-center justify-between gap-3 py-3 -mx-2 px-2 rounded-xl sm:rounded-lg text-left transition-colors active:bg-[#161D17] hover:bg-[#161D17]"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[#F4F7F4] truncate">
                    {pay.personName}
                  </div>
                  <div className="mt-0.5 text-xs text-[#8C9B8F] truncate">
                    {pay.categoryName} · {formatDateID(pay.paymentDate)} · {pay.paymentMethod}
                    {pay.isOverpayment ? ' · Lebih bayar' : ''}
                  </div>
                </div>
                <div className="font-mono tabular-nums text-sm font-semibold text-[#7CFC00] shrink-0">
                  +{formatRupiah(pay.amount)}
                </div>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
