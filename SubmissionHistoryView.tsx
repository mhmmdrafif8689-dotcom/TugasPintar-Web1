import { useMemo, useState } from 'react';
import { Download, ExternalLink, Filter, Search } from 'lucide-react';
import { FILE_KIND_LABELS } from '../../lib/fileUtils';
import { formatWibDateTime } from '../../lib/timezone';
import { dataService } from '../../services/dataService';
import type { Assignment, Course, Profile, SubmissionView } from '../../types/database';

type HistoryFilter = 'semua' | 'tepat_waktu' | 'terlambat';

interface SubmissionHistoryViewProps {
  currentUser: Profile;
  mode: 'student_history' | 'lecturer_review';
  courses: Course[];
  assignments: Assignment[];
  submissions: SubmissionView[];
  profiles: Profile[];
}

export function SubmissionHistoryView({
  currentUser,
  mode,
  courses,
  assignments,
  submissions,
  profiles,
}: SubmissionHistoryViewProps) {
  const [filter, setFilter] = useState<HistoryFilter>('semua');
  const [assignmentFilter, setAssignmentFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const courseMap = useMemo(() => new Map(courses.map((c) => [c.id, c])), [courses]);
  const assignmentMap = useMemo(() => new Map(assignments.map((a) => [a.id, a])), [assignments]);
  const profileMap = useMemo(() => new Map(profiles.map((p) => [p.id, p])), [profiles]);

  const rows = useMemo(() => {
    return submissions
      .filter((sub) => {
        if (mode === 'student_history' && sub.student_id !== currentUser.id) return false;
        if (assignmentFilter !== 'all' && sub.assignment_id !== assignmentFilter) return false;
        if (filter === 'tepat_waktu' && sub.initial_is_late) return false;
        if (filter === 'terlambat' && !sub.initial_is_late) return false;

        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const owner = profileMap.get(sub.student_id);
          const assign = assignmentMap.get(sub.assignment_id);
          return (
            sub.file_name.toLowerCase().includes(q) ||
            (owner?.full_name.toLowerCase().includes(q) ?? false) ||
            (owner?.student_id?.toLowerCase().includes(q) ?? false) ||
            (assign?.title.toLowerCase().includes(q) ?? false)
          );
        }
        return true;
      })
      .sort((a, b) => new Date(b.submitted_at).getTime() - new Date(a.submitted_at).getTime());
  }, [submissions, mode, currentUser.id, assignmentFilter, filter, searchQuery, profileMap, assignmentMap]);

  const handleDownload = async (sub: SubmissionView) => {
    setErrorMsg(null);
    const res = await dataService.getDownloadUrl(sub);
    if (res.error || !res.url) {
      setErrorMsg(res.error ?? 'Gagal mengunduh berkas.');
      return;
    }
    const anchor = document.createElement('a');
    anchor.href = res.url;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    if (!sub.external_url) anchor.download = sub.file_name;
    anchor.click();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-200/70 rounded-full">
          {(
            [
              { id: 'semua', label: 'Semua Riwayat' },
              { id: 'tepat_waktu', label: 'Awal Tepat Waktu' },
              { id: 'terlambat', label: 'Awal Terlambat' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-4 py-1.5 text-xs font-semibold rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                filter === tab.id ? 'bg-[#0F172A] text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 py-1.5 text-xs max-w-full">
            <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <select
              value={assignmentFilter}
              onChange={(e) => setAssignmentFilter(e.target.value)}
              aria-label="Filter berdasarkan tugas"
              className="bg-transparent text-slate-800 font-medium focus:outline-none max-w-[220px] truncate"
            >
              <option value="all">Semua Tugas</option>
              {assignments.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title.slice(0, 36)}
                </option>
              ))}
            </select>
          </div>

          <div className="relative flex-1 sm:w-60">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={mode === 'lecturer_review' ? 'Cari mahasiswa / berkas...' : 'Cari nama berkas...'}
              className="w-full rounded-full border border-slate-300 bg-white pl-9 pr-4 py-2 text-xs focus:border-slate-900 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800">
          {errorMsg}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between text-xs text-slate-500">
          <span>
            Menampilkan <strong className="text-slate-900 tabular-nums">{rows.length}</strong> catatan
            pengumpulan & revisi
          </span>
          <span>Revisi selalu mempertahankan status ketepatan waktu awal</span>
        </div>

        {rows.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">
            Belum ada riwayat pengumpulan yang sesuai filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  {mode === 'lecturer_review' && <th className="py-3 px-4">Mahasiswa</th>}
                  <th className="py-3 px-4">Tugas & Mata Kuliah</th>
                  <th className="py-3 px-4">Berkas / Tautan</th>
                  <th className="py-3 px-4">Versi</th>
                  <th className="py-3 px-4">Waktu Unggah (WIB)</th>
                  <th className="py-3 px-4">Status Ketepatan Awal</th>
                  <th className="py-3 px-4 text-right">Unduh</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {rows.map((sub) => {
                  const assign = assignmentMap.get(sub.assignment_id);
                  const course = assign ? courseMap.get(assign.course_id) : undefined;
                  const owner = profileMap.get(sub.student_id);

                  return (
                    <tr key={sub.id} className="hover:bg-slate-50/70">
                      {mode === 'lecturer_review' && (
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900">
                            {owner?.full_name ?? 'Mahasiswa'}
                          </div>
                          <div className="text-xs font-mono text-slate-500">
                            {owner?.student_id ?? owner?.class_name ?? ''}
                          </div>
                        </td>
                      )}
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900 truncate max-w-[240px]">
                          {assign?.title ?? 'Tugas'}
                        </div>
                        <div className="text-xs text-slate-500 truncate max-w-[220px]">
                          {course ? `${course.course_code} · ${course.course_name}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900 truncate max-w-[230px]">
                          {sub.file_name}
                        </div>
                        <div className="text-xs text-slate-500">
                          {FILE_KIND_LABELS[sub.file_kind]}
                          {sub.answer_text ? ` · ${sub.answer_text}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-700 tabular-nums">
                        v{sub.version_number}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {formatWibDateTime(sub.submitted_at)}
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold whitespace-nowrap">
                        <span className={sub.initial_is_late ? 'text-amber-700' : 'text-emerald-700'}>
                          {sub.initial_is_late ? 'Terlambat' : 'Tepat Waktu'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleDownload(sub)}
                          className="inline-flex items-center gap-1 rounded-full border border-slate-300 hover:bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-800 cursor-pointer"
                        >
                          {sub.external_url ? (
                            <>
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>Buka</span>
                            </>
                          ) : (
                            <>
                              <Download className="w-3.5 h-3.5" />
                              <span>Unduh</span>
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
