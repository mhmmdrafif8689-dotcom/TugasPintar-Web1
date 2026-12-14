import { BookOpen, CheckCircle2, ClipboardList, Clock, FolderUp, Users } from 'lucide-react';
import { formatWibDateTime, isPastWibDeadline } from '../../lib/timezone';
import type {
  Assignment,
  Course,
  CourseSpace,
  Institution,
  Profile,
  SpaceMember,
  SubmissionView,
} from '../../types/database';
import type { NavSection } from '../layout/AppShell';

interface DashboardHomeViewProps {
  currentUser: Profile;
  courses: Course[];
  spaces: CourseSpace[];
  spaceMembers: SpaceMember[];
  assignments: Assignment[];
  submissions: SubmissionView[];
  profiles: Profile[];
  institutions: Institution[];
  onNavigate: (section: NavSection, assignmentId?: string) => void;
}

export function DashboardHomeView({
  currentUser,
  courses,
  spaces,
  spaceMembers,
  assignments,
  submissions,
  profiles,
  institutions,
  onNavigate,
}: DashboardHomeViewProps) {
  const courseMap = new Map(courses.map((c) => [c.id, c]));
  const spaceByCourseId = new Map(spaces.map((s) => [s.course_id, s]));

  // Role-specific metrics
  const mySubmissions = submissions.filter((s) => s.student_id === currentUser.id);
  const submittedAssignmentIds = new Set(mySubmissions.map((s) => s.assignment_id));
  const managedSpaceCount = spaceMembers.filter(
    (m) => m.user_id === currentUser.id && (m.member_role === 'owner' || m.member_role === 'manager')
  ).length;

  const openAssignments = assignments.filter((a) => !a.is_closed);

  const sortedAssignments = [...assignments].sort(
    (a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime()
  );

  return (
    <div className="space-y-6">
      {/* Navy Welcome Banner */}
      <section className="rounded-2xl bg-[#0F172A] text-white p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold text-lime-400">
            Satu Platform. Semua Tugas. Lebih Teratur.
          </p>
          <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight [text-wrap:balance]">
            Selamat datang kembali, {currentUser.full_name}
          </h2>
          <p className="mt-2 text-sm text-slate-300 leading-relaxed">
            {currentUser.role === 'mahasiswa'
              ? 'Pantau mata kuliah, tenggat waktu WIB, status pengumpulan, dan ruang pengelolaan tugas kelas Anda dalam satu tempat.'
              : currentUser.role === 'dosen'
              ? 'Kelola mata kuliah, atur tenggat tugas WIB, buka atau tutup akses pengumpulan, dan tinjau riwayat berkas mahasiswa.'
              : 'Kelola daftar akun mahasiswa, dosen, serta data institusi akademik secara terpusat.'}
          </p>
        </div>

        <div className="shrink-0">
          {currentUser.role === 'mahasiswa' ? (
            <button
              type="button"
              onClick={() => onNavigate('pengumpulan_tugas')}
              className="rounded-full bg-lime-400 hover:bg-lime-300 text-slate-950 font-semibold text-sm px-5 py-2.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              Buka Folder Pengumpulan
            </button>
          ) : currentUser.role === 'dosen' ? (
            <button
              type="button"
              onClick={() => onNavigate('kelola_tugas')}
              className="rounded-full bg-lime-400 hover:bg-lime-300 text-slate-950 font-semibold text-sm px-5 py-2.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              Kelola Tugas & Tenggat
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('manajemen_pengguna')}
              className="rounded-full bg-lime-400 hover:bg-lime-300 text-slate-950 font-semibold text-sm px-5 py-2.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              Kelola Pengguna
            </button>
          )}
        </div>
      </section>

      {/* Summary KPI Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {currentUser.role === 'admin' ? (
          <>
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-medium">Total Pengguna</span>
                <Users className="w-4 h-4 text-slate-400" />
              </div>
              <div className="mt-3 font-display text-3xl font-bold text-slate-900 tabular-nums">
                {profiles.length}
              </div>
              <p className="mt-1 text-xs text-slate-500">Mahasiswa, Dosen & Admin</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-medium">Institusi Terdaftar</span>
                <BookOpen className="w-4 h-4 text-slate-400" />
              </div>
              <div className="mt-3 font-display text-3xl font-bold text-slate-900 tabular-nums">
                {institutions.length}
              </div>
              <p className="mt-1 text-xs text-slate-500">Kampus & perguruan tinggi</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-medium">Mata Kuliah Aktif</span>
                <ClipboardList className="w-4 h-4 text-slate-400" />
              </div>
              <div className="mt-3 font-display text-3xl font-bold text-slate-900 tabular-nums">
                {courses.length}
              </div>
              <p className="mt-1 text-xs text-slate-500">{spaces.length} ruang pengelolaan</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-medium">Total Pengumpulan</span>
                <FolderUp className="w-4 h-4 text-slate-400" />
              </div>
              <div className="mt-3 font-display text-3xl font-bold text-slate-900 tabular-nums">
                {submissions.length}
              </div>
              <p className="mt-1 text-xs text-slate-500">Seluruh versi tersimpan</p>
            </div>
          </>
        ) : (
          <>
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-medium">Mata Kuliah</span>
                <BookOpen className="w-4 h-4 text-slate-400" />
              </div>
              <div className="mt-3 font-display text-3xl font-bold text-slate-900 tabular-nums">
                {courses.length}
              </div>
              <p className="mt-1 text-xs text-slate-500">{spaces.length} ruang kelas aktif</p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-medium">Tugas Terbuka</span>
                <Clock className="w-4 h-4 text-slate-400" />
              </div>
              <div className="mt-3 font-display text-3xl font-bold text-slate-900 tabular-nums">
                {openAssignments.length}
              </div>
              <p className="mt-1 text-xs text-slate-500">Dari {assignments.length} total tugas</p>
            </div>

            {currentUser.role === 'mahasiswa' ? (
              <>
                <div className="bg-white rounded-2xl border border-slate-200 p-5">
                  <div className="flex items-center justify-between text-slate-500">
                    <span className="text-xs font-medium">Tugas Terkumpul</span>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  </div>
                  <div className="mt-3 font-display text-3xl font-bold text-slate-900 tabular-nums">
                    {submittedAssignmentIds.size}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{mySubmissions.length} total versi berkas</p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 p-5">
                  <div className="flex items-center justify-between text-slate-500">
                    <span className="text-xs font-medium">Peran Pengelola Ruang</span>
                    <Users className="w-4 h-4 text-lime-600" />
                  </div>
                  <div className="mt-3 font-display text-3xl font-bold text-slate-900 tabular-nums">
                    {managedSpaceCount}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">Ruang dikelola oleh Anda</p>
                </div>
              </>
            ) : (
              <>
                <div className="bg-white rounded-2xl border border-slate-200 p-5">
                  <div className="flex items-center justify-between text-slate-500">
                    <span className="text-xs font-medium">Berkas Mahasiswa</span>
                    <FolderUp className="w-4 h-4 text-slate-400" />
                  </div>
                  <div className="mt-3 font-display text-3xl font-bold text-slate-900 tabular-nums">
                    {submissions.length}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">Termasuk riwayat revisi</p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 p-5">
                  <div className="flex items-center justify-between text-slate-500">
                    <span className="text-xs font-medium">Pengumpulan Terlambat</span>
                    <ClipboardList className="w-4 h-4 text-amber-600" />
                  </div>
                  <div className="mt-3 font-display text-3xl font-bold text-slate-900 tabular-nums">
                    {submissions.filter((s) => s.initial_is_late).length}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">Mengacu pada waktu awal</p>
                </div>
              </>
            )}
          </>
        )}
      </section>

      {/* Upcoming Deadlines & Activity Table */}
      <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900">
              Agenda Tugas & Tenggat Waktu (WIB)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Tenggat tidak menutup akses secara otomatis; status buka-tutup dikendalikan oleh Dosen atau Pengelola Ruang.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onNavigate(
                currentUser.role === 'dosen'
                  ? 'kelola_tugas'
                  : currentUser.role === 'admin'
                  ? 'manajemen_pengguna'
                  : 'daftar_tugas'
              )
            }
            className="text-xs font-semibold text-slate-900 hover:text-lime-700 cursor-pointer"
          >
            Lihat Semua →
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-5">Tugas</th>
                <th className="py-3 px-5">Mata Kuliah</th>
                <th className="py-3 px-5">Tenggat (WIB)</th>
                <th className="py-3 px-5">Akses Pengumpulan</th>
                <th className="py-3 px-5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {sortedAssignments.slice(0, 6).map((assign) => {
                const course = courseMap.get(assign.course_id);
                const space = spaceByCourseId.get(assign.course_id);
                const isOpen = !assign.is_closed;
                const past = isPastWibDeadline(assign.deadline);

                return (
                  <tr key={assign.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-5">
                      <div className="font-semibold text-slate-900 max-w-xs truncate">{assign.title}</div>
                      {assign.description && (
                        <div className="text-xs text-slate-500 truncate max-w-xs">{assign.description}</div>
                      )}
                    </td>
                    <td className="py-3.5 px-5 text-xs text-slate-700">
                      <div className="font-medium text-slate-900">
                        {course?.course_code ? `${course.course_code} · ` : ''}
                        {course?.course_name ?? 'Mata Kuliah'}
                      </div>
                      <div className="text-slate-500">{space?.display_name ?? ''}</div>
                    </td>
                    <td className="py-3.5 px-5 text-xs tabular-nums whitespace-nowrap">
                      <div className={past ? 'text-amber-700 font-semibold' : 'text-slate-700'}>
                        {formatWibDateTime(assign.deadline)}
                      </div>
                    </td>
                    <td className="py-3.5 px-5 text-xs font-semibold whitespace-nowrap">
                      {!isOpen ? (
                        <span className="text-red-700">Ditutup</span>
                      ) : past ? (
                        <span className="text-amber-700">Terbuka (Lewat Tenggat)</span>
                      ) : (
                        <span className="text-emerald-700">Terbuka</span>
                      )}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate(
                            currentUser.role === 'dosen' ? 'pengumpulan_mahasiswa' : 'pengumpulan_tugas',
                            assign.id
                          )
                        }
                        className="rounded-full border border-slate-300 hover:bg-slate-100 px-3.5 py-1.5 text-xs font-semibold text-slate-800 cursor-pointer"
                      >
                        Buka Drive
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
