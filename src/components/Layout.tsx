import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Award,
  BookOpen,
  CalendarDays,
  CalendarRange,
  ClipboardCheck,
  DatabaseBackup,
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  RefreshCw,
  Settings,
  ShieldAlert,
  Sun,
  Users,
  X,
} from 'lucide-react';
import type { NavSection, SchoolSettings } from '../types/index.ts';
import { SchoolLogo } from './ui/Common.tsx';

interface NavGroup {
  label: string;
  items: Array<{ id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }>;
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Ringkasan',
    items: [{ id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    label: 'Kesiswaan',
    items: [
      { id: 'students', label: 'Data Siswa', icon: Users },
      { id: 'attendance', label: 'Absensi Harian', icon: ClipboardCheck },
      { id: 'attendance-recap', label: 'Rekap Absensi', icon: CalendarRange },
      { id: 'notes', label: 'Catatan Perkembangan', icon: FileText },
      { id: 'violations', label: 'Pelanggaran & Pembinaan', icon: ShieldAlert },
      { id: 'achievements', label: 'Data Prestasi', icon: Award },
    ],
  },
  {
    label: 'Akademik',
    items: [
      { id: 'grades', label: 'Rekap Nilai', icon: BookOpen },
      { id: 'schedule', label: 'Jadwal Pelajaran', icon: CalendarDays },
    ],
  },
  {
    label: 'Laporan & Sistem',
    items: [
      { id: 'reports', label: 'Laporan Siswa', icon: FileSpreadsheet },
      { id: 'backup', label: 'Backup & Pemulihan', icon: DatabaseBackup },
      { id: 'settings', label: 'Pengaturan', icon: Settings },
    ],
  },
];

export function getNavLabel(section: NavSection): string {
  for (const g of NAV_GROUPS) {
    const found = g.items.find((i) => i.id === section);
    if (found) return found.label;
  }
  return 'Dashboard';
}

export function Layout({
  user,
  settings,
  activeSection,
  onSelectSection,
  onToggleColorMode,
  onRefresh,
  refreshing,
  onSignOut,
  children,
}: {
  user: User;
  settings: SchoolSettings;
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  onToggleColorMode: () => void;
  onRefresh: () => void;
  refreshing: boolean;
  onSignOut: () => void;
  children: React.ReactNode;
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const handleNav = (id: NavSection) => {
    onSelectSection(id);
    setDrawerOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
      {/* Brand / School Header */}
      <div className="px-4 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3 shrink-0">
        <SchoolLogo src={settings.logoUrl} schoolName={settings.schoolName} size="md" />
        <div className="min-w-0 flex-1">
          <p className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
            {settings.schoolName}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
            {settings.level} · Kelas {settings.className}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          aria-label="Tutup menu"
          className="lg:hidden w-8 h-8 flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav aria-label="Menu utama" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="px-2.5 mb-1.5 text-[11px] font-medium text-slate-400 dark:text-slate-500">
              {group.label}
            </p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleNav(item.id)}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-[13.5px] rounded-lg transition-colors cursor-pointer text-left ${
                        active
                          ? 'bg-accent-soft text-accent font-semibold'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100 font-medium'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Account Footer */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800 shrink-0">
        <div className="flex items-center gap-2.5 px-2 py-1.5">
          <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0 overflow-hidden">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'Akun'}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              (user.displayName || user.email || 'W').slice(0, 1).toUpperCase()
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
              {settings.teacherName || user.displayName || 'Wali Kelas'}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {user.email}
            </p>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            title="Keluar akun"
            aria-label="Keluar akun"
            className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="no-print hidden lg:block w-[256px] shrink-0 fixed inset-y-0 left-0 z-30">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div
          className="no-print fixed inset-0 z-50 lg:hidden flex bg-slate-950/50 backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setDrawerOpen(false);
          }}
        >
          <aside className="w-[272px] max-w-[85vw] h-full">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 lg:pl-[256px] flex flex-col min-h-screen print-reset">
        {/* Top Bar (h-14 keeps mobile sticky <= 8% of viewport height) */}
        <header className="no-print sticky top-0 z-20 h-14 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden w-9 h-9 flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400 dark:text-slate-500 whitespace-nowrap shrink-0">
                Kelas {settings.className}
              </span>
              <span className="hidden sm:inline text-slate-300 dark:text-slate-700">/</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                {getNavLabel(activeSection)}
              </span>
              <span className="hidden md:inline text-slate-300 dark:text-slate-700 mx-1">·</span>
              <span className="hidden md:inline text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0 tabular-nums">
                Semester {settings.semester} · {settings.academicYear}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing}
              title="Sinkronkan data"
              aria-label="Sinkronkan data"
              className="w-9 h-9 flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onToggleColorMode}
              title={settings.colorMode === 'dark' ? 'Beralih ke mode terang' : 'Beralih ke mode gelap'}
              aria-label={settings.colorMode === 'dark' ? 'Beralih ke mode terang' : 'Beralih ke mode gelap'}
              className="w-9 h-9 flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {settings.colorMode === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
          </div>
        </header>

        {/* Viewport Content */}
        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 print-reset">
          {children}
        </main>
      </div>
    </div>
  );
}
