import { useEffect, useState, type ReactNode } from 'react';
import {
  BookOpen,
  Building2,
  ClipboardList,
  FolderUp,
  History,
  Home,
  LogOut,
  Menu,
  User,
  Users,
  X,
  Clock,
  AlertTriangle,
} from 'lucide-react';
import { getCurrentWibClock } from '../../lib/timezone';
import type { GlobalRole, Profile } from '../../types/database';
import { BrandLogo } from '../ui/BrandLogo';

export type NavSection =
  | 'beranda'
  | 'mata_kuliah'
  | 'daftar_tugas'
  | 'pengumpulan_tugas'
  | 'riwayat_pengumpulan'
  | 'kelola_tugas'
  | 'pengumpulan_mahasiswa'
  | 'manajemen_pengguna'
  | 'manajemen_institusi'
  | 'profil';

interface NavItem {
  id: NavSection;
  label: string;
  icon: typeof Home;
}

const MENU_BY_ROLE: Record<GlobalRole, NavItem[]> = {
  mahasiswa: [
    { id: 'beranda', label: 'Beranda', icon: Home },
    { id: 'mata_kuliah', label: 'Mata Kuliah', icon: BookOpen },
    { id: 'daftar_tugas', label: 'Daftar Tugas', icon: ClipboardList },
    { id: 'pengumpulan_tugas', label: 'Pengumpulan Tugas', icon: FolderUp },
    { id: 'riwayat_pengumpulan', label: 'Riwayat Pengumpulan', icon: History },
    { id: 'profil', label: 'Profil Saya', icon: User },
  ],
  dosen: [
    { id: 'beranda', label: 'Beranda', icon: Home },
    { id: 'mata_kuliah', label: 'Mata Kuliah', icon: BookOpen },
    { id: 'kelola_tugas', label: 'Kelola Tugas', icon: ClipboardList },
    { id: 'pengumpulan_mahasiswa', label: 'Pengumpulan Mahasiswa', icon: FolderUp },
    { id: 'profil', label: 'Profil Saya', icon: User },
  ],
  admin: [
    { id: 'beranda', label: 'Beranda', icon: Home },
    { id: 'manajemen_pengguna', label: 'Manajemen Pengguna', icon: Users },
    { id: 'manajemen_institusi', label: 'Manajemen Institusi', icon: Building2 },
    { id: 'profil', label: 'Profil Saya', icon: User },
  ],
};

const ROLE_LABEL: Record<GlobalRole, string> = {
  mahasiswa: 'Mahasiswa',
  dosen: 'Dosen',
  admin: 'Admin',
};

interface AppShellProps {
  user: Profile;
  mode: 'supabase' | 'preview';
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  onSignOut: () => void;
  primaryAction?: {
    label: string;
    onClick: () => void;
  };
  children: ReactNode;
}

export function AppShell({
  user,
  mode,
  activeSection,
  onSelectSection,
  onSignOut,
  primaryAction,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [wibClock, setWibClock] = useState(() => getCurrentWibClock());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setWibClock(getCurrentWibClock());
    }, 30000);
    return () => window.clearInterval(timer);
  }, []);

  const navItems = MENU_BY_ROLE[user.role];
  const currentItem = navItems.find((item) => item.id === activeSection) ?? navItems[0];

  const handleNavClick = (section: NavSection) => {
    onSelectSection(section);
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#09101F] text-white">
      <div className="px-5 py-5 flex items-center justify-between border-b border-white/10">
        <BrandLogo variant="dark" size="md" />
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
          aria-label="Tutup menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="px-4 pt-5 pb-3">
        <div className="rounded-xl bg-[#111C33] border border-white/10 px-3.5 py-3">
          <div className="text-xs font-medium text-lime-400">{ROLE_LABEL[user.role]}</div>
          <div className="mt-0.5 text-sm font-semibold text-white truncate">{user.full_name}</div>
          <div className="mt-0.5 text-xs text-slate-400 truncate font-mono">
            {user.student_id
              ? `NIM ${user.student_id}`
              : user.lecturer_id
              ? `NIDN ${user.lecturer_id}`
              : user.email}
          </div>
        </div>
      </div>

      <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto" aria-label="Menu utama">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = item.id === activeSection;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-lime-400 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white hover:bg-white/10'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-slate-950' : 'text-slate-400'}`} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/10 space-y-3">
        <div className="flex items-center gap-2 text-xs text-slate-400 px-1 tabular-nums">
          <Clock className="w-3.5 h-3.5 text-lime-400 shrink-0" />
          <span>{wibClock}</span>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="w-full flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 px-3.5 py-2.5 text-sm font-medium text-slate-200 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Keluar</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-10 shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar (3-zone contract) */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-xl text-slate-700 hover:bg-slate-100"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">TugasPintar</span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">/</span>
              <h1 className="font-display text-base sm:text-lg font-bold text-slate-900 truncate">
                {currentItem.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {primaryAction && (
              <button
                type="button"
                onClick={primaryAction.onClick}
                className="rounded-full bg-lime-400 hover:bg-lime-300 text-slate-950 font-semibold text-xs sm:text-sm px-4 py-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {primaryAction.label}
              </button>
            )}
          </div>
        </header>

        {/* Transparent Preview Mode Banner (only shown if env vars not connected) */}
        {mode === 'preview' && (
          <div className="bg-[#111C33] text-slate-200 px-4 sm:px-6 lg:px-8 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-lime-400 shrink-0" />
              <span>
                Anda sedang menggunakan <strong>Mode Simulasi Lokal</strong>. Hubungkan{' '}
                <code className="font-mono text-lime-300">VITE_SUPABASE_URL</code> dan{' '}
                <code className="font-mono text-lime-300">VITE_SUPABASE_ANON_KEY</code> untuk menyimpan
                data ke proyek Supabase Anda.
              </span>
            </div>
            <button
              type="button"
              onClick={() => onSelectSection('profil')}
              className="text-lime-400 hover:text-lime-300 font-semibold underline underline-offset-2 whitespace-nowrap cursor-pointer"
            >
              Lihat Panduan Koneksi
            </button>
          </div>
        )}

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
