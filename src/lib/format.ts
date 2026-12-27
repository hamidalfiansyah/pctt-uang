import type { PaymentStatus } from '../types';

const rupiahFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
});

export function formatRupiah(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return rupiahFormatter.format(Math.round(safe));
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('id-ID').format(Math.round(value || 0));
}

export function formatDigitsInput(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  return new Intl.NumberFormat('id-ID').format(Number(digits));
}

export function parseDigitsInput(formatted: string): number {
  const digits = formatted.replace(/\D/g, '');
  return digits ? Number(digits) : 0;
}

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDateID(isoDate: string | null | undefined): string {
  if (!isoDate) return '-';
  const parts = isoDate.slice(0, 10).split('-');
  if (parts.length !== 3) return isoDate;
  const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatDateTimeID(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function getStatusLabel(status: PaymentStatus): string {
  switch (status) {
    case 'LUNAS':
      return 'Lunas';
    case 'BELUM_LUNAS':
      return 'Belum Lunas';
    case 'BELUM_BAYAR':
    default:
      return 'Belum Bayar';
  }
}

export function getStatusTextClass(status: PaymentStatus): string {
  switch (status) {
    case 'LUNAS':
      return 'text-emerald-700';
    case 'BELUM_LUNAS':
      return 'text-amber-700';
    case 'BELUM_BAYAR':
    default:
      return 'text-[#52525B]';
  }
}

export function getStatusBarClass(status: PaymentStatus): string {
  switch (status) {
    case 'LUNAS':
      return 'bg-emerald-600';
    case 'BELUM_LUNAS':
      return 'bg-amber-500';
    case 'BELUM_BAYAR':
    default:
      return 'bg-[#D4D4D8]';
  }
}

export function sanitizeFileName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60) || 'laporan';
}
