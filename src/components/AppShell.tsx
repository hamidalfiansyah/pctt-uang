import React, { useState } from 'react';
import {
  LayoutDashboard,
  Users,
  FolderKanban,
  ReceiptText,
  FileSpreadsheet,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  MoreHorizontal,
} from 'lucide-react';
import { PWAInstallSection } from './PWAInstallButton';

export type NavSection =
  | 'dashboard'
  | 'people'
  | 'categories'
  | 'transactions'
  | 'reports'
  | 'settings';

interface AppShellProps {
  active: NavSection;
  onNavigate: (section: NavSection) => void;
  organizationName: string;
  pageTitle: string;
  pageSubtitle?: string;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}

const NAV_ITEMS: {
  id: NavSection;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Dashboard', icon: LayoutDashboard },
  { id: 'people', label: 'Data Peserta', shortLabel: 'Peserta', icon: Users },
  { id: 'categories', label: 'Kategori', shortLabel: 'Kategori', icon: FolderKanban },
  { id: 'transactions', label: 'Riwayat Transaksi', shortLabel: 'Riwayat', icon: ReceiptText },
  { id: 'reports', label: 'Laporan', shortLabel: 'Laporan', icon: FileSpreadsheet },
  { id: 'settings', label: 'Pengaturan', shortLabel: 'Pengaturan', icon: Settings },
];

const MOBILE_PRIMARY_IDS: NavSection[] = [
  'dashboard',
  'people',
  'categories',
  'transactions',
];

export function AppShell({
  active,
  onNavigate,
  organizationName,
  pageTitle,
  pageSubtitle,
  headerAction,
  children,
}: AppShellProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);

  const handleSelect = (section: NavSection) => {
    onNavigate(section);
    setMobileDrawerOpen(false);
    setMoreSheetOpen(false);
  };

  const isMoreActive = active === 'reports' || active === 'settings';

  return (
    <div className="flex min-h-dvh bg-white text-[#0A0A0B]">
      {/* Desktop collapsible sidebar */}
      <aside
        className={`hidden md:flex shrink-0 flex-col border-r border-[#E4E4E7] bg-[#F7F7F8] transition-[width] duration-200 ease-out sticky top-0 h-screen ${
          collapsed ? 'w-[72px]' : 'w-[248px]'
        }`}
      >
        <div
          className={`flex h-16 items-center border-b border-[#E4E4E7] ${
            collapsed ? 'justify-center px-2' : 'justify-between px-5'
          }`}
        >
          <button
            type="button"
            onClick={() => handleSelect('dashboard')}
            className="flex items-center gap-2.5 overflow-hidden text-left"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0A0A0B] text-white">
              <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 19h16" />
                <path d="M7 15v-4" />
                <path d="M12 15V7" />
                <path d="M17 15v-6" />
              </svg>
            </div>
            {!collapsed ? (
              <div className="min-w-0">
                <div className="font-display text-sm font-bold tracking-tight text-[#0A0A0B] truncate">
                  {organizationName}
                </div>
              </div>
            ) : null}
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Navigasi utama">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = active === item.id;
            return (
              <button
                key={item.id}
                type="button"
                title={collapsed ? item.label : undefined}
                onClick={() => handleSelect(item.id)}
                className={`flex w-full min-h-[42px] items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                  collapsed ? 'justify-center px-0' : ''
                } ${
                  isActive
                    ? 'bg-[#0A0A0B]/[0.07] text-[#0A0A0B]'
                    : 'text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#0A0A0B]'
                }`}
              >
                <Icon className="h-4.5 w-4.5 shrink-0" />
                {!collapsed ? <span className="truncate">{item.label}</span> : null}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-[#E4E4E7] p-3">
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className={`flex w-full min-h-[38px] items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium text-[#63636B] transition-colors hover:bg-[#F4F4F5] hover:text-[#0A0A0B] ${
              collapsed ? 'justify-center px-0' : ''
            }`}
            aria-label={collapsed ? 'Perluas sidebar' : 'Lipat sidebar'}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4 shrink-0" />
            ) : (
              <>
                <PanelLeftClose className="h-4 w-4 shrink-0" />
                <span className="whitespace-nowrap">Lipat Menu</span>
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Mobile full slide-out drawer */}
      {mobileDrawerOpen ? (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-xs"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <aside className="relative z-10 flex w-[280px] max-w-[82vw] flex-col border-r border-[#E4E4E7] bg-[#F7F7F8] pt-safe pb-safe">
            <div className="flex h-13 items-center justify-between border-b border-[#E4E4E7] px-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#0A0A0B] text-white">
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 19h16" />
                    <path d="M7 15v-4" />
                    <path d="M12 15V7" />
                    <path d="M17 15v-6" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <div className="font-display text-sm font-bold text-[#0A0A0B] truncate">
                    {organizationName}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Tutup menu"
                className="flex h-11 w-11 -mr-1.5 items-center justify-center rounded-lg text-[#52525B] active:bg-[#F4F4F5] hover:bg-[#F4F4F5] hover:text-[#0A0A0B]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="flex-1 space-y-1 overflow-y-auto overscroll-contain p-3" aria-label="Menu seluler">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = active === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => handleSelect(item.id)}
                    className={`flex w-full min-h-[48px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-[15px] font-medium transition-colors ${
                      isActive
                        ? 'bg-[#0A0A0B]/[0.07] text-[#0A0A0B]'
                        : 'text-[#27272A] active:bg-[#F4F4F5] hover:bg-[#F4F4F5]'
                    }`}
                  >
                    <Icon className="h-5 w-5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="border-t border-[#E4E4E7] px-4 py-3 text-xs text-[#63636B]">
              Data tersimpan di perangkat ini
            </div>
          </aside>
        </div>
      ) : null}

      {/* Mobile "Lainnya" bottom sheet for Laporan & Pengaturan */}
      {moreSheetOpen ? (
        <div className="fixed inset-0 z-50 md:hidden flex items-end">
          <div
            className="absolute inset-0 bg-black/35 backdrop-blur-xs"
            onClick={() => setMoreSheetOpen(false)}
          />
          <div className="relative z-10 w-full rounded-t-3xl border-t border-[#E4E4E7] bg-white px-4 pt-2.5 pb-5 animate-sheet-up pb-safe">
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#D4D4D8]" />
            <div className="mb-2 px-2 text-xs font-medium text-[#63636B]">
              Menu Lainnya
            </div>
            <div className="space-y-1.5">
              <button
                type="button"
                aria-current={active === 'reports' ? 'page' : undefined}
                onClick={() => handleSelect('reports')}
                className={`flex w-full min-h-[52px] items-center gap-3.5 rounded-xl px-3.5 text-[15px] font-medium transition-colors ${
                  active === 'reports'
                    ? 'bg-[#0A0A0B]/[0.07] text-[#0A0A0B]'
                    : 'text-[#0A0A0B] active:bg-[#EAEAEF] hover:bg-[#EAEAEF]'
                }`}
              >
                <FileSpreadsheet className="h-5 w-5 shrink-0" />
                <div className="min-w-0 text-left">
                  <div className="leading-tight">Laporan & Ekspor</div>
                  <div className="text-[11px] font-normal text-[#63636B]">
                    Unduh ringkasan Excel dan PDF
                  </div>
                </div>
              </button>
              <button
                type="button"
                aria-current={active === 'settings' ? 'page' : undefined}
                onClick={() => handleSelect('settings')}
                className={`flex w-full min-h-[52px] items-center gap-3.5 rounded-xl px-3.5 text-[15px] font-medium transition-colors ${
                  active === 'settings'
                    ? 'bg-[#0A0A0B]/[0.07] text-[#0A0A0B]'
                    : 'text-[#0A0A0B] active:bg-[#EAEAEF] hover:bg-[#EAEAEF]'
                }`}
              >
                <Settings className="h-5 w-5 shrink-0" />
                <div className="min-w-0 text-left">
                  <div className="leading-tight">Pengaturan</div>
                  <div className="text-[11px] font-normal text-[#63636B]">
                    Nama grup, cadangan file, dan reset data
                  </div>
                </div>
              </button>
              <PWAInstallSection variant="menu-item" />
            </div>
            <div className="mt-3 border-t border-[#E4E4E7] pt-3 px-2 text-center text-[11px] text-[#63636B]">
              {organizationName} · Data tersimpan di perangkat ini
            </div>
          </div>
        </div>
      ) : null}

      {/* Main viewport */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Compact sticky top header bar (mobile h-12 to keep sticky chrome <= 15%) */}
        <header className="sticky top-0 z-30 pt-safe border-b border-[#E4E4E7] bg-white/92 backdrop-blur-md">
          <div className="flex h-12 md:h-16 items-center justify-between gap-3 px-3 md:px-8">
            <div className="flex min-w-0 items-center gap-2 md:gap-3">
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                aria-label="Buka menu navigasi"
                className="flex md:hidden h-11 w-11 -ml-1.5 shrink-0 items-center justify-center rounded-lg text-[#27272A] active:bg-[#F4F4F5] hover:bg-[#F4F4F5] hover:text-[#0A0A0B]"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <h1 className="font-display text-[15px] md:text-lg font-semibold tracking-tight text-[#0A0A0B] truncate leading-tight">
                  {pageTitle}
                </h1>
                {pageSubtitle ? (
                  <p className="hidden sm:block text-xs text-[#63636B] truncate">
                    {pageSubtitle}
                  </p>
                ) : null}
              </div>
            </div>

            {headerAction ? (
              <div className="flex shrink-0 items-center gap-2">{headerAction}</div>
            ) : null}
          </div>
        </header>

        {/* Main content */}
        <main className="flex-1 w-full max-w-[1360px] mx-auto px-3.5 sm:px-4 md:px-8 py-4 md:py-7 pb-[calc(5.25rem+env(safe-area-inset-bottom,0px))] md:pb-10">
          {children}
        </main>
      </div>

      {/* Fixed mobile bottom navigation bar (56px height + safe-area) */}
      <nav
        aria-label="Navigasi bawah seluler"
        className="fixed bottom-0 left-0 right-0 z-40 md:hidden border-t border-[#E4E4E7] bg-white/95 backdrop-blur-md pb-safe"
      >
        <div className="grid grid-cols-5 h-[56px] items-stretch">
          {MOBILE_PRIMARY_IDS.map((id) => {
            const item = NAV_ITEMS.find((n) => n.id === id)!;
            const Icon = item.icon;
            const isActive = active === id;
            return (
              <button
                key={id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => handleSelect(id)}
                className={`relative flex flex-col items-center justify-center gap-1 min-h-[44px] transition-colors active:bg-[#F4F4F5] ${
                  isActive ? 'text-[#0A0A0B]' : 'text-[#63636B]'
                }`}
              >
                {isActive ? (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 left-1/2 -translate-x-1/2 h-[2px] w-7 rounded-b-full bg-[#0A0A0B]"
                  />
                ) : null}
                <Icon className="h-[19px] w-[19px] shrink-0" />
                <span className="text-[10px] font-medium leading-none tracking-tight whitespace-nowrap">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreSheetOpen(true)}
            className={`relative flex flex-col items-center justify-center gap-1 min-h-[44px] transition-colors active:bg-[#F4F4F5] ${
              isMoreActive ? 'text-[#0A0A0B]' : 'text-[#63636B]'
            }`}
          >
            {isMoreActive ? (
              <span
                aria-hidden="true"
                className="absolute top-0 left-1/2 -translate-x-1/2 h-[2px] w-7 rounded-b-full bg-[#0A0A0B]"
              />
            ) : null}
            <MoreHorizontal className="h-[19px] w-[19px] shrink-0" />
            <span className="text-[10px] font-medium leading-none tracking-tight whitespace-nowrap">
              Lainnya
            </span>
          </button>
        </div>
      </nav>
    </div>
  );
}
