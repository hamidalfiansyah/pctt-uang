import React, { useEffect, useRef, useState } from 'react';
import { Download, Trash2, Upload } from 'lucide-react';
import { ConfirmDialog } from './ui/ConfirmDialog';
import { formatDateTimeID, todayISO } from '../lib/format';
import {
  exportBackupJson,
  getLocalDataCounts,
  parseAndValidateBackupJson,
  resetAllLocalData,
  restoreBackupData,
  updateSettings,
  type BackupSummary,
} from '../lib/localStore';
import type { AppSettings } from '../types';

interface SettingsViewProps {
  refreshToken: number;
  settings: AppSettings;
  onSettingsUpdated: (settings: AppSettings) => void;
  onDataReplaced: (settings: AppSettings, message: string) => void;
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
}

export function SettingsView({
  refreshToken,
  settings,
  onSettingsUpdated,
  onDataReplaced,
  onSuccess,
  onError,
}: SettingsViewProps) {
  const [organizationName, setOrganizationName] = useState(settings.organizationName);
  const [saving, setSaving] = useState(false);

  const [counts, setCounts] = useState(() => getLocalDataCounts());
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingRestore, setPendingRestore] = useState<BackupSummary | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    setOrganizationName(settings.organizationName);
  }, [settings.organizationName]);

  useEffect(() => {
    setCounts(getLocalDataCounts());
  }, [refreshToken]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = organizationName.trim();
    if (!clean) {
      onError('Nama grup atau organisasi wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      const updated = updateSettings(clean);
      onSettingsUpdated(updated);
      onSuccess('Pengaturan organisasi berhasil disimpan.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadBackup = () => {
    try {
      const content = exportBackupJson();
      const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `iuran-cadangan-${todayISO()}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      onSuccess('File cadangan data berhasil diunduh.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal mengunduh cadangan data.');
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const summary = parseAndValidateBackupJson(text);
      setPendingRestore(summary);
    } catch (err) {
      onError(
        err instanceof Error
          ? err.message
          : 'Gagal membaca file cadangan. Pastikan file valid.',
      );
    }
  };

  const handleConfirmRestore = () => {
    if (!pendingRestore) return;
    setRestoring(true);
    try {
      const nextSettings = restoreBackupData(pendingRestore);
      setPendingRestore(null);
      setCounts(getLocalDataCounts());
      onDataReplaced(
        nextSettings,
        'Data dari file cadangan berhasil dipulihkan ke perangkat ini.',
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal memulihkan data.');
    } finally {
      setRestoring(false);
    }
  };

  const handleConfirmReset = () => {
    setResetting(true);
    try {
      const nextSettings = resetAllLocalData();
      setResetConfirmOpen(false);
      setCounts(getLocalDataCounts());
      onDataReplaced(
        nextSettings,
        'Seluruh data lokal berhasil dihapus. Aplikasi siap dimulai dari awal.',
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal mereset data lokal.');
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-4 sm:space-y-5 animate-fade-up">
      <section className="rounded-2xl sm:rounded-xl border border-[#232E25] bg-[#111612] p-4 sm:p-5 md:p-6">
        <h2 className="font-display text-base font-semibold text-[#F4F7F4]">
          Identitas Grup / Organisasi
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-[#8C9B8F]">
          Nama ini ditampilkan pada navigasi sidebar serta judul file laporan Excel dan PDF.
        </p>

        <form onSubmit={handleSave} className="mt-4 space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#CBD4CD]">
              Nama Grup / Organisasi
            </label>
            <input
              type="text"
              required
              maxLength={80}
              value={organizationName}
              onChange={(e) => setOrganizationName(e.target.value)}
              placeholder="Contoh: Kas RT 05 / Komunitas Alumni"
              className="w-full min-h-[46px] rounded-xl border border-[#232E25] bg-[#0D110E] px-3 text-base sm:text-sm text-[#F4F7F4] placeholder-[#5B685E] outline-none focus:border-[#7CFC00]"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full sm:w-auto min-h-[46px] sm:min-h-[42px] rounded-xl sm:rounded-lg bg-[#7CFC00] px-5 text-sm font-semibold text-[#090C0A] active:bg-[#6EE000] hover:bg-[#6EE000] disabled:opacity-50"
          >
            {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
          </button>
        </form>
      </section>

      <section className="rounded-2xl sm:rounded-xl border border-[#232E25] bg-[#111612] p-4 sm:p-5 md:p-6 space-y-4">
        <div>
          <h2 className="font-display text-base font-semibold text-[#F4F7F4]">
            Cadangan & Pulihkan Data
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#8C9B8F]">
            Seluruh data disimpan otomatis di perangkat ini tanpa perlu login. Unduh file cadangan secara berkala agar aman saat pindah HP atau membersihkan browser.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 rounded-xl border border-[#232E25] bg-[#0D110E] p-3.5 text-center">
          <div>
            <div className="text-[11px] text-[#8C9B8F]">Kategori</div>
            <div className="mt-0.5 font-mono tabular-nums text-base font-semibold text-[#F4F7F4]">
              {counts.categoriesCount}
            </div>
          </div>
          <div className="border-x border-[#232E25]">
            <div className="text-[11px] text-[#8C9B8F]">Peserta</div>
            <div className="mt-0.5 font-mono tabular-nums text-base font-semibold text-[#F4F7F4]">
              {counts.peopleCount}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#8C9B8F]">Transaksi</div>
            <div className="mt-0.5 font-mono tabular-nums text-base font-semibold text-[#7CFC00]">
              {counts.paymentsCount}
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="inline-flex flex-1 min-h-[46px] sm:min-h-[44px] items-center justify-center gap-2 rounded-xl sm:rounded-lg bg-[#7CFC00] px-4 text-sm font-semibold text-[#090C0A] transition-colors active:bg-[#6EE000] hover:bg-[#6EE000] whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            <span>Unduh Cadangan</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex flex-1 min-h-[46px] sm:min-h-[44px] items-center justify-center gap-2 rounded-xl sm:rounded-lg border border-[#232E25] bg-[#161D17] px-4 text-sm font-medium text-[#F4F7F4] transition-colors active:bg-[#1B241D] hover:border-[#7CFC00]/50 hover:text-[#7CFC00] whitespace-nowrap"
          >
            <Upload className="h-4 w-4" />
            <span>Pulihkan dari File</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={(e) => void handleFileSelected(e)}
            className="hidden"
          />
        </div>
      </section>

      <section className="rounded-2xl sm:rounded-xl border border-red-500/25 bg-[#111612] p-4 sm:p-5 md:p-6 space-y-4">
        <div>
          <h2 className="font-display text-base font-semibold text-[#F4F7F4]">
            Reset Data Perangkat
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#8C9B8F]">
            Hapus permanen seluruh kategori, peserta, target, dan riwayat pembayaran yang tersimpan di perangkat ini untuk mulai dari nol.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setResetConfirmOpen(true)}
          className="inline-flex w-full sm:w-auto min-h-[46px] sm:min-h-[42px] items-center justify-center gap-2 rounded-xl sm:rounded-lg border border-red-500/35 px-4 text-sm font-medium text-red-400 transition-colors active:bg-red-500/15 hover:bg-red-500/10"
        >
          <Trash2 className="h-4 w-4" />
          <span>Reset Semua Data</span>
        </button>
      </section>

      <ConfirmDialog
        open={Boolean(pendingRestore)}
        onClose={() => setPendingRestore(null)}
        onConfirm={handleConfirmRestore}
        title="Pulihkan Data dari Cadangan?"
        variant="accent"
        loading={restoring}
        confirmLabel="Ya, Pulihkan Data"
        description="Data yang saat ini tersimpan di perangkat akan diganti dengan isi file cadangan berikut. Pastikan Anda sudah mengunduh cadangan data terbaru jika diperlukan."
        details={
          pendingRestore
            ? [
                {
                  label: 'Organisasi / Grup',
                  value: pendingRestore.organizationName,
                },
                {
                  label: 'Tanggal Cadangan',
                  value: formatDateTimeID(pendingRestore.exportedAt),
                },
                {
                  label: 'Kategori Iuran',
                  value: String(pendingRestore.categoriesCount),
                },
                {
                  label: 'Peserta',
                  value: String(pendingRestore.peopleCount),
                },
                {
                  label: 'Transaksi Pembayaran',
                  value: String(pendingRestore.paymentsCount),
                },
              ]
            : undefined
        }
      />

      <ConfirmDialog
        open={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        onConfirm={handleConfirmReset}
        title="Hapus Seluruh Data Lokal?"
        loading={resetting}
        confirmLabel="Ya, Hapus Semua"
        description="Semua kategori, peserta, target, riwayat perubahan target, dan transaksi pembayaran di perangkat ini akan dihapus permanen. Tindakan ini tidak dapat dibatalkan kecuali Anda memiliki file cadangan."
        details={[
          { label: 'Kategori saat ini', value: String(counts.categoriesCount) },
          { label: 'Peserta saat ini', value: String(counts.peopleCount) },
          { label: 'Transaksi saat ini', value: String(counts.paymentsCount) },
        ]}
      />
    </div>
  );
}
