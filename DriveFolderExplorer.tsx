import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Folder,
  FolderPlus,
  History,
  Image as ImageIcon,
  Link as LinkIcon,
  Lock,
  LockOpen,
  Pencil,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import {
  ALL_FILE_ACCEPT,
  detectFileKind,
  FILE_KIND_LABELS,
  isSafeHttpUrl,
} from '../../lib/fileUtils';
import { formatWibDateTime, isPastWibDeadline } from '../../lib/timezone';
import { dataService } from '../../services/dataService';
import type {
  Assignment,
  Course,
  CourseSpace,
  Profile,
  SpaceMember,
  SubmissionFolder,
  SubmissionView,
  SupportedFileKind,
} from '../../types/database';

const ALL_SUPPORTED_KINDS: SupportedFileKind[] = ['pdf', 'word', 'excel', 'photo', 'video', 'link'];

interface DriveFolderExplorerProps {
  currentUser: Profile;
  courses: Course[];
  spaces: CourseSpace[];
  spaceMembers: SpaceMember[];
  assignments: Assignment[];
  folders: SubmissionFolder[];
  submissions: SubmissionView[];
  allProfiles: Profile[];
  initialAssignmentId?: string | null;
  initialSpaceId?: string | null;
  onRefresh: () => Promise<void> | void;
}

function FileKindIcon({ kind }: { kind: SupportedFileKind }) {
  switch (kind) {
    case 'pdf':
    case 'word':
      return <FileText className="w-4 h-4 text-slate-700" />;
    case 'excel':
      return <FileSpreadsheet className="w-4 h-4 text-emerald-700" />;
    case 'photo':
      return <ImageIcon className="w-4 h-4 text-amber-600" />;
    case 'video':
      return <Video className="w-4 h-4 text-indigo-600" />;
    case 'link':
      return <LinkIcon className="w-4 h-4 text-lime-700" />;
  }
}

export function DriveFolderExplorer({
  currentUser,
  courses,
  spaces,
  spaceMembers,
  assignments,
  folders,
  submissions,
  allProfiles,
  initialAssignmentId,
  initialSpaceId,
  onRefresh,
}: DriveFolderExplorerProps) {
  const initialAssignment = initialAssignmentId
    ? assignments.find((a) => a.id === initialAssignmentId) ?? null
    : null;
  const initialSpace = initialSpaceId
    ? spaces.find((s) => s.id === initialSpaceId) ?? null
    : null;

  const [selectedCourseId, setSelectedCourseId] = useState<string>(
    initialAssignment?.course_id ?? initialSpace?.course_id ?? courses[0]?.id ?? ''
  );
  const [selectedSpaceId, setSelectedSpaceId] = useState<string>(
    initialSpace?.id ??
      spaces.find((s) => s.course_id === (initialAssignment?.course_id ?? courses[0]?.id))?.id ??
      spaces[0]?.id ??
      ''
  );
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string | null>(
    initialAssignment?.id ?? null
  );
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);

  // Modals & action states
  const [showNewFolderModal, setShowNewFolderModal] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderOwnerId, setNewFolderOwnerId] = useState(currentUser.id);

  const [renamingFolder, setRenamingFolder] = useState<SubmissionFolder | null>(null);
  const [renameValue, setRenameValue] = useState('');

  const [renamingAssignment, setRenamingAssignment] = useState<Assignment | null>(null);
  const [renameAssignmentTitle, setRenameAssignmentTitle] = useState('');

  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadMode, setUploadMode] = useState<'file' | 'link'>('file');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadUrl, setUploadUrl] = useState('');
  const [uploadOwnerId, setUploadOwnerId] = useState(currentUser.id);
  const [uploadNotes, setUploadNotes] = useState('');
  const [historyTargetOwnerId, setHistoryTargetOwnerId] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const selectedCourse = courses.find((c) => c.id === selectedCourseId);
  const courseSpaces = spaces.filter((s) => s.course_id === selectedCourseId);
  const selectedSpace = spaces.find((s) => s.id === selectedSpaceId) ?? courseSpaces[0];

  const courseAssignments = useMemo(
    () =>
      assignments
        .filter((a) => a.course_id === (selectedSpace?.course_id ?? selectedCourseId))
        .sort((a, b) => a.title.localeCompare(b.title, 'id', { numeric: true })),
    [assignments, selectedSpace?.course_id, selectedCourseId]
  );

  const selectedAssignment = assignments.find((a) => a.id === selectedAssignmentId) ?? null;

  const canManageCurrentSpace = selectedSpace
    ? dataService.canManageSpace(currentUser, selectedSpace, spaceMembers, selectedCourse)
    : selectedCourse?.lecturer_id === currentUser.id || currentUser.role === 'admin';

  // Breadcrumb folder inside assignment
  const folderBreadcrumbs = useMemo(() => {
    const trail: SubmissionFolder[] = [];
    let cursorId = currentFolderId;
    while (cursorId) {
      const found = folders.find((f) => f.id === cursorId);
      if (!found) break;
      trail.unshift(found);
      cursorId = found.parent_folder_id;
    }
    return trail;
  }, [currentFolderId, folders]);

  const currentSubfolders = useMemo(() => {
    if (!selectedAssignment) return [];
    return folders.filter(
      (f) =>
        (!f.assignment_id || f.assignment_id === selectedAssignment.id) &&
        f.parent_folder_id === currentFolderId
    );
  }, [folders, selectedAssignment, currentFolderId]);

  // submissions sudah difilter tanpa field uploaded_by di level query
  const submissionsInView = useMemo(() => {
    if (!selectedAssignment) return [];
    return submissions.filter(
      (s) => s.assignment_id === selectedAssignment.id && s.folder_id === currentFolderId
    );
  }, [submissions, selectedAssignment, currentFolderId]);

  const studentMembers = useMemo(() => {
    const spaceMemberIds = new Set(
      spaceMembers.filter((m) => m.space_id === selectedSpace?.id).map((m) => m.user_id)
    );
    return allProfiles.filter(
      (p) => p.role === 'mahasiswa' && (spaceMemberIds.size === 0 || spaceMemberIds.has(p.id))
    );
  }, [allProfiles, spaceMembers, selectedSpace?.id]);

  const ownerProfileMap = useMemo(() => new Map(allProfiles.map((p) => [p.id, p])), [allProfiles]);

  const handleSelectCourse = (courseId: string) => {
    setSelectedCourseId(courseId);
    const firstSpace = spaces.find((s) => s.course_id === courseId);
    setSelectedSpaceId(firstSpace?.id ?? '');
    setSelectedAssignmentId(null);
    setCurrentFolderId(null);
    setNotice(null);
  };

  const handleSelectSpace = (spaceId: string) => {
    setSelectedSpaceId(spaceId);
    setSelectedAssignmentId(null);
    setCurrentFolderId(null);
    setNotice(null);
  };

  const handleCreateFolder = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedAssignment) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await dataService.createSubmissionFolder(currentUser, {
        assignment_id: selectedAssignment.id,
        parent_folder_id: currentFolderId,
        owner_id: newFolderOwnerId,
        name: newFolderName,
      });
      if (res.error) {
        setNotice({ type: 'err', text: res.error });
      } else {
        setShowNewFolderModal(false);
        setNewFolderName('');
        setNotice({ type: 'ok', text: 'Folder berhasil dibuat.' });
        await onRefresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRenameFolder = async (e: FormEvent) => {
    e.preventDefault();
    if (!renamingFolder) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await dataService.renameSubmissionFolder(renamingFolder.id, renameValue);
      if (res.error) {
        setNotice({ type: 'err', text: res.error });
      } else {
        setRenamingFolder(null);
        setRenameValue('');
        setNotice({ type: 'ok', text: 'Nama folder diperbarui.' });
        await onRefresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleOpenRenameAssignment = (assignment: Assignment) => {
    setRenamingAssignment(assignment);
    setRenameAssignmentTitle(assignment.title);
  };

  const submitRenameAssignmentFolder = async (e: FormEvent) => {
    e.preventDefault();
    if (!renamingAssignment || !renameAssignmentTitle.trim()) return;
    setBusy(true);
    try {
      const res = await dataService.updateAssignment(currentUser, renamingAssignment.id, {
        title: renameAssignmentTitle.trim(),
      });
      if (res.error) setNotice({ type: 'err', text: res.error });
      else {
        setRenamingAssignment(null);
        setNotice({ type: 'ok', text: 'Nama folder tugas diperbarui.' });
        await onRefresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitUpload = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedAssignment) return;
    setBusy(true);
    setNotice(null);

    try {
      let fileKind: SupportedFileKind = 'link';
      if (uploadMode === 'file') {
        if (!uploadFile) {
          setNotice({ type: 'err', text: 'Pilih berkas terlebih dahulu.' });
          setBusy(false);
          return;
        }
        const detected = detectFileKind(uploadFile.name, uploadFile.type);
        if (!detected) {
          setNotice({
            type: 'err',
            text: 'Format berkas tidak didukung. Gunakan PDF, Word, Excel, Foto, atau Video.',
          });
          setBusy(false);
          return;
        }
        fileKind = detected;
      } else {
        if (!isSafeHttpUrl(uploadUrl)) {
          setNotice({ type: 'err', text: 'Tautan harus diawali dengan https:// atau http://' });
          setBusy(false);
          return;
        }
      }

      const existingForStudent = submissions.filter(
        (s) => s.assignment_id === selectedAssignment.id && s.student_id === uploadOwnerId
      );

      const res = await dataService.submitAssignmentItem({
        currentUser,
        studentId: uploadOwnerId,
        assignment: selectedAssignment,
        folderId: currentFolderId,
        file: uploadMode === 'file' ? uploadFile ?? undefined : undefined,
        fileKind,
        externalUrl: uploadMode === 'link' ? uploadUrl : undefined,
        notes: uploadNotes,
        existingSubmissionsForStudent: existingForStudent,
      });

      if (res.error) {
        setNotice({ type: 'err', text: res.error });
      } else {
        setShowUploadModal(false);
        setUploadFile(null);
        setUploadUrl('');
        setUploadNotes('');
        const isLateNow = res.submission?.is_late;
        setNotice({
          type: 'ok',
          text: isLateNow
            ? `Pengumpulan berhasil disimpan sebagai v${res.submission?.version_number} (Status: Terlambat).`
            : `Pengumpulan berhasil disimpan sebagai v${res.submission?.version_number} (Status: Tepat Waktu).`,
        });
        await onRefresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDownload = async (submission: SubmissionView) => {
    const res = await dataService.getDownloadUrl(submission);
    if (res.error || !res.url) {
      setNotice({ type: 'err', text: res.error ?? 'Berkas tidak tersedia.' });
      return;
    }
    const anchor = document.createElement('a');
    anchor.href = res.url;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    if (!submission.external_url) {
      anchor.download = submission.file_name;
    }
    anchor.click();
  };

  const handleDelete = async (submission: SubmissionView) => {
    const isAuthorized = submission.student_id === currentUser.id || canManageCurrentSpace;
    setBusy(true);
    try {
      const res = await dataService.deleteSubmission(submission, isAuthorized);
      if (res.error) setNotice({ type: 'err', text: res.error });
      else {
        setNotice({ type: 'ok', text: 'Berkas pengumpulan dihapus.' });
        await onRefresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleToggleAssignmentAccess = async (assignment: Assignment) => {
    setBusy(true);
    try {
      const res = await dataService.updateAssignment(currentUser, assignment.id, {
        is_closed: !assignment.is_closed,
      });
      if (res.error) setNotice({ type: 'err', text: res.error });
      else {
        setNotice({
          type: 'ok',
          text: assignment.is_closed
            ? `Akses pengumpulan untuk "${assignment.title}" dibuka.`
            : `Akses pengumpulan untuk "${assignment.title}" ditutup.`,
        });
        await onRefresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const assignmentIsOpen = selectedAssignment ? !selectedAssignment.is_closed : false;
  const assignmentPastDeadline = selectedAssignment
    ? isPastWibDeadline(selectedAssignment.deadline)
    : false;

  const ownerHistoryList = useMemo(() => {
    if (!selectedAssignment || !historyTargetOwnerId) return [];
    return submissions
      .filter((s) => s.assignment_id === selectedAssignment.id && s.student_id === historyTargetOwnerId)
      .sort((a, b) => b.version_number - a.version_number);
  }, [submissions, selectedAssignment, historyTargetOwnerId]);

  return (
    <div className="space-y-5">
      {/* Course & Space Selector Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
          <div className="w-full sm:w-auto min-w-0">
            <label htmlFor="drive-course" className="block text-xs font-medium text-slate-500 mb-1">
              Mata Kuliah
            </label>
            <select
              id="drive-course"
              value={selectedCourseId}
              onChange={(e) => handleSelectCourse(e.target.value)}
              className="w-full sm:w-auto max-w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.course_code} · {c.course_name}
                </option>
              ))}
            </select>
          </div>

          <div className="w-full sm:w-auto min-w-0">
            <label htmlFor="drive-space" className="block text-xs font-medium text-slate-500 mb-1">
              Ruang Pengelolaan
            </label>
            <select
              id="drive-space"
              value={selectedSpace?.id ?? ''}
              onChange={(e) => handleSelectSpace(e.target.value)}
              className="w-full sm:w-auto max-w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
            >
              {courseSpaces.length === 0 ? (
                <option value="">Belum ada ruang</option>
              ) : (
                courseSpaces.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.display_name ?? `Ruang ${s.invite_code ?? 'Kelas'}`}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        {/* Drive Actions */}
        {selectedAssignment && (
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => {
                setNewFolderOwnerId(
                  currentUser.role === 'mahasiswa'
                    ? currentUser.id
                    : studentMembers[0]?.id ?? currentUser.id
                );
                setShowNewFolderModal(true);
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-full border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-800 cursor-pointer whitespace-nowrap flex-1 sm:flex-initial"
            >
              <FolderPlus className="w-4 h-4" />
              <span>Folder Baru</span>
            </button>

            <button
              type="button"
              disabled={!assignmentIsOpen}
              onClick={() => {
                setUploadOwnerId(
                  currentUser.role === 'mahasiswa'
                    ? currentUser.id
                    : studentMembers[0]?.id ?? currentUser.id
                );
                setShowUploadModal(true);
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-lime-400 hover:bg-lime-300 disabled:bg-slate-200 disabled:text-slate-400 text-slate-950 px-4 py-2.5 text-xs font-semibold cursor-pointer disabled:cursor-not-allowed whitespace-nowrap flex-1 sm:flex-initial"
            >
              <Upload className="w-4 h-4" />
              <span>Kumpulkan / Revisi</span>
            </button>
          </div>
        )}
      </div>

      {notice && (
        <div
          className={`rounded-xl px-4 py-3 text-sm border flex items-start gap-2.5 ${
            notice.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {notice.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Drive Breadcrumb + Main Folder Viewport */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {/* Drive Breadcrumb Bar */}
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
          <nav className="flex flex-wrap items-center gap-1.5 text-sm" aria-label="Navigasi folder">
            <button
              type="button"
              onClick={() => {
                setSelectedAssignmentId(null);
                setCurrentFolderId(null);
              }}
              className={`font-medium hover:text-slate-900 cursor-pointer ${
                !selectedAssignment ? 'text-slate-900 font-semibold' : 'text-slate-500'
              }`}
            >
              {selectedSpace?.display_name ?? selectedCourse?.course_name ?? 'Drive Tugas'}
            </button>

            {selectedAssignment && (
              <>
                <ChevronRight className="w-4 h-4 text-slate-400" />
                <button
                  type="button"
                  onClick={() => setCurrentFolderId(null)}
                  className={`font-medium hover:text-slate-900 cursor-pointer truncate max-w-[220px] ${
                    !currentFolderId ? 'text-slate-900 font-semibold' : 'text-slate-500'
                  }`}
                >
                  {selectedAssignment.title}
                </button>
              </>
            )}

            {folderBreadcrumbs.map((folder, index) => (
              <span key={folder.id} className="inline-flex items-center gap-1.5">
                <ChevronRight className="w-4 h-4 text-slate-400" />
                <button
                  type="button"
                  onClick={() => setCurrentFolderId(folder.id)}
                  className={`font-medium hover:text-slate-900 cursor-pointer ${
                    index === folderBreadcrumbs.length - 1
                      ? 'text-slate-900 font-semibold'
                      : 'text-slate-500'
                  }`}
                >
                  {folder.name}
                </button>
              </span>
            ))}
          </nav>

          {selectedAssignment && (
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1.5 text-slate-600 tabular-nums">
                <Clock className="w-3.5 h-3.5 text-slate-500" />
                <span>Tenggat: {formatWibDateTime(selectedAssignment.deadline)}</span>
              </span>
              <span
                className={`inline-flex items-center gap-1 font-semibold ${
                  assignmentIsOpen ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {assignmentIsOpen ? <LockOpen className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                <span>{assignmentIsOpen ? 'Akses Terbuka' : 'Akses Ditutup'}</span>
              </span>
              {assignmentPastDeadline && assignmentIsOpen && (
                <span className="font-semibold text-amber-700">
                  Melewati Tenggat (Pengumpulan Ditandai Terlambat)
                </span>
              )}
            </div>
          )}
        </div>

        {/* Level 1: Assignment Folders */}
        {!selectedAssignment ? (
          <div className="p-5">
            {courseAssignments.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-500">
                Belum ada folder tugas di mata kuliah ini.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {courseAssignments.map((assign) => {
                  const isOpen = !assign.is_closed;
                  const pastDeadline = isPastWibDeadline(assign.deadline);
                  const totalFiles = submissions.filter((s) => s.assignment_id === assign.id).length;

                  return (
                    <div
                      key={assign.id}
                      className="rounded-2xl border border-slate-200 bg-white hover:border-slate-400 transition-colors p-4 flex flex-col justify-between gap-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedAssignmentId(assign.id);
                            setCurrentFolderId(null);
                          }}
                          className="flex items-start gap-3 text-left min-w-0 flex-1 cursor-pointer"
                        >
                          <div className="w-10 h-10 rounded-xl bg-[#0F172A] text-lime-400 flex items-center justify-center shrink-0">
                            <Folder className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-display text-sm font-bold text-slate-900 line-clamp-2">
                              {assign.title}
                            </div>
                            {assign.description && (
                              <div className="text-xs text-slate-600 line-clamp-2 mt-0.5">
                                {assign.description}
                              </div>
                            )}
                          </div>
                        </button>

                        {canManageCurrentSpace && (
                          <button
                            type="button"
                            onClick={() => handleOpenRenameAssignment(assign)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                            title="Ubah judul folder tugas"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="pt-3 border-t border-slate-100 space-y-2">
                        <div className="flex items-center justify-between text-xs text-slate-500 tabular-nums">
                          <span>{formatWibDateTime(assign.deadline)}</span>
                          <span>{totalFiles} berkas</span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`text-xs font-semibold inline-flex items-center gap-1 ${
                              !isOpen
                                ? 'text-red-700'
                                : pastDeadline
                                ? 'text-amber-700'
                                : 'text-emerald-700'
                            }`}
                          >
                            {!isOpen
                              ? 'Akses Ditutup'
                              : pastDeadline
                              ? 'Terbuka · Lewat Tenggat'
                              : 'Akses Terbuka'}
                          </span>
                          <div className="flex items-center gap-2">
                            {canManageCurrentSpace && (
                              <button
                                type="button"
                                onClick={() => handleToggleAssignmentAccess(assign)}
                                className="text-xs font-medium text-slate-600 hover:text-slate-900 underline underline-offset-2 cursor-pointer"
                              >
                                {isOpen ? 'Tutup' : 'Buka'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedAssignmentId(assign.id);
                                setCurrentFolderId(null);
                              }}
                              className="text-xs font-semibold text-slate-900 hover:text-lime-700 cursor-pointer"
                            >
                              Buka Folder →
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          /* Level 2+: Inside Assignment Folder (Subfolders + Submission Files) */
          <div className="p-5 space-y-6">
            {/* Assignment Overview Strip */}
            <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 max-w-2xl">
                <h3 className="font-display text-sm font-bold text-slate-900">
                  {selectedAssignment.title}
                </h3>
                {selectedAssignment.description && (
                  <p className="text-xs text-slate-600 mt-0.5">{selectedAssignment.description}</p>
                )}
                <div className="mt-1.5 text-xs text-slate-500">
                  Format didukung:{' '}
                  <span className="font-medium text-slate-700">
                    {ALL_SUPPORTED_KINDS.map((t) => FILE_KIND_LABELS[t]).join(' · ')}
                  </span>
                </div>
              </div>
              {canManageCurrentSpace && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleToggleAssignmentAccess(selectedAssignment)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                    assignmentIsOpen
                      ? 'bg-red-50 text-red-700 border border-red-200 hover:bg-red-100'
                      : 'bg-lime-400 text-slate-950 hover:bg-lime-300'
                  }`}
                >
                  {assignmentIsOpen ? 'Tutup Akses Pengumpulan' : 'Buka Akses Pengumpulan'}
                </button>
              )}
            </div>

            {/* Subfolders Grid */}
            <div>
              <h4 className="text-xs font-semibold text-slate-500 mb-2.5">
                Folder ({currentSubfolders.length})
              </h4>
              {currentSubfolders.length === 0 ? (
                <p className="text-xs text-slate-400">
                  Belum ada subfolder di direktori ini. Klik &ldquo;Folder Baru&rdquo; untuk membuat folder atau
                  subfolder.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {currentSubfolders.map((folder) => {
                    const canRename = folder.owner_id === currentUser.id || canManageCurrentSpace;
                    return (
                      <div
                        key={folder.id}
                        className="rounded-xl border border-slate-200 bg-white hover:border-slate-400 px-3.5 py-3 flex items-center justify-between gap-2 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => setCurrentFolderId(folder.id)}
                          className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <Folder className="w-5 h-5 text-slate-700 shrink-0" />
                          <span className="text-sm font-medium text-slate-900 truncate">
                            {folder.name}
                          </span>
                        </button>
                        {canRename && (
                          <button
                            type="button"
                            onClick={() => {
                              setRenamingFolder(folder);
                              setRenameValue(folder.name);
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                            title="Ubah nama folder"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Submission Files Table */}
            <div>
              <h4 className="text-xs font-semibold text-slate-500 mb-2.5">
                Berkas & Tautan Terkumpul ({submissionsInView.length})
              </h4>
              {submissionsInView.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 py-10 text-center text-sm text-slate-500">
                  Belum ada pengumpulan di folder ini.
                </div>
              ) : (
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                        <th className="py-2.5 px-4">Nama Berkas / Tautan</th>
                        <th className="py-2.5 px-4">Pemilik Pengumpulan</th>
                        <th className="py-2.5 px-4">Versi</th>
                        <th className="py-2.5 px-4">Waktu Unggah (WIB)</th>
                        <th className="py-2.5 px-4">Status Awal / Kini</th>
                        <th className="py-2.5 px-4 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-sm">
                      {submissionsInView.map((sub) => {
                        const owner = ownerProfileMap.get(sub.student_id);
                        const canDelete = sub.student_id === currentUser.id || canManageCurrentSpace;

                        return (
                          <tr key={sub.id} className="hover:bg-slate-50/70">
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2.5">
                                <FileKindIcon kind={sub.file_kind} />
                                <div className="min-w-0">
                                  <div className="font-medium text-slate-900 truncate max-w-[240px]">
                                    {sub.file_name}
                                  </div>
                                  <div className="text-xs text-slate-500">
                                    {FILE_KIND_LABELS[sub.file_kind]}
                                    {sub.answer_text ? ` · ${sub.answer_text}` : ''}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              {/* Hanya tampilkan pemilik pengumpulan (student_id), JANGAN tampilkan uploaded_by */}
                              <div className="font-medium text-slate-900">
                                {owner?.full_name ?? 'Mahasiswa'}
                              </div>
                              <div className="text-xs font-mono text-slate-500">
                                {owner?.student_id ?? ''}
                              </div>
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-slate-700 tabular-nums">
                              v{sub.version_number}
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                              {formatWibDateTime(sub.submitted_at)}
                            </td>
                            <td className="py-3 px-4">
                              <div className="text-xs space-y-0.5">
                                <div
                                  className={`font-semibold ${
                                    sub.initial_is_late ? 'text-amber-700' : 'text-emerald-700'
                                  }`}
                                >
                                  Awal: {sub.initial_is_late ? 'Terlambat' : 'Tepat Waktu'}
                                </div>
                                {sub.version_number > 1 && (
                                  <div className="text-slate-500">
                                    Revisi: {sub.is_late ? 'Lewat Tenggat' : 'Tepat Waktu'}
                                  </div>
                                )}
                              </div>
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => setHistoryTargetOwnerId(sub.student_id)}
                                  className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                                  title="Lihat riwayat versi"
                                  aria-label="Lihat riwayat versi"
                                >
                                  <History className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDownload(sub)}
                                  className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                                  title={sub.external_url ? 'Buka tautan' : 'Unduh berkas'}
                                  aria-label={sub.external_url ? 'Buka tautan' : 'Unduh berkas'}
                                >
                                  {sub.external_url ? (
                                    <ExternalLink className="w-4 h-4" />
                                  ) : (
                                    <Download className="w-4 h-4" />
                                  )}
                                </button>
                                {canDelete && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => handleDelete(sub)}
                                    className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                                    title="Hapus berkas"
                                    aria-label="Hapus berkas"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                )}
                              </div>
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
        )}
      </div>

      {/* Modal: New Folder */}
      {showNewFolderModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateFolder}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-md p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900">Buat Folder Baru</h3>
              <button
                type="button"
                onClick={() => setShowNewFolderModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Nama Folder</label>
              <input
                type="text"
                required
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="Contoh: Lampiran Bab 2 atau 2304110042 - Nama"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>
            {studentMembers.length > 0 && (
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Pemilik Folder (Mahasiswa)
                </label>
                <select
                  value={newFolderOwnerId}
                  onChange={(e) => setNewFolderOwnerId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:border-slate-900 focus:outline-none"
                >
                  {studentMembers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.full_name} {m.student_id ? `(${m.student_id})` : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewFolderModal(false)}
                className="rounded-full px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-full bg-lime-400 hover:bg-lime-300 text-slate-950 px-5 py-2 text-xs font-semibold cursor-pointer"
              >
                {busy ? 'Menyimpan...' : 'Buat Folder'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Rename Subfolder */}
      {renamingFolder && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleRenameFolder}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-md p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900">Ubah Nama Folder</h3>
              <button
                type="button"
                onClick={() => setRenamingFolder(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Nama Baru</label>
              <input
                type="text"
                required
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRenamingFolder(null)}
                className="rounded-full px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-full bg-lime-400 hover:bg-lime-300 text-slate-950 px-5 py-2 text-xs font-semibold cursor-pointer"
              >
                Simpan Nama
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Rename Assignment Title */}
      {renamingAssignment && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={submitRenameAssignmentFolder}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-md p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900">
                Ubah Judul Folder Tugas
              </h3>
              <button
                type="button"
                onClick={() => setRenamingAssignment(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Judul Folder (contoh: Tugas 1 — SRS)
              </label>
              <input
                type="text"
                required
                value={renameAssignmentTitle}
                onChange={(e) => setRenameAssignmentTitle(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRenamingAssignment(null)}
                className="rounded-full px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-full bg-lime-400 hover:bg-lime-300 text-slate-950 px-5 py-2 text-xs font-semibold cursor-pointer"
              >
                Simpan Perubahan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Upload Submission / Assisted Upload / Revision */}
      {showUploadModal && selectedAssignment && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitUpload}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <div className="min-w-0 pr-3">
                <h3 className="font-display text-base font-bold text-slate-900">
                  Unggah Pengumpulan / Revisi
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 truncate">{selectedAssignment.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowUploadModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {assignmentPastDeadline && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-800">
                Waktu saat ini telah melewati tenggat ({formatWibDateTime(selectedAssignment.deadline)}).
                Pengumpulan tetap dapat dilakukan karena akses masih terbuka, dan akan ditandai{' '}
                <strong>Terlambat</strong>.
              </div>
            )}

            {/* Capsule toggle: File vs Link */}
            <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-full">
              <button
                type="button"
                onClick={() => setUploadMode('file')}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-full transition-colors cursor-pointer ${
                  uploadMode === 'file' ? 'bg-[#0F172A] text-white' : 'text-slate-600'
                }`}
              >
                Unggah Berkas
              </button>
              <button
                type="button"
                onClick={() => setUploadMode('link')}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-full transition-colors cursor-pointer ${
                  uploadMode === 'link' ? 'bg-[#0F172A] text-white' : 'text-slate-600'
                }`}
              >
                Kirim Tautan
              </button>
            </div>

            {/* Owner selection */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Pemilik Pengumpulan (Mahasiswa)
              </label>
              <select
                value={uploadOwnerId}
                onChange={(e) => setUploadOwnerId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
              >
                {studentMembers.length === 0 ? (
                  <option value={currentUser.id}>{currentUser.full_name}</option>
                ) : (
                  studentMembers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.full_name} {m.student_id ? `(${m.student_id})` : ''}
                      {m.id === currentUser.id ? ' — Akun Saya' : ' — Bantu Unggah'}
                    </option>
                  ))
                )}
              </select>
              <p className="mt-1 text-xs text-slate-500">
                Jika Anda membantu mengunggah untuk rekan mahasiswa, sistem hanya menampilkan nama pemilik
                pengumpulan kepada pengguna umum.
              </p>
            </div>

            {uploadMode === 'file' ? (
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Pilih Berkas (PDF, Word, Excel, Foto, Video)
                </label>
                <input
                  type="file"
                  accept={ALL_FILE_ACCEPT}
                  required
                  onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm file:mr-3 file:rounded-full file:border-0 file:bg-slate-900 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-white cursor-pointer"
                />
              </div>
            ) : (
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Tautan Tugas (URL)
                </label>
                <input
                  type="url"
                  required
                  value={uploadUrl}
                  onChange={(e) => setUploadUrl(e.target.value)}
                  placeholder="https://drive.google.com/... atau https://github.com/..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Catatan / Jawaban Singkat (Opsional)
              </label>
              <textarea
                rows={2}
                value={uploadNotes}
                onChange={(e) => setUploadNotes(e.target.value)}
                placeholder="Contoh: Revisi perbaikan lampiran diagram alur"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowUploadModal(false)}
                className="rounded-full px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-full bg-lime-400 hover:bg-lime-300 text-slate-950 px-5 py-2 text-xs font-semibold cursor-pointer"
              >
                {busy ? 'Mengunggah...' : 'Simpan Pengumpulan'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Version History */}
      {historyTargetOwnerId && selectedAssignment && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-xl p-6 space-y-4 shadow-xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div className="min-w-0 pr-3">
                <h3 className="font-display text-base font-bold text-slate-900">
                  Riwayat Revisi Pengumpulan
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 truncate">
                  {ownerProfileMap.get(historyTargetOwnerId)?.full_name ?? 'Mahasiswa'} ·{' '}
                  {selectedAssignment.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryTargetOwnerId(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs text-slate-600">
              Setiap revisi tercatat sebagai baris versi baru tanpa menghapus riwayat sebelumnya maupun
              mengubah status ketepatan waktu pengumpulan awal.
            </div>

            <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
              {ownerHistoryList.map((item) => (
                <div key={item.id} className="p-4 flex items-start justify-between gap-3 bg-white">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                      <span className="font-mono text-xs bg-slate-100 px-2 py-0.5 rounded-md">
                        v{item.version_number}
                      </span>
                      <span className="truncate">{item.file_name}</span>
                    </div>
                    <div className="mt-1 text-xs text-slate-500 tabular-nums">
                      Diunggah: {formatWibDateTime(item.submitted_at)}
                    </div>
                    {item.answer_text && <p className="mt-1 text-xs text-slate-700">{item.answer_text}</p>}
                    <div className="mt-1.5 text-xs font-medium">
                      <span className={item.initial_is_late ? 'text-amber-700' : 'text-emerald-700'}>
                        Status Awal: {item.initial_is_late ? 'Terlambat' : 'Tepat Waktu'}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDownload(item)}
                    className="rounded-full border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 shrink-0 cursor-pointer"
                  >
                    Unduh
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
