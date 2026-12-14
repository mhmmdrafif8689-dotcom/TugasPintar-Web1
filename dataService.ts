import {
  INITIAL_PREVIEW_STATE,
  type PreviewSeedDatabase,
  type WorkspaceSnapshot,
} from '../data/previewData';
import { detectFileKind, isSafeHttpUrl, sanitizeFileName } from '../lib/fileUtils';
import { isSupabaseConfigured, SUBMISSION_BUCKET, supabase } from '../lib/supabase';
import { isPastWibDeadline } from '../lib/timezone';
import type {
  Assignment,
  Course,
  CourseSpace,
  GlobalRole,
  Institution,
  Profile,
  SpaceMember,
  SpaceMemberRole,
  SubmissionFolder,
  SubmissionRecord,
  SubmissionView,
  SupportedFileKind,
} from '../types/database';

export const PROFILE_SELECT_COLUMNS =
  'id, full_name, email, role, student_id, institution, study_program, class_name, lecturer_id';

export const COURSE_SELECT_COLUMNS =
  'id, course_name, course_code, lecturer_id, institution, study_program, class_name, semester';

export const SPACE_SELECT_COLUMNS = 'id, course_id, created_by, invite_code';

export const SPACE_MEMBER_SELECT_COLUMNS = 'id, space_id, user_id, added_by, joined_at, member_role';

export const ASSIGNMENT_SELECT_COLUMNS =
  'id, course_id, lecturer_id, created_by, title, description, deadline, is_closed, closed_at, closed_by';

/**
 * Sengaja TIDAK menyertakan `uploaded_by` pada SELECT agar identitas pengunggah pembantu
 * tidak pernah dikirim ke tampilan pengguna umum.
 */
export const SUBMISSION_PUBLIC_SELECT_COLUMNS =
  'id, assignment_id, student_id, file_url, answer_text, submitted_at, status';

export interface StudentRegisterInput {
  fullName: string;
  studentId: string;
  studyProgram: string;
  className: string;
  institution?: string;
  email: string;
  password: string;
}

export interface LecturerRegisterInput {
  fullName: string;
  email: string;
  institution: string;
  lecturerId?: string;
  password: string;
}

function parseFileMetaFromUrl(fileUrl: string | null): {
  file_name: string;
  file_kind: SupportedFileKind;
  storage_path: string | null;
  external_url: string | null;
} {
  if (!fileUrl) {
    return {
      file_name: 'berkas',
      file_kind: 'pdf',
      storage_path: null,
      external_url: null,
    };
  }

  if (isSafeHttpUrl(fileUrl)) {
    try {
      const parsed = new URL(fileUrl);
      return {
        file_name: `${parsed.hostname} (Tautan)`,
        file_kind: 'link',
        storage_path: null,
        external_url: fileUrl,
      };
    } catch {
      return {
        file_name: fileUrl,
        file_kind: 'link',
        storage_path: null,
        external_url: fileUrl,
      };
    }
  }

  // Storage path inside bucket: ".../v1_1700000_NamaBerkas.pdf"
  const lastSegment = fileUrl.split('/').pop() ?? fileUrl;
  const cleanedName = lastSegment.replace(/^v\d+_(?:\d+_)?/, '') || lastSegment;
  const detected = detectFileKind(cleanedName) ?? 'pdf';

  return {
    file_name: cleanedName,
    file_kind: detected,
    storage_path: fileUrl,
    external_url: null,
  };
}

function mapDefensiveFolder(raw: Record<string, unknown>): SubmissionFolder {
  const nameVal = raw.name ?? raw.folder_name ?? raw.title ?? 'Folder';
  const parentVal = raw.parent_folder_id ?? raw.parent_id ?? null;
  const ownerVal = raw.owner_id ?? raw.student_id ?? raw.user_id ?? raw.created_by ?? '';
  const assignVal = raw.assignment_id ?? raw.task_id ?? null;

  return {
    id: String(raw.id ?? ''),
    assignment_id: typeof assignVal === 'string' ? assignVal : null,
    parent_folder_id: typeof parentVal === 'string' ? parentVal : null,
    owner_id: typeof ownerVal === 'string' ? ownerVal : '',
    name: String(nameVal),
    raw,
  };
}

class TugasPintarService {
  private previewState: PreviewSeedDatabase = structuredClone(INITIAL_PREVIEW_STATE);
  private previewBlobUrls = new Map<string, string>();
  private previewSubmissionFolderMap = new Map<string, string | null>([
    ['sub-1', 'folder-1'],
    ['sub-2', 'folder-1'],
    ['sub-3', 'folder-3'],
    ['sub-4', null],
  ]);
  private detectedFolderColumns = new Set<string>();

  getMode(): 'supabase' | 'preview' {
    return isSupabaseConfigured ? 'supabase' : 'preview';
  }

  // =========================================================================
  // ENRICHMENT HELPERS
  // =========================================================================

  private enrichSubmissions(
    rawSubmissions: SubmissionRecord[],
    assignments: Assignment[]
  ): SubmissionView[] {
    const assignmentMap = new Map(assignments.map((a) => [a.id, a]));

    // Group by (assignment_id + student_id) sorted ascending by submitted_at
    const groups = new Map<string, SubmissionRecord[]>();
    for (const sub of rawSubmissions) {
      const key = `${sub.assignment_id}::${sub.student_id}`;
      const list = groups.get(key) ?? [];
      list.push(sub);
      groups.set(key, list);
    }

    const enriched: SubmissionView[] = [];
    for (const list of groups.values()) {
      const asc = [...list].sort(
        (a, b) => new Date(a.submitted_at).getTime() - new Date(b.submitted_at).getTime()
      );
      const first = asc[0];
      const assignFirst = assignmentMap.get(first.assignment_id);
      const initialIsLate =
        first.status === 'terlambat' ||
        (assignFirst ? isPastWibDeadline(assignFirst.deadline, first.submitted_at) : false);

      asc.forEach((item, index) => {
        const assign = assignmentMap.get(item.assignment_id);
        const itemIsLate =
          item.status === 'terlambat' ||
          (assign ? isPastWibDeadline(assign.deadline, item.submitted_at) : false);
        const meta = parseFileMetaFromUrl(item.file_url);

        enriched.push({
          id: item.id,
          assignment_id: item.assignment_id,
          student_id: item.student_id,
          file_url: item.file_url,
          answer_text: item.answer_text ?? null,
          submitted_at: item.submitted_at,
          status: item.status ?? (itemIsLate ? 'terlambat' : 'tepat_waktu'),
          folder_id: this.previewSubmissionFolderMap.get(item.id) ?? null,
          file_name: meta.file_name,
          file_kind: meta.file_kind,
          storage_path: meta.storage_path,
          external_url: meta.external_url,
          version_number: index + 1,
          initial_submitted_at: first.submitted_at,
          initial_is_late: initialIsLate,
          is_late: itemIsLate,
        });
      });
    }

    return enriched.sort(
      (a, b) => new Date(b.submitted_at).getTime() - new Date(a.submitted_at).getTime()
    );
  }

  private buildSnapshot(seed: PreviewSeedDatabase): WorkspaceSnapshot {
    const profileMap = new Map(seed.profiles.map((p) => [p.id, p]));
    const courses = seed.courses.map((c) => ({
      ...c,
      lecturer_name: c.lecturer_name ?? profileMap.get(c.lecturer_id)?.full_name ?? 'Dosen Pengampu',
    }));
    const courseMap = new Map(courses.map((c) => [c.id, c]));

    const courseSpaces: CourseSpace[] = seed.courseSpaces.map((sp) => {
      const course = courseMap.get(sp.course_id);
      const courseAssignments = seed.assignments.filter((a) => a.course_id === sp.course_id);
      const hasOpenAssignment =
        courseAssignments.length === 0 || courseAssignments.some((a) => !a.is_closed);

      return {
        ...sp,
        display_name: course
          ? `Ruang ${course.course_code}${course.class_name ? ` (${course.class_name})` : ''}`
          : `Ruang ${sp.invite_code ?? 'Kelas'}`,
        class_label: course?.class_name ?? sp.invite_code ?? 'Kelas',
        is_submission_open: hasOpenAssignment,
      };
    });

    const spaceMembers: SpaceMember[] = seed.spaceMembers.map((m) => ({
      ...m,
      profile: profileMap.get(m.user_id),
    }));

    return {
      profiles: seed.profiles,
      institutions: seed.institutions,
      courses,
      courseSpaces,
      spaceMembers,
      assignments: seed.assignments,
      submissionFolders: seed.submissionFolders,
      submissions: this.enrichSubmissions(seed.submissions, seed.assignments),
    };
  }

  // =========================================================================
  // AUTHENTICATION
  // =========================================================================

  async getCurrentProfile(): Promise<Profile | null> {
    if (!supabase) return null;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;

    const { data, error } = await supabase
      .from('profiles')
      .select(PROFILE_SELECT_COLUMNS)
      .eq('id', user.id)
      .single();

    if (error || !data) {
      return {
        id: user.id,
        email: user.email ?? '',
        full_name: (user.user_metadata?.full_name as string) ?? user.email ?? 'Pengguna',
        role: (user.user_metadata?.role as GlobalRole) ?? 'mahasiswa',
        student_id: (user.user_metadata?.student_id as string) ?? null,
        lecturer_id: (user.user_metadata?.lecturer_id as string) ?? null,
        study_program: (user.user_metadata?.study_program as string) ?? null,
        class_name: (user.user_metadata?.class_name as string) ?? null,
        institution: (user.user_metadata?.institution as string) ?? null,
      };
    }
    return data as Profile;
  }

  async signIn(email: string, password: string): Promise<{ profile: Profile | null; error?: string }> {
    if (!supabase) {
      return {
        profile: null,
        error: 'Supabase belum dikonfigurasi pada environment variables. Gunakan Mode Pratinjau Lokal untuk mencoba.',
      };
    }
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error || !data.user) {
      return { profile: null, error: error?.message ?? 'Gagal masuk ke akun.' };
    }
    const profile = await this.getCurrentProfile();
    return { profile };
  }

  async registerStudent(input: StudentRegisterInput): Promise<{ needsEmailConfirm: boolean; profile?: Profile; error?: string }> {
    if (!supabase) {
      return {
        needsEmailConfirm: false,
        error: 'Supabase belum terhubung. Tambahkan VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY terlebih dahulu.',
      };
    }

    const { data, error } = await supabase.auth.signUp({
      email: input.email.trim(),
      password: input.password,
      options: {
        data: {
          role: 'mahasiswa',
          full_name: input.fullName.trim(),
          student_id: input.studentId.trim(),
          study_program: input.studyProgram.trim(),
          class_name: input.className.trim(),
          institution: input.institution?.trim() || null,
        },
      },
    });

    if (error) return { needsEmailConfirm: false, error: error.message };
    if (!data.user) return { needsEmailConfirm: false, error: 'Registrasi tidak menghasilkan data pengguna.' };

    if (data.session) {
      await supabase.from('profiles').upsert({
        id: data.user.id,
        email: input.email.trim(),
        full_name: input.fullName.trim(),
        role: 'mahasiswa',
        student_id: input.studentId.trim(),
        study_program: input.studyProgram.trim(),
        class_name: input.className.trim(),
        institution: input.institution?.trim() || null,
      });
      const profile = await this.getCurrentProfile();
      return { needsEmailConfirm: false, profile: profile ?? undefined };
    }

    return { needsEmailConfirm: true };
  }

  async registerLecturer(input: LecturerRegisterInput): Promise<{ needsEmailConfirm: boolean; profile?: Profile; error?: string }> {
    if (!supabase) {
      return {
        needsEmailConfirm: false,
        error: 'Supabase belum terhubung. Tambahkan VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY terlebih dahulu.',
      };
    }

    const { data, error } = await supabase.auth.signUp({
      email: input.email.trim(),
      password: input.password,
      options: {
        data: {
          role: 'dosen',
          full_name: input.fullName.trim(),
          institution: input.institution.trim(),
          lecturer_id: input.lecturerId?.trim() || null,
        },
      },
    });

    if (error) return { needsEmailConfirm: false, error: error.message };
    if (!data.user) return { needsEmailConfirm: false, error: 'Registrasi tidak menghasilkan data pengguna.' };

    if (data.session) {
      await supabase.from('profiles').upsert({
        id: data.user.id,
        email: input.email.trim(),
        full_name: input.fullName.trim(),
        role: 'dosen',
        institution: input.institution.trim(),
        lecturer_id: input.lecturerId?.trim() || null,
      });
      const profile = await this.getCurrentProfile();
      return { needsEmailConfirm: false, profile: profile ?? undefined };
    }

    return { needsEmailConfirm: true };
  }

  async signOut(): Promise<void> {
    if (supabase) {
      await supabase.auth.signOut();
    }
  }

  getPreviewUsers(): Profile[] {
    return this.previewState.profiles;
  }

  // =========================================================================
  // DATA LOADING (WORKSPACE SNAPSHOT)
  // =========================================================================

  async loadWorkspaceData(currentUser: Profile): Promise<WorkspaceSnapshot> {
    if (!supabase) {
      return this.buildSnapshot(structuredClone(this.previewState));
    }

    const [
      profilesRes,
      coursesRes,
      spacesRes,
      membersRes,
      assignmentsRes,
      foldersRes,
      submissionsRes,
    ] = await Promise.all([
      supabase.from('profiles').select(PROFILE_SELECT_COLUMNS).order('full_name', { ascending: true }),
      supabase.from('courses').select(COURSE_SELECT_COLUMNS).order('course_name', { ascending: true }),
      supabase.from('course_spaces').select(SPACE_SELECT_COLUMNS),
      supabase
        .from('space_members')
        .select(SPACE_MEMBER_SELECT_COLUMNS)
        .order('joined_at', { ascending: true }),
      supabase.from('assignments').select(ASSIGNMENT_SELECT_COLUMNS).order('deadline', { ascending: true }),
      supabase.from('submission_folders').select('*'),
      supabase
        .from('submissions')
        .select(SUBMISSION_PUBLIC_SELECT_COLUMNS)
        .order('submitted_at', { ascending: false }),
    ]);

    const profiles = (profilesRes.data as Profile[] | null) ?? [currentUser];
    const courses = (coursesRes.data as Course[] | null) ?? [];
    const courseSpaces = (spacesRes.data as CourseSpace[] | null) ?? [];
    const spaceMembers = (membersRes.data as SpaceMember[] | null) ?? [];
    const assignments = (assignmentsRes.data as Assignment[] | null) ?? [];
    const rawFolders = (foldersRes.data as Record<string, unknown>[] | null) ?? [];
    const rawSubmissions = (submissionsRes.data as SubmissionRecord[] | null) ?? [];

    // Rekam kolom aktual submission_folders jika tersedia tanpa mengasumsikan skema
    this.detectedFolderColumns.clear();
    if (rawFolders.length > 0) {
      Object.keys(rawFolders[0]).forEach((k) => this.detectedFolderColumns.add(k));
    }
    const submissionFolders = rawFolders.map(mapDefensiveFolder);

    // Derive institutions cleanly from profiles/courses
    const institutionNames = new Set<string>();
    profiles.forEach((p) => {
      if (p.institution) institutionNames.add(p.institution);
    });
    courses.forEach((c) => {
      if (c.institution) institutionNames.add(c.institution);
    });

    const institutions: Institution[] = Array.from(institutionNames).map((name, idx) => ({
      id: `inst-derived-${idx + 1}`,
      name,
      code: name
        .split(' ')
        .map((w) => w[0])
        .join('')
        .toUpperCase()
        .slice(0, 6),
      city: 'Indonesia',
    }));

    return this.buildSnapshot({
      profiles,
      institutions,
      courses,
      courseSpaces,
      spaceMembers,
      assignments,
      submissionFolders,
      submissions: rawSubmissions,
    });
  }

  // =========================================================================
  // PERMISSION HELPERS (Separate Space Manager Role from Global Account Role)
  // =========================================================================

  canManageSpace(user: Profile, space: CourseSpace, members: SpaceMember[], course?: Course): boolean {
    if (user.role === 'admin') return true;
    if (space.created_by === user.id) return true;
    if (course && course.lecturer_id === user.id) return true;
    const membership = members.find((m) => m.space_id === space.id && m.user_id === user.id);
    return membership?.member_role === 'owner' || membership?.member_role === 'manager';
  }

  // =========================================================================
  // MUTATIONS: COURSES & SPACES
  // =========================================================================

  async createCourse(
    currentUser: Profile,
    payload: Pick<Course, 'course_code' | 'course_name' | 'semester' | 'study_program' | 'class_name' | 'institution'>
  ): Promise<{ course?: Course; error?: string }> {
    if (currentUser.role !== 'dosen' && currentUser.role !== 'admin') {
      return { error: 'Hanya Dosen atau Admin yang dapat membuat mata kuliah baru.' };
    }

    if (!supabase) {
      const course: Course = {
        id: `course-${Date.now()}`,
        course_code: payload.course_code.trim(),
        course_name: payload.course_name.trim(),
        semester: payload.semester?.trim() || null,
        study_program: payload.study_program?.trim() || null,
        class_name: payload.class_name?.trim() || null,
        institution: payload.institution?.trim() || currentUser.institution || null,
        lecturer_id: currentUser.id,
        lecturer_name: currentUser.full_name,
      };
      this.previewState.courses.unshift(course);
      return { course };
    }

    const { data, error } = await supabase
      .from('courses')
      .insert({
        course_code: payload.course_code.trim(),
        course_name: payload.course_name.trim(),
        semester: payload.semester?.trim() || null,
        study_program: payload.study_program?.trim() || null,
        class_name: payload.class_name?.trim() || null,
        institution: payload.institution?.trim() || currentUser.institution || null,
        lecturer_id: currentUser.id,
      })
      .select(COURSE_SELECT_COLUMNS)
      .single();

    if (error) return { error: error.message };
    return { course: { ...(data as Course), lecturer_name: currentUser.full_name } };
  }

  async createCourseSpace(
    currentUser: Profile,
    payload: { course_id: string; invite_code?: string }
  ): Promise<{ space?: CourseSpace; error?: string }> {
    const cleanInvite =
      payload.invite_code?.trim().toUpperCase() ||
      `TP-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;

    if (!supabase) {
      const space: CourseSpace = {
        id: `space-${Date.now()}`,
        course_id: payload.course_id,
        created_by: currentUser.id,
        invite_code: cleanInvite,
      };
      this.previewState.courseSpaces.unshift(space);
      this.previewState.spaceMembers.push({
        id: `sm-${Date.now()}`,
        space_id: space.id,
        user_id: currentUser.id,
        added_by: currentUser.id,
        member_role: 'owner',
        joined_at: new Date().toISOString(),
      });
      return { space };
    }

    const { data, error } = await supabase
      .from('course_spaces')
      .insert({
        course_id: payload.course_id,
        created_by: currentUser.id,
        invite_code: cleanInvite,
      })
      .select(SPACE_SELECT_COLUMNS)
      .single();

    if (error || !data) return { error: error?.message ?? 'Gagal membuat ruang mata kuliah.' };

    await supabase.from('space_members').insert({
      space_id: data.id,
      user_id: currentUser.id,
      added_by: currentUser.id,
      member_role: 'owner',
    });

    return { space: data as CourseSpace };
  }

  async inviteSpaceMember(
    spaceId: string,
    targetUserId: string,
    memberRole: SpaceMemberRole,
    addedByUserId: string
  ): Promise<{ member?: SpaceMember; error?: string }> {
    if (!supabase) {
      const existing = this.previewState.spaceMembers.find(
        (m) => m.space_id === spaceId && m.user_id === targetUserId
      );
      if (existing) {
        existing.member_role = memberRole;
        existing.added_by = addedByUserId;
        return { member: existing };
      }
      const member: SpaceMember = {
        id: `sm-${Date.now()}`,
        space_id: spaceId,
        user_id: targetUserId,
        added_by: addedByUserId,
        member_role: memberRole,
        joined_at: new Date().toISOString(),
      };
      this.previewState.spaceMembers.push(member);
      return { member };
    }

    const { data: existingRow } = await supabase
      .from('space_members')
      .select('id')
      .eq('space_id', spaceId)
      .eq('user_id', targetUserId)
      .maybeSingle();

    if (existingRow?.id) {
      const { data, error } = await supabase
        .from('space_members')
        .update({
          member_role: memberRole,
          added_by: addedByUserId,
        })
        .eq('id', existingRow.id)
        .select(SPACE_MEMBER_SELECT_COLUMNS)
        .single();

      if (error) return { error: error.message };
      return { member: data as SpaceMember };
    }

    const { data, error } = await supabase
      .from('space_members')
      .insert({
        space_id: spaceId,
        user_id: targetUserId,
        added_by: addedByUserId,
        member_role: memberRole,
      })
      .select(SPACE_MEMBER_SELECT_COLUMNS)
      .single();

    if (error) return { error: error.message };
    return { member: data as SpaceMember };
  }

  async removeSpaceMember(memberId: string): Promise<{ error?: string }> {
    if (!supabase) {
      this.previewState.spaceMembers = this.previewState.spaceMembers.filter((m) => m.id !== memberId);
      return {};
    }
    const { error } = await supabase.from('space_members').delete().eq('id', memberId);
    return error ? { error: error.message } : {};
  }

  async toggleSpaceSubmissionAccess(
    currentUser: Profile,
    space: CourseSpace,
    isOpen: boolean
  ): Promise<{ error?: string }> {
    const isClosed = !isOpen;
    const closedAt = isClosed ? new Date().toISOString() : null;
    const closedBy = isClosed ? currentUser.id : null;

    if (!supabase) {
      this.previewState.assignments
        .filter((a) => a.course_id === space.course_id)
        .forEach((a) => {
          a.is_closed = isClosed;
          a.closed_at = closedAt;
          a.closed_by = closedBy;
        });
      return {};
    }

    const { error } = await supabase
      .from('assignments')
      .update({
        is_closed: isClosed,
        closed_at: closedAt,
        closed_by: closedBy,
      })
      .eq('course_id', space.course_id);

    return error ? { error: error.message } : {};
  }

  // =========================================================================
  // MUTATIONS: ASSIGNMENTS (DRIVE FOLDERS + DEADLINE WIB + MANUAL ACCESS)
  // =========================================================================

  async createAssignment(
    currentUser: Profile,
    payload: {
      course_id: string;
      lecturer_id?: string | null;
      title: string;
      description: string;
      deadline: string;
      is_closed: boolean;
    }
  ): Promise<{ assignment?: Assignment; error?: string }> {
    const closedAt = payload.is_closed ? new Date().toISOString() : null;
    const closedBy = payload.is_closed ? currentUser.id : null;

    if (!supabase) {
      const assignment: Assignment = {
        id: `assign-${Date.now()}`,
        course_id: payload.course_id,
        lecturer_id: payload.lecturer_id ?? currentUser.id,
        created_by: currentUser.id,
        title: payload.title.trim(),
        description: payload.description.trim(),
        deadline: payload.deadline,
        is_closed: payload.is_closed,
        closed_at: closedAt,
        closed_by: closedBy,
      };
      this.previewState.assignments.push(assignment);
      return { assignment };
    }

    const { data, error } = await supabase
      .from('assignments')
      .insert({
        course_id: payload.course_id,
        lecturer_id: payload.lecturer_id ?? currentUser.id,
        created_by: currentUser.id,
        title: payload.title.trim(),
        description: payload.description.trim(),
        deadline: payload.deadline,
        is_closed: payload.is_closed,
        closed_at: closedAt,
        closed_by: closedBy,
      })
      .select(ASSIGNMENT_SELECT_COLUMNS)
      .single();

    if (error) return { error: error.message };
    return { assignment: data as Assignment };
  }

  async updateAssignment(
    currentUser: Profile,
    assignmentId: string,
    updates: Partial<Pick<Assignment, 'title' | 'description' | 'deadline' | 'is_closed'>>
  ): Promise<{ error?: string }> {
    const patch: Record<string, unknown> = { ...updates };
    if (typeof updates.is_closed === 'boolean') {
      patch.closed_at = updates.is_closed ? new Date().toISOString() : null;
      patch.closed_by = updates.is_closed ? currentUser.id : null;
    }

    if (!supabase) {
      const target = this.previewState.assignments.find((a) => a.id === assignmentId);
      if (target) Object.assign(target, patch);
      return {};
    }

    const { error } = await supabase.from('assignments').update(patch).eq('id', assignmentId);
    return error ? { error: error.message } : {};
  }

  // =========================================================================
  // MUTATIONS: SUBMISSION FOLDERS (DEFENSIVE AGAINST ACTUAL COLUMNS)
  // =========================================================================

  async createSubmissionFolder(
    currentUser: Profile,
    payload: {
      assignment_id: string;
      parent_folder_id: string | null;
      owner_id: string;
      name: string;
    }
  ): Promise<{ folder?: SubmissionFolder; error?: string }> {
    if (!payload.name.trim()) return { error: 'Nama folder tidak boleh kosong.' };

    if (!supabase) {
      const folder: SubmissionFolder = {
        id: `folder-${Date.now()}`,
        assignment_id: payload.assignment_id,
        parent_folder_id: payload.parent_folder_id,
        owner_id: payload.owner_id,
        name: payload.name.trim(),
      };
      this.previewState.submissionFolders.push(folder);
      return { folder };
    }

    // Tidak mengasumsikan nama kolom jika tabel submission_folders kosong / belum terdeteksi
    if (this.detectedFolderColumns.size === 0) {
      return {
        error:
          'Struktur kolom aktual tabel submission_folders belum dapat dideteksi karena tabel masih kosong. Aplikasi tidak mengirim kolom asumsi agar sesuai dengan skema database Anda.',
      };
    }

    const insertPayload: Record<string, unknown> = {};
    if (this.detectedFolderColumns.has('name')) insertPayload.name = payload.name.trim();
    else if (this.detectedFolderColumns.has('folder_name')) insertPayload.folder_name = payload.name.trim();
    else if (this.detectedFolderColumns.has('title')) insertPayload.title = payload.name.trim();

    if (this.detectedFolderColumns.has('assignment_id')) insertPayload.assignment_id = payload.assignment_id;
    if (this.detectedFolderColumns.has('parent_folder_id')) insertPayload.parent_folder_id = payload.parent_folder_id;
    else if (this.detectedFolderColumns.has('parent_id')) insertPayload.parent_id = payload.parent_folder_id;

    if (this.detectedFolderColumns.has('owner_id')) insertPayload.owner_id = payload.owner_id;
    else if (this.detectedFolderColumns.has('student_id')) insertPayload.student_id = payload.owner_id;
    else if (this.detectedFolderColumns.has('user_id')) insertPayload.user_id = payload.owner_id;

    if (this.detectedFolderColumns.has('created_by')) insertPayload.created_by = currentUser.id;

    const { data, error } = await supabase
      .from('submission_folders')
      .insert(insertPayload)
      .select('*')
      .single();

    if (error || !data) return { error: error?.message ?? 'Gagal membuat folder pada submission_folders.' };
    return { folder: mapDefensiveFolder(data as Record<string, unknown>) };
  }

  async renameSubmissionFolder(folderId: string, newName: string): Promise<{ error?: string }> {
    if (!newName.trim()) return { error: 'Nama folder tidak boleh kosong.' };
    if (!supabase) {
      const folder = this.previewState.submissionFolders.find((f) => f.id === folderId);
      if (folder) folder.name = newName.trim();
      return {};
    }

    const nameKey = this.detectedFolderColumns.has('name')
      ? 'name'
      : this.detectedFolderColumns.has('folder_name')
      ? 'folder_name'
      : this.detectedFolderColumns.has('title')
      ? 'title'
      : null;

    if (!nameKey) {
      return {
        error: 'Kolom nama folder pada submission_folders belum terdeteksi sehingga ubah nama dilewati.',
      };
    }

    const { error } = await supabase
      .from('submission_folders')
      .update({ [nameKey]: newName.trim() })
      .eq('id', folderId);

    return error ? { error: error.message } : {};
  }

  // =========================================================================
  // MUTATIONS: SUBMISSIONS (FILE UPLOAD, LINK, ASSISTED UPLOAD, REVISIONS)
  // =========================================================================

  async submitAssignmentItem(params: {
    currentUser: Profile;
    studentId: string;
    assignment: Assignment;
    folderId: string | null;
    file?: File;
    fileKind: SupportedFileKind;
    externalUrl?: string;
    notes?: string;
    existingSubmissionsForStudent: SubmissionView[];
  }): Promise<{ submission?: SubmissionView; error?: string }> {
    const {
      currentUser,
      studentId,
      assignment,
      folderId,
      file,
      fileKind,
      externalUrl,
      notes,
      existingSubmissionsForStudent,
    } = params;

    // 1. Cek akses manual (deadline tidak otomatis menutup pengumpulan)
    if (assignment.is_closed) {
      return {
        error: 'Akses pengumpulan untuk tugas ini sedang ditutup oleh Dosen atau Pengelola Ruang.',
      };
    }

    // 2. Validasi input URL atau file
    if (fileKind === 'link') {
      if (!externalUrl || !isSafeHttpUrl(externalUrl)) {
        return { error: 'Masukkan tautan yang valid dengan awalan https:// atau http://.' };
      }
    } else if (!file) {
      return { error: 'Pilih berkas terlebih dahulu sebelum mengunggah.' };
    }

    const submittedAt = new Date().toISOString();
    const currentIsLate = isPastWibDeadline(assignment.deadline, submittedAt);
    const statusValue = currentIsLate ? 'terlambat' : 'tepat_waktu';

    const sortedPrior = [...existingSubmissionsForStudent].sort(
      (a, b) => a.version_number - b.version_number
    );
    const nextVersion = sortedPrior.length + 1;

    let fileUrlValue: string | null = null;

    if (fileKind === 'link') {
      fileUrlValue = externalUrl!.trim();
    } else if (file) {
      const cleanName = sanitizeFileName(file.name);
      if (supabase) {
        const storagePath = `${assignment.course_id}/${assignment.id}/${studentId}/v${nextVersion}_${Date.now()}_${cleanName}`;
        const { error: uploadError } = await supabase.storage
          .from(SUBMISSION_BUCKET)
          .upload(storagePath, file, { upsert: false });

        if (uploadError) {
          return { error: `Gagal mengunggah berkas ke storage: ${uploadError.message}` };
        }
        fileUrlValue = storagePath;
      } else {
        const key = `${assignment.course_id}/${assignment.id}/${studentId}/v${nextVersion}_${Date.now()}_${cleanName}`;
        this.previewBlobUrls.set(key, URL.createObjectURL(file));
        fileUrlValue = key;
      }
    }

    if (!supabase) {
      const id = `sub-${Date.now()}`;
      const record: SubmissionRecord = {
        id,
        assignment_id: assignment.id,
        student_id: studentId,
        uploaded_by: currentUser.id,
        file_url: fileUrlValue,
        answer_text: notes?.trim() || null,
        submitted_at: submittedAt,
        status: statusValue,
      };
      this.previewSubmissionFolderMap.set(id, folderId);
      this.previewState.submissions.unshift(record);
      const enriched = this.enrichSubmissions(
        this.previewState.submissions.filter(
          (s) => s.assignment_id === assignment.id && s.student_id === studentId
        ),
        [assignment]
      );
      return { submission: enriched.find((s) => s.id === id) };
    }

    const { data, error } = await supabase
      .from('submissions')
      .insert({
        assignment_id: assignment.id,
        student_id: studentId,
        uploaded_by: currentUser.id,
        file_url: fileUrlValue,
        answer_text: notes?.trim() || null,
        submitted_at: submittedAt,
        status: statusValue,
      })
      .select(SUBMISSION_PUBLIC_SELECT_COLUMNS)
      .single();

    if (error || !data) return { error: error?.message ?? 'Gagal menyimpan pengumpulan.' };

    const inserted = data as SubmissionRecord;
    const enriched = this.enrichSubmissions([inserted], [assignment]);
    return { submission: { ...enriched[0], version_number: nextVersion } };
  }

  async getDownloadUrl(submission: SubmissionView): Promise<{ url?: string; error?: string }> {
    if (submission.external_url) {
      if (!isSafeHttpUrl(submission.external_url)) {
        return { error: 'Tautan tidak memenuhi protokol aman HTTP/HTTPS.' };
      }
      return { url: submission.external_url };
    }

    if (!supabase) {
      const localUrl = submission.storage_path ? this.previewBlobUrls.get(submission.storage_path) : undefined;
      if (localUrl) return { url: localUrl };
      const blob = new Blob(
        [
          `TugasPintar Preview File\nNama Berkas: ${submission.file_name}\nVersi: v${submission.version_number}\nDikumpulkan: ${submission.submitted_at}\n`,
        ],
        { type: 'text/plain;charset=utf-8' }
      );
      return { url: URL.createObjectURL(blob) };
    }

    if (!submission.storage_path) return { error: 'Lokasi berkas tidak ditemukan.' };
    const { data, error } = await supabase.storage
      .from(SUBMISSION_BUCKET)
      .createSignedUrl(submission.storage_path, 300);

    if (error || !data?.signedUrl) {
      return { error: error?.message ?? 'Gagal membuat tautan unduhan berkas.' };
    }
    return { url: data.signedUrl };
  }

  async deleteSubmission(submission: SubmissionView, isAuthorized: boolean): Promise<{ error?: string }> {
    if (!isAuthorized) {
      return { error: 'Anda tidak memiliki izin untuk menghapus berkas pengumpulan ini.' };
    }

    if (!supabase) {
      this.previewState.submissions = this.previewState.submissions.filter((s) => s.id !== submission.id);
      return {};
    }

    if (submission.storage_path) {
      await supabase.storage.from(SUBMISSION_BUCKET).remove([submission.storage_path]);
    }
    const { error } = await supabase.from('submissions').delete().eq('id', submission.id);
    return error ? { error: error.message } : {};
  }

  // =========================================================================
  // MUTATIONS: PROFILE & ADMIN MANAGEMENT
  // =========================================================================

  async updateProfile(
    profileId: string,
    updates: Partial<
      Pick<Profile, 'full_name' | 'student_id' | 'lecturer_id' | 'study_program' | 'class_name' | 'institution' | 'role'>
    >
  ): Promise<{ error?: string }> {
    if (!supabase) {
      const target = this.previewState.profiles.find((p) => p.id === profileId);
      if (target) Object.assign(target, updates);
      return {};
    }
    const { error } = await supabase.from('profiles').update(updates).eq('id', profileId);
    return error ? { error: error.message } : {};
  }

  async addInstitution(payload: Pick<Institution, 'name' | 'code' | 'city'>): Promise<{ institution?: Institution; error?: string }> {
    if (supabase) {
      return {
        error:
          'Daftar institusi pada mode Supabase diturunkan dari kolom institution pada profiles dan courses agar tidak mengubah skema database.',
      };
    }
    const inst: Institution = {
      id: `inst-${Date.now()}`,
      name: payload.name.trim(),
      code: payload.code.trim().toUpperCase(),
      city: payload.city.trim(),
    };
    this.previewState.institutions.unshift(inst);
    return { institution: inst };
  }
}

export const dataService = new TugasPintarService();
