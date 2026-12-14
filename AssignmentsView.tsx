import { useMemo, useState, type FormEvent } from 'react';
import { Clock, FolderOpen, Lock, LockOpen, Plus, Search, X } from 'lucide-react';
import { FILE_KIND_LABELS } from '../../lib/fileUtils';
import {
  formatWibDateTime,
  fromWibInputToIso,
  isPastWibDeadline,
  toWibInputValue,
} from '../../lib/timezone';
import { dataService } from '../../services/dataService';
import type {
  Assignment,
  Course,
  CourseSpace,
  Profile,
  SpaceMember,
  SupportedFileKind,
} from '../../types/database';

type FilterTab = 'semua' | 'terbuka' | 'ditutup' | 'lewat_tenggat';

const ALL_FILE_KINDS: SupportedFileKind[] = ['pdf', 'word', 'excel', 'photo', 'video', 'link'];

interface AssignmentsViewProps {
  currentUser: Profile;
  courses: Course[];
  spaces: CourseSpace[];
  spaceMembers: SpaceMember[];
  assignments: Assignment[];
  onRefresh: () => Promise<void> | void;
  onOpenAssignmentFolder: (assignmentId: string) => void;
}

export function AssignmentsView({
  currentUser,
  courses,
  spaces,
  spaceMembers,
  assignments,
  onRefresh,
  onOpenAssignmentFolder,
}: AssignmentsViewProps) {
  const [filterTab, setFilterTab] = useState<FilterTab>('semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);

  const courseMap = useMemo(() => new Map(courses.map((c) => [c.id, c])), [courses]);
  const spaceByCourseId = useMemo(() => new Map(spaces.map((s) => [s.course_id, s])), [spaces]);

  // Courses/spaces manageable by current user
  const manageableCourses = useMemo(
    () =>
      courses.filter((course) => {
        if (currentUser.role === 'admin' || course.lecturer_id === currentUser.id) return true;
        const relatedSpaces = spaces.filter((sp) => sp.course_id === course.id);
        return relatedSpaces.some((sp) =>
          dataService.canManageSpace(currentUser, sp, spaceMembers, course)
        );
      }),
    [courses, spaces, currentUser, spaceMembers]
  );

  const [formCourseId, setFormCourseId] = useState(manageableCourses[0]?.id ?? courses[0]?.id ?? '');
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formDeadlineWib, setFormDeadlineWib] = useState(() =>
    toWibInputValue(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString())
  );
  const [formIsOpen, setFormIsOpen] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const filteredAssignments = useMemo(() => {
    return assignments.filter((a) => {
      const isOpen = !a.is_closed;
      const past = isPastWibDeadline(a.deadline);

      if (filterTab === 'terbuka' && !isOpen) return false;
      if (filterTab === 'ditutup' && isOpen) return false;
      if (filterTab === 'lewat_tenggat' && !past) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const courseName = courseMap.get(a.course_id)?.course_name.toLowerCase() ?? '';
        return (
          a.title.toLowerCase().includes(q) ||
          (a.description?.toLowerCase().includes(q) ?? false) ||
          courseName.includes(q)
        );
      }
      return true;
    });
  }, [assignments, filterTab, searchQuery, courseMap]);

  const handleCreateAssignment = async (e: FormEvent) => {
    e.preventDefault();
    const targetCourse = courseMap.get(formCourseId);
    if (!targetCourse) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await dataService.createAssignment(currentUser, {
        course_id: targetCourse.id,
        lecturer_id: targetCourse.lecturer_id,
        title: formTitle.trim(),
        description: formDescription.trim(),
        deadline: fromWibInputToIso(formDeadlineWib),
        is_closed: !formIsOpen,
      });
      if (res.error) setErrorMsg(res.error);
      else {
        setShowCreateModal(false);
        setFormTitle('');
        setFormDescription('');
        await onRefresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleToggleAccess = async (assign: Assignment) => {
    setBusy(true);
    try {
      await dataService.updateAssignment(currentUser, assign.id, {
        is_closed: !assign.is_closed,
      });
      await onRefresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar: Capsule Filters + Search + Create CTA */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-200/70 rounded-full">
          {(
            [
              { id: 'semua', label: 'Semua' },
              { id: 'terbuka', label: 'Terbuka' },
              { id: 'ditutup', label: 'Ditutup' },
              { id: 'lewat_tenggat', label: 'Lewat Tenggat' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterTab(tab.id)}
              className={`px-4 py-1.5 text-xs font-semibold rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                filterTab === tab.id
                  ? 'bg-[#0F172A] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari judul tugas atau mata kuliah..."
              className="w-full rounded-full border border-slate-300 bg-white pl-9 pr-4 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
            />
          </div>

          {manageableCourses.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setFormCourseId(manageableCourses[0].id);
                setShowCreateModal(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-lime-400 hover:bg-lime-300 text-slate-950 font-semibold text-xs px-4 py-2 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Buat Tugas</span>
            </button>
          )}
        </div>
      </div>

      {/* Assignments List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredAssignments.length === 0 ? (
          <div className="md:col-span-2 bg-white rounded-2xl border border-slate-200 py-14 text-center text-sm text-slate-500">
            Tidak ada tugas yang cocok dengan filter saat ini.
          </div>
        ) : (
          filteredAssignments.map((assign) => {
            const course = courseMap.get(assign.course_id);
            const space = spaceByCourseId.get(assign.course_id);
            const isOpen = !assign.is_closed;
            const past = isPastWibDeadline(assign.deadline);
            const canManage =
              currentUser.role === 'admin' ||
              course?.lecturer_id === currentUser.id ||
              (space ? dataService.canManageSpace(currentUser, space, spaceMembers, course) : false);

            return (
              <article
                key={assign.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="truncate">
                      {course?.course_code} · {course?.course_name}
                      {course?.class_name ? ` · ${course.class_name}` : ''}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 font-semibold shrink-0 ${
                        !isOpen ? 'text-red-700' : past ? 'text-amber-700' : 'text-emerald-700'
                      }`}
                    >
                      {isOpen ? <LockOpen className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                      <span>{!isOpen ? 'Ditutup' : past ? 'Lewat Tenggat' : 'Terbuka'}</span>
                    </span>
                  </div>

                  <h3 className="mt-2 font-display text-base font-bold text-slate-900">
                    {assign.title}
                  </h3>
                  {assign.description && (
                    <p className="mt-1.5 text-sm text-slate-600 line-clamp-2">{assign.description}</p>
                  )}

                  <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      <Clock className="w-3.5 h-3.5" />
                      <span>Tenggat: {formatWibDateTime(assign.deadline)}</span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Format: {ALL_FILE_KINDS.map((t) => FILE_KIND_LABELS[t]).join(', ')}
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  {canManage ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleToggleAccess(assign)}
                      className="text-xs font-semibold text-slate-700 hover:text-slate-950 underline underline-offset-2 cursor-pointer"
                    >
                      {isOpen ? 'Tutup Akses Pengumpulan' : 'Buka Akses Pengumpulan'}
                    </button>
                  ) : (
                    <span className="text-xs text-slate-400">
                      {isOpen ? 'Dapat mengumpulkan berkas' : 'Pengumpulan ditutup sementara'}
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => onOpenAssignmentFolder(assign.id)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#0F172A] hover:bg-slate-800 text-white px-4 py-1.5 text-xs font-semibold cursor-pointer"
                  >
                    <FolderOpen className="w-3.5 h-3.5 text-lime-400" />
                    <span>Buka Folder Tugas</span>
                  </button>
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Modal: Create Assignment */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateAssignment}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900">
                Buat Folder Tugas Baru
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {errorMsg && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-800">
                {errorMsg}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Mata Kuliah</label>
              <select
                value={formCourseId}
                onChange={(e) => setFormCourseId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
              >
                {manageableCourses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.course_code} · {c.course_name} {c.class_name ? `(${c.class_name})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Judul / Nama Folder Tugas
              </label>
              <input
                type="text"
                required
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="Contoh: Tugas 4 — Perancangan Basis Data Relasional"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Instruksi Tugas</label>
              <textarea
                rows={3}
                required
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                placeholder="Jelaskan format dan ketentuan pengerjaan..."
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Tenggat Waktu (WIB · Asia/Jakarta)
              </label>
              <input
                type="datetime-local"
                required
                value={formDeadlineWib}
                onChange={(e) => setFormDeadlineWib(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-mono focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs text-slate-600">
              Format yang didukung: PDF, Word, Excel, Foto, Video, dan Tautan.
            </div>

            <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={formIsOpen}
                onChange={(e) => setFormIsOpen(e.target.checked)}
                className="rounded border-slate-300 text-slate-900"
              />
              <span>Langsung buka akses pengumpulan</span>
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="rounded-full px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-full bg-lime-400 hover:bg-lime-300 text-slate-950 px-5 py-2 text-xs font-semibold cursor-pointer"
              >
                {busy ? 'Menyimpan...' : 'Simpan Tugas'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
