import { useState, type FormEvent } from 'react';
import { CheckCircle2, Database, ShieldCheck } from 'lucide-react';
import { isSupabaseConfigured, SUBMISSION_BUCKET } from '../../lib/supabase';
import { dataService } from '../../services/dataService';
import type { Profile } from '../../types/database';

interface ProfileViewProps {
  currentUser: Profile;
  mode: 'supabase' | 'preview';
  onUpdated: (updated: Profile) => void;
}

export function ProfileView({ currentUser, mode, onUpdated }: ProfileViewProps) {
  const [fullName, setFullName] = useState(currentUser.full_name);
  const [studentId, setStudentId] = useState(currentUser.student_id ?? '');
  const [lecturerId, setLecturerId] = useState(currentUser.lecturer_id ?? '');
  const [studyProgram, setStudyProgram] = useState(currentUser.study_program ?? '');
  const [className, setClassName] = useState(currentUser.class_name ?? '');
  const [institution, setInstitution] = useState(currentUser.institution ?? '');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setStatusMsg(null);
    try {
      const updates = {
        full_name: fullName.trim(),
        student_id: currentUser.role === 'mahasiswa' ? studentId.trim() || null : currentUser.student_id,
        lecturer_id:
          currentUser.role !== 'mahasiswa' ? lecturerId.trim() || null : currentUser.lecturer_id,
        study_program:
          currentUser.role === 'mahasiswa' ? studyProgram.trim() || null : currentUser.study_program,
        class_name:
          currentUser.role === 'mahasiswa' ? className.trim() || null : currentUser.class_name,
        institution: institution.trim() || null,
      };
      const res = await dataService.updateProfile(currentUser.id, updates);
      if (res.error) {
        setStatusMsg(res.error);
      } else {
        onUpdated({ ...currentUser, ...updates });
        setStatusMsg('Profil berhasil diperbarui.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
      <form
        onSubmit={handleSave}
        className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 space-y-4"
      >
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">Profil Saya</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Informasi akun Anda digunakan pada folder pengumpulan dan ruang mata kuliah.
          </p>
        </div>

        {statusMsg && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 flex items-center gap-2 text-xs text-emerald-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{statusMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Nama Lengkap</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
            <input
              type="email"
              disabled
              value={currentUser.email}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-500"
            />
          </div>
        </div>

        {currentUser.role === 'mahasiswa' ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">NIM</label>
              <input
                type="text"
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-mono focus:border-slate-900 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Program Studi</label>
              <input
                type="text"
                value={studyProgram}
                onChange={(e) => setStudyProgram(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Kelas</label>
              <input
                type="text"
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>
          </div>
        ) : (
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">NIDN / NIP</label>
            <input
              type="text"
              value={lecturerId}
              onChange={(e) => setLecturerId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-mono focus:border-slate-900 focus:outline-none"
            />
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Institusi</label>
          <input
            type="text"
            value={institution}
            onChange={(e) => setInstitution(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={busy}
            className="rounded-full bg-lime-400 hover:bg-lime-300 text-slate-950 font-semibold text-xs sm:text-sm px-6 py-2.5 cursor-pointer"
          >
            {busy ? 'Menyimpan...' : 'Simpan Perubahan Profil'}
          </button>
        </div>
      </form>

      {/* Supabase Integration Checklist Card */}
      <aside className="bg-[#0F172A] text-white rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Database className="w-5 h-5 text-lime-400" />
          <h3 className="font-display text-base font-bold">Integrasi Supabase</h3>
        </div>

        <div className="text-xs text-slate-300 leading-relaxed">
          Status saat ini:{' '}
          <strong className={isSupabaseConfigured && mode === 'supabase' ? 'text-lime-400' : 'text-amber-300'}>
            {isSupabaseConfigured && mode === 'supabase'
              ? 'Terhubung ke Supabase'
              : 'Mode Simulasi Lokal'}
          </strong>
        </div>

        <div className="pt-3 border-t border-white/10 space-y-2 text-xs text-slate-300">
          <p className="font-semibold text-white">Tabel & Bucket yang Dipetakan:</p>
          <ul className="space-y-1 font-mono text-[11px] text-lime-300">
            <li>· profiles</li>
            <li>· courses</li>
            <li>· course_spaces</li>
            <li>· space_members</li>
            <li>· assignments</li>
            <li>· submission_folders</li>
            <li>· submissions</li>
            <li>· bucket: {SUBMISSION_BUCKET}</li>
          </ul>
        </div>

        <div className="pt-3 border-t border-white/10 flex items-start gap-2 text-xs text-slate-400">
          <ShieldCheck className="w-4 h-4 text-lime-400 shrink-0 mt-0.5" />
          <span>
            Frontend hanya menggunakan <code className="text-slate-200">VITE_SUPABASE_ANON_KEY</code>.
            Kunci <code className="text-slate-200">service_role</code> tidak pernah dimasukkan ke kode klien.
          </span>
        </div>
      </aside>
    </div>
  );
}
