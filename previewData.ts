import type {
  Assignment,
  Course,
  CourseSpace,
  Institution,
  Profile,
  SpaceMember,
  SubmissionFolder,
  SubmissionRecord,
  SubmissionView,
} from '../types/database';

export interface PreviewSeedDatabase {
  profiles: Profile[];
  institutions: Institution[];
  courses: Course[];
  courseSpaces: CourseSpace[];
  spaceMembers: SpaceMember[];
  assignments: Assignment[];
  submissionFolders: SubmissionFolder[];
  submissions: SubmissionRecord[];
}

export interface WorkspaceSnapshot {
  profiles: Profile[];
  institutions: Institution[];
  courses: Course[];
  courseSpaces: CourseSpace[];
  spaceMembers: SpaceMember[];
  assignments: Assignment[];
  submissionFolders: SubmissionFolder[];
  submissions: SubmissionView[];
}

// Keep type alias for backward compatibility with App.tsx import
export type PreviewDatabaseState = WorkspaceSnapshot;

const now = Date.now();
const dayMs = 24 * 60 * 60 * 1000;

export const INITIAL_PREVIEW_STATE: PreviewSeedDatabase = {
  institutions: [
    {
      id: 'inst-1',
      name: 'Institut Teknologi Nusantara',
      code: 'ITN-JKT',
      city: 'Jakarta Selatan',
    },
    {
      id: 'inst-2',
      name: 'Universitas Sains Terapan Bandung',
      code: 'USTB-BDG',
      city: 'Bandung',
    },
  ],
  profiles: [
    {
      id: 'user-mhs-1',
      email: 'nabila.putri@mahasiswa.itn.ac.id',
      full_name: 'Nabila Putri Maharani',
      role: 'mahasiswa',
      student_id: '2304110042',
      study_program: 'Teknik Informatika',
      class_name: 'TI-4A',
      institution: 'Institut Teknologi Nusantara',
      lecturer_id: null,
    },
    {
      id: 'user-mhs-2',
      email: 'rafi.akbar@mahasiswa.itn.ac.id',
      full_name: 'Rafi Akbar Pratama',
      role: 'mahasiswa',
      student_id: '2304110018',
      study_program: 'Teknik Informatika',
      class_name: 'TI-4A',
      institution: 'Institut Teknologi Nusantara',
      lecturer_id: null,
    },
    {
      id: 'user-mhs-3',
      email: 'siti.rahma@mahasiswa.itn.ac.id',
      full_name: 'Siti Rahma Azzahra',
      role: 'mahasiswa',
      student_id: '2304110065',
      study_program: 'Teknik Informatika',
      class_name: 'TI-4A',
      institution: 'Institut Teknologi Nusantara',
      lecturer_id: null,
    },
    {
      id: 'user-dosen-1',
      email: 'hendra.wijaya@dosen.itn.ac.id',
      full_name: 'Dr. Hendra Wijaya, M.Kom.',
      role: 'dosen',
      student_id: null,
      lecturer_id: '0314088502',
      study_program: 'Teknik Informatika',
      class_name: null,
      institution: 'Institut Teknologi Nusantara',
    },
    {
      id: 'user-admin-1',
      email: 'admin.akademik@itn.ac.id',
      full_name: 'Dimas Prasetyo (Admin Akademik)',
      role: 'admin',
      student_id: null,
      lecturer_id: '198904122015031002',
      study_program: null,
      class_name: null,
      institution: 'Institut Teknologi Nusantara',
    },
  ],
  courses: [
    {
      id: 'course-1',
      course_code: 'IF-401',
      course_name: 'Rekayasa Perangkat Lunak Lanjut',
      semester: 'Ganjil 2026/2027',
      study_program: 'Teknik Informatika',
      class_name: 'TI-4A',
      institution: 'Institut Teknologi Nusantara',
      lecturer_id: 'user-dosen-1',
      lecturer_name: 'Dr. Hendra Wijaya, M.Kom.',
    },
    {
      id: 'course-2',
      course_code: 'IF-405',
      course_name: 'Basis Data Terdistribusi',
      semester: 'Ganjil 2026/2027',
      study_program: 'Teknik Informatika',
      class_name: 'TI-4A',
      institution: 'Institut Teknologi Nusantara',
      lecturer_id: 'user-dosen-1',
      lecturer_name: 'Dr. Hendra Wijaya, M.Kom.',
    },
  ],
  courseSpaces: [
    {
      id: 'space-1',
      course_id: 'course-1',
      created_by: 'user-mhs-2', // Dibuat awal oleh Ketua Kelas (Mahasiswa)
      invite_code: 'RPL-TI4A',
    },
    {
      id: 'space-2',
      course_id: 'course-2',
      created_by: 'user-dosen-1', // Dibuat oleh Dosen
      invite_code: 'BDT-TI4A',
    },
  ],
  spaceMembers: [
    {
      id: 'sm-1',
      space_id: 'space-1',
      user_id: 'user-mhs-2',
      added_by: 'user-mhs-2',
      member_role: 'owner',
      joined_at: new Date(now - 25 * dayMs).toISOString(),
    },
    {
      id: 'sm-2',
      space_id: 'space-1',
      user_id: 'user-dosen-1',
      added_by: 'user-mhs-2',
      member_role: 'manager',
      joined_at: new Date(now - 24 * dayMs).toISOString(),
    },
    {
      id: 'sm-3',
      space_id: 'space-1',
      user_id: 'user-mhs-1',
      added_by: 'user-mhs-2',
      member_role: 'manager',
      joined_at: new Date(now - 23 * dayMs).toISOString(),
    },
    {
      id: 'sm-4',
      space_id: 'space-1',
      user_id: 'user-mhs-3',
      added_by: 'user-mhs-2',
      member_role: 'member',
      joined_at: new Date(now - 22 * dayMs).toISOString(),
    },
    {
      id: 'sm-5',
      space_id: 'space-2',
      user_id: 'user-dosen-1',
      added_by: 'user-dosen-1',
      member_role: 'owner',
      joined_at: new Date(now - 20 * dayMs).toISOString(),
    },
    {
      id: 'sm-6',
      space_id: 'space-2',
      user_id: 'user-mhs-1',
      added_by: 'user-dosen-1',
      member_role: 'member',
      joined_at: new Date(now - 19 * dayMs).toISOString(),
    },
    {
      id: 'sm-7',
      space_id: 'space-2',
      user_id: 'user-mhs-2',
      added_by: 'user-dosen-1',
      member_role: 'member',
      joined_at: new Date(now - 19 * dayMs).toISOString(),
    },
  ],
  assignments: [
    {
      id: 'assign-1',
      course_id: 'course-1',
      lecturer_id: 'user-dosen-1',
      created_by: 'user-dosen-1',
      title: 'Tugas 1 — Dokumen Spesifikasi Kebutuhan Perangkat Lunak (SRS)',
      description: 'Susun dokumen SRS sesuai standar IEEE 830 lengkap dengan diagram alur dan matriks kebutuhan fungsional.',
      deadline: new Date(now + 3 * dayMs).toISOString(),
      is_closed: false,
      closed_at: null,
      closed_by: null,
    },
    {
      id: 'assign-2',
      course_id: 'course-1',
      lecturer_id: 'user-dosen-1',
      created_by: 'user-dosen-1',
      title: 'Tugas 2 — Estimasi Biaya & Jadwal Proyek (Excel)',
      description: 'Unggah lembar kerja perhitungan WBS, estimasi jam kerja, dan kurva S dalam format Excel.',
      deadline: new Date(now - 1 * dayMs).toISOString(), // Lewat tenggat, akses tetap dibuka (is_closed: false)
      is_closed: false,
      closed_at: null,
      closed_by: null,
    },
    {
      id: 'assign-3',
      course_id: 'course-1',
      lecturer_id: 'user-dosen-1',
      created_by: 'user-mhs-2',
      title: 'Tugas 3 — Demo Prototipe Antarmuka & Dokumentasi Visual',
      description: 'Kumpulkan video demo singkat (maks 3 menit), tangkapan layar antarmuka, atau tautan repositori.',
      deadline: new Date(now + 7 * dayMs).toISOString(),
      is_closed: true,
      closed_at: new Date(now - 1 * dayMs).toISOString(),
      closed_by: 'user-dosen-1',
    },
    {
      id: 'assign-4',
      course_id: 'course-2',
      lecturer_id: 'user-dosen-1',
      created_by: 'user-dosen-1',
      title: 'Tugas 1 — Analisis Skema Replikasi Multi-Region',
      description: 'Bandingkan strategi synchronous vs asynchronous replication pada sistem transaksi akademik.',
      deadline: new Date(now + 5 * dayMs).toISOString(),
      is_closed: false,
      closed_at: null,
      closed_by: null,
    },
  ],
  submissionFolders: [
    {
      id: 'folder-1',
      assignment_id: 'assign-1',
      parent_folder_id: null,
      owner_id: 'user-mhs-1',
      name: '2304110042 - Nabila Putri Maharani',
    },
    {
      id: 'folder-2',
      assignment_id: 'assign-1',
      parent_folder_id: 'folder-1',
      owner_id: 'user-mhs-1',
      name: 'Lampiran Diagram & Referensi',
    },
    {
      id: 'folder-3',
      assignment_id: 'assign-1',
      parent_folder_id: null,
      owner_id: 'user-mhs-3',
      name: '2304110065 - Siti Rahma Azzahra',
    },
  ],
  submissions: [
    {
      id: 'sub-1',
      assignment_id: 'assign-1',
      student_id: 'user-mhs-1',
      uploaded_by: 'user-mhs-1',
      file_url: 'course-1/assign-1/user-mhs-1/v1_SRS_Sistem_Akademik_v1.pdf',
      answer_text: 'Draft awal lengkap dengan use case diagram.',
      submitted_at: new Date(now - 3 * dayMs).toISOString(),
      status: 'tepat_waktu',
    },
    {
      id: 'sub-2',
      assignment_id: 'assign-1',
      student_id: 'user-mhs-1',
      uploaded_by: 'user-mhs-1',
      file_url: 'course-1/assign-1/user-mhs-1/v2_SRS_Sistem_Akademik_RevisiFinal.pdf',
      answer_text: 'Revisi perbaikan tabel kebutuhan non-fungsional.',
      submitted_at: new Date(now - 1 * dayMs).toISOString(),
      status: 'tepat_waktu',
    },
    {
      id: 'sub-3',
      assignment_id: 'assign-1',
      student_id: 'user-mhs-3',
      uploaded_by: 'user-mhs-2', // Contoh: dibantu unggah oleh Rafi, tidak diekspos ke UI
      file_url: 'course-1/assign-1/user-mhs-3/v1_SRS_Siti_Rahma_TI4A.docx',
      answer_text: 'Dokumen SRS kelompok kelas TI-4A.',
      submitted_at: new Date(now - 2 * dayMs).toISOString(),
      status: 'tepat_waktu',
    },
    {
      id: 'sub-4',
      assignment_id: 'assign-2',
      student_id: 'user-mhs-1',
      uploaded_by: 'user-mhs-1',
      file_url: 'course-1/assign-2/user-mhs-1/v1_Estimasi_WBS_Nabila.xlsx',
      answer_text: 'Dikumpulkan setelah deadline karena perpanjangan akses pengumpulan.',
      submitted_at: new Date(now - 3 * 60 * 60 * 1000).toISOString(),
      status: 'terlambat',
    },
  ],
};
