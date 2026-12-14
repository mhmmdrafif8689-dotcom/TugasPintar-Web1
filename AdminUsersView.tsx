import { useMemo, useState } from 'react';
import { Lock, Search, ShieldCheck } from 'lucide-react';
import { dataService } from '../../services/dataService';
import type { GlobalRole, Profile } from '../../types/database';

type RoleFilter = 'semua' | GlobalRole;

interface AdminUsersViewProps {
  currentUser: Profile;
  profiles: Profile[];
  onRefresh: () => Promise<void> | void;
}

export function AdminUsersView({ currentUser, profiles, onRefresh }: AdminUsersViewProps) {
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return profiles.filter((p) => {
      if (roleFilter !== 'semua' && p.role !== roleFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          p.full_name.toLowerCase().includes(q) ||
          p.email.toLowerCase().includes(q) ||
          (p.student_id?.toLowerCase().includes(q) ?? false) ||
          (p.lecturer_id?.toLowerCase().includes(q) ?? false) ||
          (p.institution?.toLowerCase().includes(q) ?? false)
        );
      }
      return true;
    });
  }, [profiles, roleFilter, searchQuery]);

  const handleRoleChange = async (target: Profile, newRole: GlobalRole) => {
    if (target.id === currentUser.id) return;
    setBusyId(target.id);
    setFeedback(null);
    try {
      const res = await dataService.updateProfile(target.id, { role: newRole });
      if (res.error) setFeedback(res.error);
      else {
        setFeedback(`Peran ${target.full_name} diperbarui menjadi ${newRole}.`);
        await onRefresh();
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl bg-slate-100 border border-slate-200 px-4 py-3 flex items-start gap-2.5 text-xs text-slate-700">
        <Lock className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
        <span>
          Pendaftaran akun Admin tidak dibuka untuk umum. Pengelolaan otoritas peran di halaman ini hanya
          dapat dilakukan oleh Admin yang terautentikasi sesuai kebijakan RLS.
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-200/70 rounded-full">
          {(
            [
              { id: 'semua', label: 'Semua Peran' },
              { id: 'mahasiswa', label: 'Mahasiswa' },
              { id: 'dosen', label: 'Dosen' },
              { id: 'admin', label: 'Admin' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setRoleFilter(tab.id)}
              className={`px-4 py-1.5 text-xs font-semibold rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                roleFilter === tab.id ? 'bg-[#0F172A] text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama, NIM, NIDN, atau institusi..."
            className="w-full rounded-full border border-slate-300 bg-white pl-9 pr-4 py-2 text-xs focus:border-slate-900 focus:outline-none"
          />
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800">
          {feedback}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Nama & Email</th>
                <th className="py-3 px-4">Identitas Akademik</th>
                <th className="py-3 px-4">Institusi</th>
                <th className="py-3 px-4">Peran Global</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {filtered.map((user) => {
                const isSelf = user.id === currentUser.id;
                return (
                  <tr key={user.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                        <span>{user.full_name}</span>
                        {user.role === 'admin' && <ShieldCheck className="w-3.5 h-3.5 text-lime-600" />}
                      </div>
                      <div className="text-xs text-slate-500">{user.email}</div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-700">
                      {user.student_id ? (
                        <div>
                          <span className="font-mono font-medium">{user.student_id}</span>
                          {user.class_name ? ` · ${user.class_name}` : ''}
                          {user.study_program && <div className="text-slate-500">{user.study_program}</div>}
                        </div>
                      ) : user.lecturer_id ? (
                        <span className="font-mono">NIDN/NIP {user.lecturer_id}</span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-700">{user.institution ?? '—'}</td>
                    <td className="py-3.5 px-4">
                      {isSelf ? (
                        <span className="text-xs font-semibold text-slate-700 capitalize">{user.role} (Anda)</span>
                      ) : (
                        <select
                          value={user.role}
                          disabled={busyId === user.id}
                          onChange={(e) => handleRoleChange(user, e.target.value as GlobalRole)}
                          className="rounded-full border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-800 focus:outline-none"
                        >
                          <option value="mahasiswa">Mahasiswa</option>
                          <option value="dosen">Dosen</option>
                          <option value="admin">Admin</option>
                        </select>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
