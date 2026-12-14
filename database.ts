export type GlobalRole = 'mahasiswa' | 'dosen' | 'admin';

export type SpaceMemberRole = 'owner' | 'manager' | 'member';

export type SupportedFileKind = 'pdf' | 'word' | 'excel' | 'photo' | 'video' | 'link';

export type TimelinessStatus = 'tepat_waktu' | 'terlambat';

/**
 * Tabel `profiles`
 * Kolom DB terkonfirmasi: id, full_name, email, role, student_id, institution, study_program, class_name, lecturer_id
 */
export interface Profile {
  id: string;
  full_name: string;
  email: string;
  role: GlobalRole;
  student_id?: string | null;
  institution?: string | null;
  study_program?: string | null;
  class_name?: string | null;
  lecturer_id?: string | null;
}

export interface Institution {
  id: string;
  name: string;
  code: string;
  city: string;
}

/**
 * Tabel `courses`
 * Kolom DB terkonfirmasi: id, course_name, course_code, lecturer_id, institution, study_program, class_name, semester
 */
export interface Course {
  id: string;
  course_name: string;
  course_code: string;
  lecturer_id: string;
  institution?: string | null;
  study_program?: string | null;
  class_name?: string | null;
  semester?: string | null;
  // Derived UI field (tidak disimpan di tabel courses)
  lecturer_name?: string;
}

/**
 * Tabel `course_spaces`
 * Kolom DB terkonfirmasi: id, course_id, created_by, invite_code
 */
export interface CourseSpace {
  id: string;
  course_id: string;
  created_by: string;
  invite_code?: string | null;
  // Derived UI fields dari relasi courses / assignments
  display_name?: string;
  class_label?: string;
  is_submission_open?: boolean;
}

/**
 * Tabel `space_members`
 * Kolom DB terkonfirmasi: id, space_id, user_id, added_by, joined_at, member_role
 */
export interface SpaceMember {
  id: string;
  space_id: string;
  user_id: string;
  added_by?: string | null;
  joined_at: string;
  member_role: SpaceMemberRole;
  // Derived UI field
  profile?: Pick<Profile, 'id' | 'full_name' | 'email' | 'role' | 'student_id' | 'lecturer_id' | 'class_name'>;
}

/**
 * Tabel `assignments`
 * Kolom DB terkonfirmasi: id, course_id, lecturer_id, created_by, title, description, deadline, is_closed, closed_at, closed_by
 */
export interface Assignment {
  id: string;
  course_id: string;
  lecturer_id?: string | null;
  created_by: string;
  title: string;
  description?: string | null;
  deadline: string; // ISO string dibandingkan dalam WIB (Asia/Jakarta)
  is_closed: boolean;
  closed_at?: string | null;
  closed_by?: string | null;
}

/**
 * Tabel `submission_folders`
 * Struktur kolom tidak diasumsikan; dipetakan secara defensif dari baris yang dikembalikan database.
 */
export interface SubmissionFolder {
  id: string;
  assignment_id?: string | null;
  parent_folder_id: string | null;
  owner_id: string;
  name: string;
  raw?: Record<string, unknown>;
}

/**
 * Baris mentah tabel `submissions`
 * Kolom DB terkonfirmasi: id, assignment_id, student_id, file_url, answer_text, submitted_at, status, uploaded_by
 * Catatan: `uploaded_by` tidak diselect pada query tampilan umum agar identitas pengunggah pembantu tidak terekspos.
 */
export interface SubmissionRecord {
  id: string;
  assignment_id: string;
  student_id: string;
  file_url: string | null;
  answer_text?: string | null;
  submitted_at: string;
  status?: string | null;
  uploaded_by?: string;
}

/**
 * Representasi tampilan `submissions` setelah diturunkan di client/service
 * (versi, ketepatan waktu awal, jenis berkas, nama berkas).
 */
export interface SubmissionView {
  id: string;
  assignment_id: string;
  student_id: string;
  file_url: string | null;
  answer_text?: string | null;
  submitted_at: string;
  status?: string | null;
  // Derived UI fields
  folder_id: string | null;
  file_name: string;
  file_kind: SupportedFileKind;
  storage_path: string | null;
  external_url: string | null;
  version_number: number;
  initial_submitted_at: string;
  initial_is_late: boolean;
  is_late: boolean;
}

export interface AuthSessionState {
  user: Profile | null;
  mode: 'supabase' | 'preview';
}
