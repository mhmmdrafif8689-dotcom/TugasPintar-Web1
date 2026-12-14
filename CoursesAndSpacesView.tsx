import { useState, type FormEvent } from 'react';
import { BookOpen, FolderKanban, Plus, Settings2, Users, X } from 'lucide-react';
import { dataService } from '../../services/dataService';
import type { Course, CourseSpace, Profile, SpaceMember } from '../../types/database';
import { SpaceManagementModal } from '../workspace/SpaceManagementModal';

interface CoursesAndSpacesViewProps {
  currentUser: Profile;
  courses: Course[];
  spaces: CourseSpace[];
  spaceMembers: SpaceMember[];
  allProfiles: Profile[];
  onRefresh: () => Promise<void> | void;
  onOpenDrive: (spaceId: string) => void;
}

export function CoursesAndSpacesView({
  currentUser,
  courses,
  spaces,
  spaceMembers,
  allProfiles,
  onRefresh,
  onOpenDrive,
}: CoursesAndSpacesViewProps) {
  const [showCreateCourse, setShowCreateCourse] = useState(false);
  const [courseCode, setCourseCode] = useState('');
  const [courseName, setCourseName] = useState('');
  const [courseSemester, setCourseSemester] = useState('Ganjil 2026/2027');
  const [courseProdi, setCourseProdi] = useState(currentUser.study_program ?? 'Teknik Informatika');
  const [courseClassName, setCourseClassName] = useState(currentUser.class_name ?? 'TI-4A');

  const [createSpaceCourseId, setCreateSpaceCourseId] = useState<string | null>(null);
  const [inviteCodeInput, setInviteCodeInput] = useState('');

  const [managingSpaceId, setManagingSpaceId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleCreateCourse = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await dataService.createCourse(currentUser, {
        course_code: courseCode,
        course_name: courseName,
        semester: courseSemester,
        study_program: courseProdi,
        class_name: courseClassName,
        institution: currentUser.institution ?? null,
      });
      if (res.error) setErrorMsg(res.error);
      else {
        setShowCreateCourse(false);
        setCourseCode('');
        setCourseName('');
        await onRefresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCreateSpace = async (e: FormEvent) => {
    e.preventDefault();
    if (!createSpaceCourseId) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await dataService.createCourseSpace(currentUser, {
        course_id: createSpaceCourseId,
        invite_code: inviteCodeInput,
      });
      if (res.error) setErrorMsg(res.error);
      else {
        setCreateSpaceCourseId(null);
        setInviteCodeInput('');
        await onRefresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const managingSpace = spaces.find((s) => s.id === managingSpaceId) ?? null;

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            Mata Kuliah & Ruang Pengelolaan
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Setiap mata kuliah dapat memiliki ruang tugas yang dikelola Dosen maupun Ketua Kelas.
          </p>
        </div>

        {(currentUser.role === 'dosen' || currentUser.role === 'admin') && (
          <button
            type="button"
            onClick={() => setShowCreateCourse(true)}
            className="inline-flex items-center gap-2 rounded-full bg-lime-400 hover:bg-lime-300 text-slate-950 font-semibold text-xs sm:text-sm px-4 py-2.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Mata Kuliah</span>
          </button>
        )}
      </div>

      {errorMsg && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800">
          {errorMsg}
        </div>
      )}

      {/* Course Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {courses.map((course) => {
          const courseSpaces = spaces.filter((s) => s.course_id === course.id);
          return (
            <div
              key={course.id}
              className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col justify-between gap-5"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
                      <span className="font-mono font-semibold text-slate-800">{course.course_code}</span>
                      {course.semester && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{course.semester}</span>
                        </>
                      )}
                      {course.study_program && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{course.study_program}</span>
                        </>
                      )}
                      {course.class_name && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Kelas {course.class_name}</span>
                        </>
                      )}
                    </div>
                    <h3 className="mt-1.5 font-display text-lg font-bold text-slate-900">
                      {course.course_name}
                    </h3>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-[#0F172A] text-lime-400 flex items-center justify-center shrink-0">
                    <BookOpen className="w-5 h-5" />
                  </div>
                </div>

                <div className="mt-3 text-xs text-slate-500">
                  Pengampu: <span className="font-medium text-slate-800">{course.lecturer_name ?? 'Dosen'}</span>
                </div>
              </div>

              {/* Spaces List */}
              <div className="pt-4 border-t border-slate-200 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700">
                    Ruang Pengelolaan Tugas ({courseSpaces.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setCreateSpaceCourseId(course.id);
                      setInviteCodeInput(
                        `${course.course_code.replace(/[^a-zA-Z0-9]/g, '').toUpperCase()}-${(
                          course.class_name ?? 'KLS'
                        )
                          .replace(/\s+/g, '')
                          .toUpperCase()}`
                      );
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-900 hover:text-lime-700 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Buat Ruang Baru</span>
                  </button>
                </div>

                {courseSpaces.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Belum ada ruang tugas. Dosen atau ketua kelas dapat membuat ruang pengelolaan.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {courseSpaces.map((space) => {
                      const members = spaceMembers.filter((m) => m.space_id === space.id);
                      const canManage = dataService.canManageSpace(currentUser, space, spaceMembers, course);
                      const creator = allProfiles.find((p) => p.id === space.created_by);

                      return (
                        <div key={space.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-slate-900 truncate">
                              {space.display_name ?? `Ruang ${course.course_code}`}
                            </div>
                            <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2 mt-0.5">
                              {space.invite_code && (
                                <span className="font-mono text-slate-700">Kode: {space.invite_code}</span>
                              )}
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 tabular-nums">
                                <Users className="w-3 h-3" />
                                {members.length} anggota
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>Pembuat: {creator?.full_name ?? 'Pengelola'}</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => onOpenDrive(space.id)}
                              className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 hover:bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 cursor-pointer"
                            >
                              <FolderKanban className="w-3.5 h-3.5" />
                              <span>Folder</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setManagingSpaceId(space.id)}
                              className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white px-3 py-1.5 text-xs font-semibold cursor-pointer"
                            >
                              <Settings2 className="w-3.5 h-3.5" />
                              <span>{canManage ? 'Kelola Ruang' : 'Anggota'}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal: Create Course */}
      {showCreateCourse && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateCourse}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900">Tambah Mata Kuliah Baru</h3>
              <button
                type="button"
                onClick={() => setShowCreateCourse(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Kode Mata Kuliah</label>
                <input
                  type="text"
                  required
                  value={courseCode}
                  onChange={(e) => setCourseCode(e.target.value)}
                  placeholder="IF-408"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-mono focus:border-slate-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Semester</label>
                <input
                  type="text"
                  required
                  value={courseSemester}
                  onChange={(e) => setCourseSemester(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Nama Mata Kuliah</label>
              <input
                type="text"
                required
                value={courseName}
                onChange={(e) => setCourseName(e.target.value)}
                placeholder="Keamanan Aplikasi Web"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Program Studi</label>
                <input
                  type="text"
                  required
                  value={courseProdi}
                  onChange={(e) => setCourseProdi(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Kelas</label>
                <input
                  type="text"
                  required
                  value={courseClassName}
                  onChange={(e) => setCourseClassName(e.target.value)}
                  placeholder="TI-4A"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateCourse(false)}
                className="rounded-full px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-full bg-lime-400 hover:bg-lime-300 text-slate-950 px-5 py-2 text-xs font-semibold cursor-pointer"
              >
                {busy ? 'Menyimpan...' : 'Simpan Mata Kuliah'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Create Course Space (Dosen OR Mahasiswa / Ketua Kelas) */}
      {createSpaceCourseId && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateSpace}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-md p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900">
                Buat Ruang Mata Kuliah
              </h3>
              <button
                type="button"
                onClick={() => setCreateSpaceCourseId(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Sebagai pembuat awal ruang, Anda otomatis tercatat sebagai pembuat ruang (owner) dan dapat
              mengundang anggota serta pengelola tambahan.
            </p>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Kode Undangan Ruang
              </label>
              <input
                type="text"
                required
                value={inviteCodeInput}
                onChange={(e) => setInviteCodeInput(e.target.value)}
                placeholder="Contoh: RPL-TI4A"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-mono uppercase focus:border-slate-900 focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateSpaceCourseId(null)}
                className="rounded-full px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-full bg-lime-400 hover:bg-lime-300 text-slate-950 px-5 py-2 text-xs font-semibold cursor-pointer"
              >
                {busy ? 'Membuat...' : 'Buat Ruang'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Space Management */}
      {managingSpace && (
        <SpaceManagementModal
          space={managingSpace}
          course={courses.find((c) => c.id === managingSpace.course_id)}
          members={spaceMembers.filter((m) => m.space_id === managingSpace.id)}
          allProfiles={allProfiles}
          currentUser={currentUser}
          onClose={() => setManagingSpaceId(null)}
          onUpdated={onRefresh}
        />
      )}
    </div>
  );
}
