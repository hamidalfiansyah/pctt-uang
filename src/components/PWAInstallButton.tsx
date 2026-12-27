import React, { useState } from 'react';
import { Download, Share, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Modal } from './ui/Modal';

interface PWAInstallSectionProps {
  variant?: 'card' | 'menu-item';
}

export function PWAInstallSection({ variant = 'card' }: PWAInstallSectionProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setGuideOpen(true);
  };

  return (
    <>
      {variant === 'card' ? (
        <section className="rounded-2xl sm:rounded-xl border border-[#E4E4E7] bg-white p-4 sm:p-5 md:p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F4F4F5] text-[#0A0A0B]">
              <Smartphone className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base font-semibold text-[#0A0A0B]">
                Pasang di Layar Utama
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#63636B]">
                {isInstallable
                  ? 'Pasang aplikasi ini ke HP atau komputer Anda agar bisa dibuka langsung dari layar utama seperti aplikasi biasa dan tetap nyaman digunakan.'
                  : 'Simpan pintasan aplikasi ke layar utama perangkat melalui Chrome atau Safari agar lebih cepat dibuka kapan saja.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleClick()}
            className="inline-flex w-full sm:w-auto min-h-[46px] sm:min-h-[42px] items-center justify-center gap-2 rounded-xl sm:rounded-lg bg-[#0A0A0B] px-5 text-sm font-semibold text-white transition-colors active:bg-[#27272A] hover:bg-[#27272A]"
          >
            <Download className="h-4 w-4" />
            <span>{isInstallable ? 'Install Aplikasi' : 'Cara Pasang Aplikasi'}</span>
          </button>
        </section>
      ) : (
        <button
          type="button"
          onClick={() => void handleClick()}
          className="flex w-full min-h-[52px] items-center gap-3.5 rounded-xl px-3.5 text-[15px] font-medium text-[#0A0A0B] transition-colors active:bg-[#EAEAEF] hover:bg-[#EAEAEF]"
        >
          <Download className="h-5 w-5 shrink-0" />
          <div className="min-w-0 text-left">
            <div className="leading-tight">
              {isInstallable ? 'Install Aplikasi' : 'Pasang di HP'}
            </div>
            <div className="text-[11px] font-normal text-[#63636B]">
              Buka cepat langsung dari layar utama
            </div>
          </div>
        </button>
      )}

      <Modal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        title="Cara Pasang Aplikasi"
        subtitle={
          isIOS
            ? 'Panduan untuk Safari di iPhone / iPad'
            : 'Panduan untuk Google Chrome / Edge'
        }
        maxWidthClass="max-w-sm"
        footer={
          <button
            type="button"
            onClick={() => setGuideOpen(false)}
            className="w-full min-h-[46px] rounded-xl bg-[#0A0A0B] px-4 text-sm font-semibold text-white active:bg-[#27272A] hover:bg-[#27272A]"
          >
            Mengerti
          </button>
        }
      >
        {isIOS ? (
          <ol className="space-y-3 text-sm leading-relaxed text-[#27272A]">
            <li className="flex items-start gap-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F4F4F5] font-mono text-xs font-semibold text-[#0A0A0B]">
                1
              </span>
              <span>
                Tekan ikon <strong>Bagikan</strong>{' '}
                <Share className="inline h-3.5 w-3.5 -mt-0.5 text-[#0A0A0B]" /> di bilah
                bawah Safari.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F4F4F5] font-mono text-xs font-semibold text-[#0A0A0B]">
                2
              </span>
              <span>
                Gulir ke bawah lalu pilih <strong>Tambahkan ke Layar Utama</strong>.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F4F4F5] font-mono text-xs font-semibold text-[#0A0A0B]">
                3
              </span>
              <span>
                Tekan <strong>Tambah</strong> di pojok kanan atas untuk menyimpan ikon
                aplikasi.
              </span>
            </li>
          </ol>
        ) : (
          <ol className="space-y-3 text-sm leading-relaxed text-[#27272A]">
            <li className="flex items-start gap-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F4F4F5] font-mono text-xs font-semibold text-[#0A0A0B]">
                1
              </span>
              <span>
                Buka aplikasi di browser <strong>Google Chrome</strong> atau{' '}
                <strong>Edge</strong> langsung (bukan di dalam pratinjau/iframe).
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F4F4F5] font-mono text-xs font-semibold text-[#0A0A0B]">
                2
              </span>
              <span>
                Tekan menu <strong>titik tiga (⋮)</strong> di pojok kanan atas browser.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F4F4F5] font-mono text-xs font-semibold text-[#0A0A0B]">
                3
              </span>
              <span>
                Pilih <strong>Instal aplikasi</strong> atau{' '}
                <strong>Tambahkan ke layar utama</strong>, lalu konfirmasi.
              </span>
            </li>
          </ol>
        )}
      </Modal>
    </>
  );
}
