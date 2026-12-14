-- ============================================================================
-- TugasPintar: Referensi Pemeriksaan Skema & Kebijakan RLS Supabase
-- CATATAN PENTING:
-- Script ini BERSIFAT REFERENSI / NON-DESTRUKTIF.
-- Jangan menghapus atau menimpa tabel yang sudah ada di proyek Supabase Anda!
-- Periksa kolom & relasi di bawah ini terhadap tabel yang sudah tersedia:
--   profiles, courses, course_spaces, space_members,
--   assignments, submission_folders, submissions
--   dan Storage Bucket: submission-files
-- ============================================================================

-- 1. Pastikan RLS aktif pada seluruh tabel
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_spaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.space_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submission_folders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;

-- 2. Helper function untuk memeriksa peran pengelola ruang (terpisah dari peran global)
CREATE OR REPLACE FUNCTION public.is_space_manager(target_space_id uuid, target_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.course_spaces cs
    WHERE cs.id = target_space_id AND cs.created_by = target_user_id
  )
  OR EXISTS (
    SELECT 1 FROM public.space_members sm
    WHERE sm.space_id = target_space_id
      AND sm.user_id = target_user_id
      AND sm.role IN ('owner', 'manager')
  )
  OR EXISTS (
    SELECT 1 FROM public.course_spaces cs
    JOIN public.courses c ON c.id = cs.course_id
    WHERE cs.id = target_space_id AND c.lecturer_id = target_user_id
  )
  OR EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = target_user_id AND p.role = 'admin'
  );
$$;

-- 3. Contoh Kebijakan RLS Ketat (Tanpa Izin Bebas untuk Semua Pengguna)

-- PROFILES: Pengguna dapat melihat profil terautentikasi untuk kolaborasi kelas,
-- tetapi hanya dapat mengubah profil miliknya sendiri (kecuali Admin).
CREATE POLICY "profiles_select_authenticated"
ON public.profiles FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "profiles_update_own_or_admin"
ON public.profiles FOR UPDATE
TO authenticated
USING (
  auth.uid() = id
  OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
);

-- SUBMISSIONS:
-- Pemilik (owner_id), Dosen pengampu, Pengelola Ruang, atau sesama anggota ruang dapat melihat daftar pengumpulan,
-- tetapi pastikan kolom `uploaded_by` TIDAK diekspos ke pengguna umum melalui view/select terfilter.
CREATE POLICY "submissions_insert_when_open"
ON public.submissions FOR INSERT
TO authenticated
WITH CHECK (
  uploaded_by = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.assignments a
    JOIN public.course_spaces cs ON cs.id = a.space_id
    WHERE a.id = assignment_id
      AND a.is_submission_open = true
      AND cs.is_submission_open = true
  )
);

CREATE POLICY "submissions_delete_owner_lecturer_or_manager"
ON public.submissions FOR DELETE
TO authenticated
USING (
  owner_id = auth.uid()
  OR public.is_space_manager(space_id, auth.uid())
);

-- STORAGE BUCKET: submission-files (Private bucket dengan Signed URL)
CREATE POLICY "submission_files_authenticated_upload"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'submission-files');

CREATE POLICY "submission_files_authenticated_read"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'submission-files');
