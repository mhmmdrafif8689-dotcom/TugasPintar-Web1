import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FolderKanban,
  GraduationCap,
  Lock,
  ShieldCheck,
  UserCheck,
  Clock,
} from 'lucide-react';
import { isSupabaseConfigured } from '../../lib/supabase';
import { dataService } from '../../services/dataService';
import type { Profile } from '../../types/database';
import { BrandLogo } from '../ui/BrandLogo';

type AuthTab = 'login' | 'register_mahasiswa' | 'register_dosen';

interface AuthPageProps {
  onAuthenticated: (profile: Profile, mode: 'supabase' | 'preview') => void;
}

export function AuthPage({ onAuthenticated }: AuthPageProps) {
  const [activeTab, setActiveTab] = useState<AuthTab>('login');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Login form
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Mahasiswa registration form
  const [mhsName, setMhsName] = useState('');
  const [mhsNim, setMhsNim] = useState('');
  const [mhsProdi, setMhsProdi] = useState('');
  const [mhsClass, setMhsClass] = useState('');
  const [mhsInstitution, setMhsInstitution] = useState('');
  const [mhsEmail, setMhsEmail] = useState('');
  const [mhsPassword, setMhsPassword] = useState('');

  // Dosen registration form
  const [dosenName, setDosenName] = useState('');
  const [dosenEmail, setDosenEmail] = useState('');
  const [dosenInstitution, setDosenInstitution] = useState('');
  const [dosenNidn, setDosenNidn] = useState('');
  const [dosenPassword, setDosenPassword] = useState('');

  const previewUsers = dataService.getPreviewUsers();

  const handleTabChange = (tab: AuthTab) => {
    setActiveTab(tab);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!isSupabaseConfigured) {
      setErrorMsg(
        'Koneksi Supabase belum diaktifkan. Gunakan tombol peran pada panel Mode Pratinjau Lokal di bawah untuk mencoba aplikasi.'
      );
      return;
    }
    setLoading(true);
    try {
      const res = await dataService.signIn(loginEmail, loginPassword);
      if (res.error || !res.profile) {
        setErrorMsg(res.error ?? 'Email atau kata sandi tidak sesuai.');
      } else {
        onAuthenticated(res.profile, 'supabase');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterMahasiswa = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!isSupabaseConfigured) {
      setErrorMsg(
        'Registrasi akun baru membutuhkan koneksi Supabase. Untuk saat ini, silakan uji tampilan melalui Mode Pratinjau Lokal di bawah.'
      );
      return;
    }
    if (mhsPassword.length < 6) {
      setErrorMsg('Kata sandi minimal 6 karakter.');
      return;
    }
    setLoading(true);
    try {
      const res = await dataService.registerStudent({
        fullName: mhsName,
        studentId: mhsNim,
        studyProgram: mhsProdi,
        className: mhsClass,
        institution: mhsInstitution,
        email: mhsEmail,
        password: mhsPassword,
      });
      if (res.error) {
        setErrorMsg(res.error);
      } else if (res.needsEmailConfirm) {
        setSuccessMsg(
          'Pendaftaran mahasiswa berhasil. Silakan periksa email Anda untuk verifikasi sebelum masuk.'
        );
        setActiveTab('login');
      } else if (res.profile) {
        onAuthenticated(res.profile, 'supabase');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterDosen = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!isSupabaseConfigured) {
      setErrorMsg(
        'Registrasi akun dosen membutuhkan koneksi Supabase. Untuk saat ini, silakan uji tampilan melalui Mode Pratinjau Lokal di bawah.'
      );
      return;
    }
    if (dosenPassword.length < 6) {
      setErrorMsg('Kata sandi minimal 6 karakter.');
      return;
    }
    setLoading(true);
    try {
      const res = await dataService.registerLecturer({
        fullName: dosenName,
        email: dosenEmail,
        institution: dosenInstitution,
        lecturerId: dosenNidn,
        password: dosenPassword,
      });
      if (res.error) {
        setErrorMsg(res.error);
      } else if (res.needsEmailConfirm) {
        setSuccessMsg(
          'Pendaftaran dosen berhasil. Silakan verifikasi email Anda terlebih dahulu sebelum masuk.'
        );
        setActiveTab('login');
      } else if (res.profile) {
        onAuthenticated(res.profile, 'supabase');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#09101F] flex flex-col lg:flex-row">
      {/* Left Navy Editorial Showcase */}
      <div className="lg:w-[46%] bg-[#09101F] text-white px-5 py-7 sm:px-10 lg:px-14 lg:py-12 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-white/10">
        <div>
          <BrandLogo variant="dark" size="lg" />

          <div className="mt-8 lg:mt-16 max-w-lg">
            <p className="text-sm font-medium text-lime-400 tracking-wide">
              Platform Manajemen Tugas Kuliah
            </p>
            <h1 className="mt-3 font-display text-2xl sm:text-4xl font-bold tracking-tight text-white leading-tight [text-wrap:balance]">
              Satu Platform. Semua Tugas. Lebih Teratur.
            </h1>
            <p className="mt-4 text-slate-300 text-sm sm:text-base leading-relaxed">
              Ruang kerja akademik terstruktur bagi mahasiswa, dosen, dan admin untuk mengelola mata kuliah,
              folder tugas bergaya Drive, akses ruang kelas, serta riwayat revisi pengumpulan.
            </p>
          </div>

          <div className="mt-8 lg:mt-10 grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4 max-w-lg">
            <div className="rounded-2xl bg-[#111C33] border border-white/10 p-4">
              <FolderKanban className="w-5 h-5 text-lime-400 mb-2.5" />
              <h2 className="font-display text-sm font-semibold text-white">Struktur Folder Rapi</h2>
              <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                Susunan Tugas 1, Tugas 2, hingga subfolder pribadi dengan riwayat versi utuh.
              </p>
            </div>
            <div className="rounded-2xl bg-[#111C33] border border-white/10 p-4">
              <Clock className="w-5 h-5 text-lime-400 mb-2.5" />
              <h2 className="font-display text-sm font-semibold text-white">Kontrol Akses & WIB</h2>
              <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                Tenggat waktu Asia/Jakarta (WIB) dengan kendali buka-tutup oleh dosen dan pengelola ruang.
              </p>
            </div>
            <div className="rounded-2xl bg-[#111C33] border border-white/10 p-4">
              <UserCheck className="w-5 h-5 text-lime-400 mb-2.5" />
              <h2 className="font-display text-sm font-semibold text-white">Pengelola Ruang Kelas</h2>
              <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                Ketua kelas atau dosen dapat mengundang anggota dan mengatur izin pengelola tambahan.
              </p>
            </div>
            <div className="rounded-2xl bg-[#111C33] border border-white/10 p-4">
              <ShieldCheck className="w-5 h-5 text-lime-400 mb-2.5" />
              <h2 className="font-display text-sm font-semibold text-white">Keamanan Terisolasi</h2>
              <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                Autentikasi Supabase & Row Level Security menjaga kepemilikan berkas setiap pengguna.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-8 lg:mt-10 pt-5 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
          <span>Zona Waktu Resmi: WIB (Asia/Jakarta)</span>
          <span>Akses Mandiri · HP & Desktop</span>
        </div>
      </div>

      {/* Right White Auth Panel */}
      <div className="flex-1 bg-slate-50 px-4 py-7 sm:px-10 lg:px-14 flex items-center justify-center">
        <div className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 p-5 sm:p-8 shadow-sm">
          {/* Capsule Navigation Tabs */}
          <div
            role="tablist"
            aria-label="Pilih mode autentikasi"
            className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-full"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'login'}
              onClick={() => handleTabChange('login')}
              className={`px-2 sm:px-4 py-2.5 text-[11px] sm:text-sm font-semibold rounded-full transition-colors whitespace-nowrap cursor-pointer text-center ${
                activeTab === 'login'
                  ? 'bg-[#0F172A] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Masuk
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'register_mahasiswa'}
              onClick={() => handleTabChange('register_mahasiswa')}
              className={`px-2 sm:px-4 py-2.5 text-[11px] sm:text-sm font-semibold rounded-full transition-colors whitespace-nowrap cursor-pointer text-center truncate ${
                activeTab === 'register_mahasiswa'
                  ? 'bg-[#0F172A] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Daftar Mahasiswa
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'register_dosen'}
              onClick={() => handleTabChange('register_dosen')}
              className={`px-2 sm:px-4 py-2.5 text-[11px] sm:text-sm font-semibold rounded-full transition-colors whitespace-nowrap cursor-pointer text-center truncate ${
                activeTab === 'register_dosen'
                  ? 'bg-[#0F172A] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Daftar Dosen
            </button>
          </div>

          {/* Alerts */}
          {errorMsg && (
            <div className="mt-5 rounded-xl bg-red-50 border border-red-200 px-4 py-3 flex items-start gap-2.5 text-sm text-red-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="mt-5 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 flex items-start gap-2.5 text-sm text-emerald-800">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* TAB 1: LOGIN */}
          {activeTab === 'login' && (
            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900">Masuk ke TugasPintar</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Gunakan akun Mahasiswa, Dosen, atau Admin yang telah terdaftar.
                </p>
              </div>

              <div>
                <label htmlFor="login-email" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Email
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="nama@kampus.ac.id"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-lime-400/60"
                />
              </div>

              <div>
                <label htmlFor="login-password" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Kata Sandi
                </label>
                <input
                  id="login-password"
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-lime-400/60"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-lime-400 hover:bg-lime-300 disabled:bg-slate-200 disabled:text-slate-500 text-slate-950 font-semibold text-sm px-4 py-3 transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                {loading ? 'Memproses...' : 'Masuk dengan Supabase Auth'}
              </button>

              <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 flex items-start gap-2 text-xs text-slate-600">
                <Lock className="w-4 h-4 shrink-0 mt-0.5 text-slate-500" />
                <span>
                  Pendaftaran akun Admin tidak dibuka untuk umum. Akun Admin hanya dikelola secara internal
                  melalui otorisasi proyek Supabase.
                </span>
              </div>
            </form>
          )}

          {/* TAB 2: REGISTER MAHASISWA */}
          {activeTab === 'register_mahasiswa' && (
            <form onSubmit={handleRegisterMahasiswa} className="mt-6 space-y-3.5">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900">Registrasi Mahasiswa</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Lengkapi identitas akademik untuk terhubung ke ruang mata kuliah.
                </p>
              </div>

              <div>
                <label htmlFor="mhs-name" className="block text-sm font-medium text-slate-700 mb-1">
                  Nama Lengkap
                </label>
                <input
                  id="mhs-name"
                  type="text"
                  required
                  value={mhsName}
                  onChange={(e) => setMhsName(e.target.value)}
                  placeholder="Contoh: Nabila Putri Maharani"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-lime-400/60"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="mhs-nim" className="block text-sm font-medium text-slate-700 mb-1">
                    NIM
                  </label>
                  <input
                    id="mhs-nim"
                    type="text"
                    required
                    value={mhsNim}
                    onChange={(e) => setMhsNim(e.target.value)}
                    placeholder="2304110042"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-lime-400/60"
                  />
                </div>
                <div>
                  <label htmlFor="mhs-class" className="block text-sm font-medium text-slate-700 mb-1">
                    Kelas
                  </label>
                  <input
                    id="mhs-class"
                    type="text"
                    required
                    value={mhsClass}
                    onChange={(e) => setMhsClass(e.target.value)}
                    placeholder="TI-4A"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-lime-400/60"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="mhs-prodi" className="block text-sm font-medium text-slate-700 mb-1">
                    Program Studi
                  </label>
                  <input
                    id="mhs-prodi"
                    type="text"
                    required
                    value={mhsProdi}
                    onChange={(e) => setMhsProdi(e.target.value)}
                    placeholder="Teknik Informatika"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-lime-400/60"
                  />
                </div>
                <div>
                  <label htmlFor="mhs-inst" className="block text-sm font-medium text-slate-700 mb-1">
                    Institusi (Opsional)
                  </label>
                  <input
                    id="mhs-inst"
                    type="text"
                    value={mhsInstitution}
                    onChange={(e) => setMhsInstitution(e.target.value)}
                    placeholder="Institut Teknologi..."
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-lime-400/60"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="mhs-email" className="block text-sm font-medium text-slate-700 mb-1">
                  Email Mahasiswa
                </label>
                <input
                  id="mhs-email"
                  type="email"
                  required
                  value={mhsEmail}
                  onChange={(e) => setMhsEmail(e.target.value)}
                  placeholder="nama@mahasiswa.kampus.ac.id"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-lime-400/60"
                />
              </div>

              <div>
                <label htmlFor="mhs-password" className="block text-sm font-medium text-slate-700 mb-1">
                  Kata Sandi
                </label>
                <input
                  id="mhs-password"
                  type="password"
                  required
                  minLength={6}
                  value={mhsPassword}
                  onChange={(e) => setMhsPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-lime-400/60"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-lime-400 hover:bg-lime-300 disabled:bg-slate-200 disabled:text-slate-500 text-slate-950 font-semibold text-sm px-4 py-3 transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                {loading ? 'Mendaftarkan...' : 'Daftar Akun Mahasiswa'}
              </button>
            </form>
          )}

          {/* TAB 3: REGISTER DOSEN */}
          {activeTab === 'register_dosen' && (
            <form onSubmit={handleRegisterDosen} className="mt-6 space-y-3.5">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900">Registrasi Dosen</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Buat akun pengampu untuk mengelola mata kuliah, deadline WIB, dan akses pengumpulan.
                </p>
              </div>

              <div>
                <label htmlFor="dosen-name" className="block text-sm font-medium text-slate-700 mb-1">
                  Nama Lengkap & Gelar
                </label>
                <input
                  id="dosen-name"
                  type="text"
                  required
                  value={dosenName}
                  onChange={(e) => setDosenName(e.target.value)}
                  placeholder="Dr. Hendra Wijaya, M.Kom."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-lime-400/60"
                />
              </div>

              <div>
                <label htmlFor="dosen-inst" className="block text-sm font-medium text-slate-700 mb-1">
                  Institusi
                </label>
                <input
                  id="dosen-inst"
                  type="text"
                  required
                  value={dosenInstitution}
                  onChange={(e) => setDosenInstitution(e.target.value)}
                  placeholder="Institut Teknologi Nusantara"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-lime-400/60"
                />
              </div>

              <div>
                <label htmlFor="dosen-nidn" className="block text-sm font-medium text-slate-700 mb-1">
                  NIDN / NIP <span className="text-slate-400 font-normal">(opsional jika tersedia)</span>
                </label>
                <input
                  id="dosen-nidn"
                  type="text"
                  value={dosenNidn}
                  onChange={(e) => setDosenNidn(e.target.value)}
                  placeholder="0314088502"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-lime-400/60"
                />
              </div>

              <div>
                <label htmlFor="dosen-email" className="block text-sm font-medium text-slate-700 mb-1">
                  Email Institusi
                </label>
                <input
                  id="dosen-email"
                  type="email"
                  required
                  value={dosenEmail}
                  onChange={(e) => setDosenEmail(e.target.value)}
                  placeholder="hendra.wijaya@dosen.kampus.ac.id"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-lime-400/60"
                />
              </div>

              <div>
                <label htmlFor="dosen-password" className="block text-sm font-medium text-slate-700 mb-1">
                  Kata Sandi
                </label>
                <input
                  id="dosen-password"
                  type="password"
                  required
                  minLength={6}
                  value={dosenPassword}
                  onChange={(e) => setDosenPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-lime-400/60"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-lime-400 hover:bg-lime-300 disabled:bg-slate-200 disabled:text-slate-500 text-slate-950 font-semibold text-sm px-4 py-3 transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                {loading ? 'Mendaftarkan...' : 'Daftar Akun Dosen'}
              </button>
            </form>
          )}

          {/* Transparent Supabase Env Status & Local Preview Explorer */}
          <div className="mt-6 pt-5 border-t border-slate-200">
            {!isSupabaseConfigured ? (
              <div className="rounded-xl bg-[#0F172A] text-white p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-lime-400">
                      Mode Pratinjau Lokal (Supabase Belum Terhubung)
                    </p>
                    <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                      Variabel <code className="font-mono text-lime-300">VITE_SUPABASE_URL</code> &{' '}
                      <code className="font-mono text-lime-300">VITE_SUPABASE_ANON_KEY</code> belum diisi.
                      Anda tetap dapat menguji seluruh antarmuka dan alur peran di bawah ini secara lokal:
                    </p>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {previewUsers
                    .filter((u) => ['user-mhs-1', 'user-mhs-2', 'user-dosen-1', 'user-admin-1'].includes(u.id))
                    .map((u) => {
                      const roleTag =
                        u.id === 'user-mhs-2'
                          ? 'Mahasiswa · Ketua Kelas (Owner Ruang)'
                          : u.role === 'mahasiswa'
                          ? 'Mahasiswa'
                          : u.role === 'dosen'
                          ? 'Dosen'
                          : 'Admin';
                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => onAuthenticated(u, 'preview')}
                          className="text-left rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 px-3 py-2 transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-lime-300">
                            <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{roleTag}</span>
                          </div>
                          <div className="mt-0.5 text-xs text-white font-medium truncate">{u.full_name}</div>
                        </button>
                      );
                    })}
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500 text-center">
                Terhubung ke proyek Supabase Anda via publishable anon key.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
