import { useState, type FormEvent } from 'react';
import { Lock, LockOpen, Shield, Trash2, UserPlus, X } from 'lucide-react';
import { dataService } from '../../services/dataService';
import type { Course, CourseSpace, Profile, SpaceMember, SpaceMemberRole } from '../../types/database';

interface SpaceManagementModalProps {
  space: CourseSpace;
  course?: Course;
  members: SpaceMember[];
  allProfiles: Profile[];
  currentUser: Profile;
  onClose: () => void;
  onUpdated: () => Promise<void> | void;
}

const SPACE_ROLE_LABELS: Record<SpaceMemberRole, string> = {
  owner: 'Pembuat Awal Ruang',
  manager: 'Pengelola Tambahan',
  member: 'Anggota Ruang',
};

export function SpaceManagementModal({
  space,
  course,
  members,
  allProfiles,
  currentUser,
  onClose,
  onUpdated,
}: SpaceManagementModalProps) {
  const [selectedUserId, setSelectedUserId] = useState('');
  const [selectedRole, setSelectedRole] = useState<SpaceMemberRole>('member');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const canManage = dataService.canManageSpace(currentUser, space, members, course);
  const memberUserIds = new Set(members.map((m) => m.user_id));
  const candidateProfiles = allProfiles.filter((p) => !memberUserIds.has(p.id));
  const isSpaceOpen = space.is_submission_open ?? true;

  const handleInvite = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedUserId) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await dataService.inviteSpaceMember(
        space.id,
        selectedUserId,
        selectedRole,
        currentUser.id
      );
      if (res.error) {
        setFeedback({ type: 'err', text: res.error });
      } else {
        setFeedback({ type: 'ok', text: 'Anggota berhasil ditambahkan ke ruang mata kuliah.' });
        setSelectedUserId('');
        await onUpdated();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleChangeRole = async (member: SpaceMember, newRole: SpaceMemberRole) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await dataService.inviteSpaceMember(
        space.id,
        member.user_id,
        newRole,
        currentUser.id
      );
      if (res.error) {
        setFeedback({ type: 'err', text: res.error });
      } else {
        setFeedback({ type: 'ok', text: 'Peran pengelola ruang berhasil diperbarui.' });
        await onUpdated();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async (memberId: string) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await dataService.removeSpaceMember(memberId);
      if (res.error) {
        setFeedback({ type: 'err', text: res.error });
      } else {
        setFeedback({ type: 'ok', text: 'Anggota dihapus dari ruang.' });
        await onUpdated();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleToggleAccess = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await dataService.toggleSpaceSubmissionAccess(currentUser, space, !isSpaceOpen);
      if (res.error) {
        setFeedback({ type: 'err', text: res.error });
      } else {
        setFeedback({
          type: 'ok',
          text: !isSpaceOpen
            ? 'Seluruh tugas pada mata kuliah ruang ini dibuka.'
            : 'Seluruh tugas pada mata kuliah ruang ini ditutup.',
        });
        await onUpdated();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden shadow-xl">
        {/* Header */}
        <div className="bg-[#09101F] text-white px-6 py-4 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-lime-400">
              {course ? `${course.course_code} · ${course.course_name}` : 'Ruang Mata Kuliah'}
            </p>
            <h2 className="font-display text-lg font-bold truncate">
              {space.display_name ?? `Ruang ${space.invite_code ?? 'Kelas'}`}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
            aria-label="Tutup panel ruang"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          {feedback && (
            <div
              className={`rounded-xl px-4 py-3 text-sm border ${
                feedback.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {/* Access Control Card */}
          <div className="rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-sm font-semibold text-slate-900">
                Status Akses Pengumpulan Tugas Ruang
              </div>
              <p className="text-xs text-slate-600 mt-0.5">
                {isSpaceOpen
                  ? 'Terbuka — terdapat tugas aktif yang dapat dikumpulkan anggota.'
                  : 'Ditutup — seluruh tugas pada mata kuliah ruang ini sedang ditutup.'}
              </p>
            </div>
            {canManage && (
              <button
                type="button"
                disabled={busy}
                onClick={handleToggleAccess}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  isSpaceOpen
                    ? 'bg-red-50 text-red-700 hover:bg-red-100 border border-red-200'
                    : 'bg-lime-400 text-slate-950 hover:bg-lime-300'
                }`}
              >
                {isSpaceOpen ? (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    <span>Tutup Semua Tugas</span>
                  </>
                ) : (
                  <>
                    <LockOpen className="w-3.5 h-3.5" />
                    <span>Buka Semua Tugas</span>
                  </>
                )}
              </button>
            )}
          </div>

          {/* Invite User / Manager Form */}
          {canManage && (
            <form onSubmit={handleInvite} className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Undang Pengguna atau Pengelola Tambahan
                </h3>
                {space.invite_code && (
                  <span className="text-xs font-mono text-slate-600">
                    Kode Ruang: <strong className="text-slate-900">{space.invite_code}</strong>
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <select
                  value={selectedUserId}
                  onChange={(e) => setSelectedUserId(e.target.value)}
                  required
                  className="sm:col-span-6 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                >
                  <option value="">Pilih pengguna terdaftar...</option>
                  {candidateProfiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.full_name} ({p.role === 'mahasiswa' ? p.student_id ?? 'Mahasiswa' : p.role})
                    </option>
                  ))}
                </select>

                <select
                  value={selectedRole}
                  onChange={(e) => setSelectedRole(e.target.value as SpaceMemberRole)}
                  className="sm:col-span-4 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                >
                  <option value="member">Anggota Ruang</option>
                  <option value="manager">Pengelola Tambahan</option>
                </select>

                <button
                  type="submit"
                  disabled={busy || !selectedUserId}
                  className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-lime-400 hover:bg-lime-300 disabled:bg-slate-200 disabled:text-slate-400 text-slate-950 font-semibold text-sm px-3 py-2 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Undang</span>
                </button>
              </div>
              <p className="text-xs text-slate-500">
                Hak akses pengelola ruang terpisah dari peran akun global (Mahasiswa dapat menjadi Pengelola
                Ruang tanpa mengubah status akun Mahasiswanya).
              </p>
            </form>
          )}

          {/* Member List */}
          <div>
            <h3 className="font-display text-sm font-bold text-slate-900 mb-3">
              Daftar Anggota & Pengelola Ruang ({members.length})
            </h3>
            <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
              {members.map((member) => {
                const profile = allProfiles.find((p) => p.id === member.user_id) ?? member.profile;
                const isInitialCreator = member.user_id === space.created_by;
                return (
                  <div
                    key={member.id}
                    className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 bg-white hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                        <span className="truncate">{profile?.full_name ?? member.user_id}</span>
                        {(member.member_role === 'owner' || member.member_role === 'manager') && (
                          <Shield className="w-3.5 h-3.5 text-lime-600 shrink-0" />
                        )}
                      </div>
                      <div className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                        <span>{profile?.role === 'dosen' ? 'Dosen' : profile?.role === 'admin' ? 'Admin' : 'Mahasiswa'}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">
                          {profile?.student_id ?? profile?.lecturer_id ?? profile?.email}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {canManage && !isInitialCreator ? (
                        <>
                          <select
                            value={member.member_role}
                            disabled={busy}
                            onChange={(e) => handleChangeRole(member, e.target.value as SpaceMemberRole)}
                            aria-label={`Ubah peran ruang untuk ${profile?.full_name ?? 'anggota'}`}
                            className="rounded-full border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-800 focus:outline-none"
                          >
                            <option value="member">Anggota Ruang</option>
                            <option value="manager">Pengelola Tambahan</option>
                          </select>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleRemove(member.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                            title="Keluarkan dari ruang"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      ) : (
                        <span className="text-xs font-medium text-slate-600">
                          {SPACE_ROLE_LABELS[member.member_role] ?? member.member_role}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
