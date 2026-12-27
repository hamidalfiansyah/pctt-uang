import React, { useCallback, useRef, useState } from 'react';
import { AppShell, type NavSection } from './components/AppShell';
import { DashboardView } from './components/DashboardView';
import { PeopleView } from './components/PeopleView';
import { CategoriesView } from './components/CategoriesView';
import { TransactionsView } from './components/TransactionsView';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import { PaymentModal, type PaymentModalContext } from './components/PaymentModal';
import { TargetModal, type TargetModalContext } from './components/TargetModal';
import { ToastContainer, type ToastItem } from './components/ui/Toast';
import { getSettings } from './lib/localStore';
import type { AppSettings } from './types';

const PAGE_TITLES: Record<NavSection, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Dashboard',
    subtitle: 'Ringkasan target, dana terkumpul, dan status pelunasan',
  },
  people: {
    title: 'Data Peserta',
    subtitle: 'Kelola identitas peserta lintas berbagai kategori iuran',
  },
  categories: {
    title: 'Kategori Iuran',
    subtitle: 'Atur kategori terpisah dan klik nama peserta untuk mencatat pembayaran',
  },
  transactions: {
    title: 'Riwayat Transaksi',
    subtitle: 'Cari, filter, ubah, atau batalkan seluruh catatan pembayaran',
  },
  reports: {
    title: 'Laporan & Ekspor',
    subtitle: 'Laporan keuangan per kategori atau peserta dengan ekspor Excel dan PDF',
  },
  settings: {
    title: 'Pengaturan',
    subtitle: 'Identitas grup/organisasi, cadangan file, dan reset data lokal',
  },
};

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => getSettings());
  const [section, setSection] = useState<NavSection>('dashboard');
  const [selectedPersonId, setSelectedPersonId] = useState<number | null>(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
  const [refreshToken, setRefreshToken] = useState(0);

  const [paymentModalCtx, setPaymentModalCtx] = useState<PaymentModalContext | null>(null);
  const [targetModalCtx, setTargetModalCtx] = useState<TargetModalContext | null>(null);

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastIdRef = useRef(1);

  const pushToast = useCallback((type: 'success' | 'error', message: string) => {
    const id = toastIdRef.current++;
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const handleSuccess = useCallback(
    (msg: string) => pushToast('success', msg),
    [pushToast],
  );
  const handleError = useCallback(
    (msg: string) => pushToast('error', msg),
    [pushToast],
  );

  const handleDataChanged = useCallback(
    (message: string) => {
      setRefreshToken((n) => n + 1);
      pushToast('success', message);
    },
    [pushToast],
  );

  const handleBulkDataReplaced = useCallback(
    (nextSettings: AppSettings, message: string) => {
      setSettings(nextSettings);
      setSelectedPersonId(null);
      setSelectedCategoryId(null);
      setPaymentModalCtx(null);
      setTargetModalCtx(null);
      setRefreshToken((n) => n + 1);
      pushToast('success', message);
    },
    [pushToast],
  );

  const handleNavigate = (next: NavSection) => {
    setSection(next);
    if (next !== 'people') setSelectedPersonId(null);
    if (next !== 'categories') setSelectedCategoryId(null);
  };

  const handleOpenCategory = (categoryId: number) => {
    setSelectedPersonId(null);
    setSelectedCategoryId(categoryId);
    setSection('categories');
  };

  const handleOpenPerson = (personId: number) => {
    setSelectedCategoryId(null);
    setSelectedPersonId(personId);
    setSection('people');
  };

  const meta = PAGE_TITLES[section];

  return (
    <>
      <ToastContainer
        items={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />

      <AppShell
        active={section}
        onNavigate={handleNavigate}
        organizationName={settings.organizationName}
        pageTitle={meta.title}
        pageSubtitle={meta.subtitle}
      >
        {section === 'dashboard' ? (
          <DashboardView
            refreshToken={refreshToken}
            onNavigate={handleNavigate}
            onOpenCategory={handleOpenCategory}
            onOpenPerson={handleOpenPerson}
            onError={handleError}
          />
        ) : null}

        {section === 'people' ? (
          <PeopleView
            refreshToken={refreshToken}
            selectedPersonId={selectedPersonId}
            onSelectPerson={setSelectedPersonId}
            onOpenPaymentModal={(ctx) => setPaymentModalCtx(ctx)}
            onOpenTargetModal={(ctx) => setTargetModalCtx(ctx)}
            onDataChanged={handleDataChanged}
            onError={handleError}
          />
        ) : null}

        {section === 'categories' ? (
          <CategoriesView
            refreshToken={refreshToken}
            selectedCategoryId={selectedCategoryId}
            onSelectCategory={setSelectedCategoryId}
            onOpenPerson={handleOpenPerson}
            onOpenPaymentModal={(ctx) => setPaymentModalCtx(ctx)}
            onOpenTargetModal={(ctx) => setTargetModalCtx(ctx)}
            onDataChanged={handleDataChanged}
            onError={handleError}
          />
        ) : null}

        {section === 'transactions' ? (
          <TransactionsView
            refreshToken={refreshToken}
            onOpenPaymentModal={(ctx) => setPaymentModalCtx(ctx)}
            onOpenPerson={handleOpenPerson}
            onOpenCategory={handleOpenCategory}
            onDataChanged={handleDataChanged}
            onError={handleError}
          />
        ) : null}

        {section === 'reports' ? (
          <ReportsView
            refreshToken={refreshToken}
            onSuccess={handleSuccess}
            onError={handleError}
          />
        ) : null}

        {section === 'settings' ? (
          <SettingsView
            refreshToken={refreshToken}
            settings={settings}
            onSettingsUpdated={setSettings}
            onDataReplaced={handleBulkDataReplaced}
            onSuccess={handleSuccess}
            onError={handleError}
          />
        ) : null}
      </AppShell>

      <PaymentModal
        open={Boolean(paymentModalCtx)}
        context={paymentModalCtx}
        onClose={() => setPaymentModalCtx(null)}
        onSaved={handleDataChanged}
        onError={handleError}
      />

      <TargetModal
        open={Boolean(targetModalCtx)}
        context={targetModalCtx}
        onClose={() => setTargetModalCtx(null)}
        onSaved={handleDataChanged}
        onError={handleError}
      />
    </>
  );
}
