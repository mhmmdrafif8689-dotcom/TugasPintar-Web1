import { useCallback, useEffect, useState } from 'react';
import { AuthPage } from './components/auth/AuthPage';
import { AppShell, type NavSection } from './components/layout/AppShell';
import { AdminInstitutionsView } from './components/views/AdminInstitutionsView';
import { AdminUsersView } from './components/views/AdminUsersView';
import { AssignmentsView } from './components/views/AssignmentsView';
import { CoursesAndSpacesView } from './components/views/CoursesAndSpacesView';
import { DashboardHomeView } from './components/views/DashboardHomeView';
import { ProfileView } from './components/views/ProfileView';
import { SubmissionHistoryView } from './components/views/SubmissionHistoryView';
import { DriveFolderExplorer } from './components/workspace/DriveFolderExplorer';
import type { PreviewDatabaseState } from './data/previewData';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import { dataService } from './services/dataService';
import type { GlobalRole, Profile } from './types/database';

const ALLOWED_SECTIONS_BY_ROLE: Record<GlobalRole, NavSection[]> = {
  mahasiswa: [
    'beranda',
    'mata_kuliah',
    'daftar_tugas',
    'pengumpulan_tugas',
    'riwayat_pengumpulan',
    'profil',
  ],
  dosen: [
    'beranda',
    'mata_kuliah',
    'kelola_tugas',
    'pengumpulan_mahasiswa',
    'profil',
  ],
  admin: ['beranda', 'manajemen_pengguna', 'manajemen_institusi', 'profil'],
};

export default function App() {
  const [authBooting, setAuthBooting] = useState(isSupabaseConfigured);
  const [currentUser, setCurrentUser] = useState<Profile | null>(null);
  const [mode, setMode] = useState<'supabase' | 'preview'>(
    isSupabaseConfigured ? 'supabase' : 'preview'
  );
  const [activeSection, setActiveSection] = useState<NavSection>('beranda');
  const [focusedAssignmentId, setFocusedAssignmentId] = useState<string | null>(null);
  const [focusedSpaceId, setFocusedSpaceId] = useState<string | null>(null);
  const [lecturerSubView, setLecturerSubView] = useState<'drive' | 'table'>('drive');

  const [workspace, setWorkspace] = useState<PreviewDatabaseState | null>(null);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);

  const loadWorkspace = useCallback(async (profile: Profile) => {
    setLoadingWorkspace(true);
    try {
      const data = await dataService.loadWorkspaceData(profile);
      setWorkspace(data);
    } finally {
      setLoadingWorkspace(false);
    }
  }, []);

  // Restore Supabase session on initial page load
  useEffect(() => {
    if (!supabase) {
      setAuthBooting(false);
      return;
    }

    let mounted = true;
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!mounted) return;
      if (session?.user) {
        const profile = await dataService.getCurrentProfile();
        if (mounted && profile) {
          setCurrentUser(profile);
          setMode('supabase');
          await loadWorkspace(profile);
        }
      }
      if (mounted) setAuthBooting(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event) => {
      if (event === 'SIGNED_OUT') {
        setCurrentUser(null);
        setWorkspace(null);
        setActiveSection('beranda');
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadWorkspace]);

  const handleAuthenticated = async (profile: Profile, authMode: 'supabase' | 'preview') => {
    setCurrentUser(profile);
    setMode(authMode);
    setActiveSection('beranda');
    setFocusedAssignmentId(null);
    setFocusedSpaceId(null);
    await loadWorkspace(profile);
  };

  const handleSignOut = async () => {
    await dataService.signOut();
    setCurrentUser(null);
    setWorkspace(null);
    setActiveSection('beranda');
    setFocusedAssignmentId(null);
    setFocusedSpaceId(null);
  };

  const handleSelectSection = (section: NavSection, assignmentId?: string, spaceId?: string) => {
    if (!currentUser) return;
    const allowed = ALLOWED_SECTIONS_BY_ROLE[currentUser.role];
    const safeSection = allowed.includes(section) ? section : 'beranda';
    setActiveSection(safeSection);
    setFocusedAssignmentId(assignmentId ?? null);
    setFocusedSpaceId(spaceId ?? null);
  };

  if (authBooting) {
    return (
      <div className="min-h-screen bg-[#09101F] flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="font-display text-xl font-bold text-white">
            Tugas<span className="text-lime-400">Pintar</span>
          </div>
          <p className="text-xs text-slate-400">Memeriksa sesi autentikasi...</p>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return <AuthPage onAuthenticated={handleAuthenticated} />;
  }

  const primaryAction =
    currentUser.role === 'mahasiswa' && activeSection !== 'pengumpulan_tugas'
      ? {
          label: 'Kumpulkan Tugas',
          onClick: () => handleSelectSection('pengumpulan_tugas'),
        }
      : currentUser.role === 'dosen' && activeSection !== 'kelola_tugas'
      ? {
          label: 'Kelola Tugas',
          onClick: () => handleSelectSection('kelola_tugas'),
        }
      : undefined;

  return (
    <AppShell
      user={currentUser}
      mode={mode}
      activeSection={activeSection}
      onSelectSection={(sec) => handleSelectSection(sec)}
      onSignOut={handleSignOut}
      primaryAction={primaryAction}
    >
      {loadingWorkspace && !workspace ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 animate-pulse">
          {[1, 2, 3, 4].map((item) => (
            <div key={item} className="h-28 rounded-2xl bg-slate-200/70" />
          ))}
        </div>
      ) : workspace ? (
        <>
          {activeSection === 'beranda' && (
            <DashboardHomeView
              currentUser={currentUser}
              courses={workspace.courses}
              spaces={workspace.courseSpaces}
              spaceMembers={workspace.spaceMembers}
              assignments={workspace.assignments}
              submissions={workspace.submissions}
              profiles={workspace.profiles}
              institutions={workspace.institutions}
              onNavigate={handleSelectSection}
            />
          )}

          {activeSection === 'mata_kuliah' && (
            <CoursesAndSpacesView
              currentUser={currentUser}
              courses={workspace.courses}
              spaces={workspace.courseSpaces}
              spaceMembers={workspace.spaceMembers}
              allProfiles={workspace.profiles}
              onRefresh={() => loadWorkspace(currentUser)}
              onOpenDrive={(spaceId) =>
                handleSelectSection(
                  currentUser.role === 'dosen' ? 'pengumpulan_mahasiswa' : 'pengumpulan_tugas',
                  undefined,
                  spaceId
                )
              }
            />
          )}

          {(activeSection === 'daftar_tugas' || activeSection === 'kelola_tugas') && (
            <AssignmentsView
              currentUser={currentUser}
              courses={workspace.courses}
              spaces={workspace.courseSpaces}
              spaceMembers={workspace.spaceMembers}
              assignments={workspace.assignments}
              onRefresh={() => loadWorkspace(currentUser)}
              onOpenAssignmentFolder={(assignId) =>
                handleSelectSection(
                  currentUser.role === 'dosen' ? 'pengumpulan_mahasiswa' : 'pengumpulan_tugas',
                  assignId
                )
              }
            />
          )}

          {activeSection === 'pengumpulan_tugas' && (
            <DriveFolderExplorer
              currentUser={currentUser}
              courses={workspace.courses}
              spaces={workspace.courseSpaces}
              spaceMembers={workspace.spaceMembers}
              assignments={workspace.assignments}
              folders={workspace.submissionFolders}
              submissions={workspace.submissions}
              allProfiles={workspace.profiles}
              initialAssignmentId={focusedAssignmentId}
              initialSpaceId={focusedSpaceId}
              onRefresh={() => loadWorkspace(currentUser)}
            />
          )}

          {activeSection === 'riwayat_pengumpulan' && (
            <SubmissionHistoryView
              currentUser={currentUser}
              mode="student_history"
              courses={workspace.courses}
              assignments={workspace.assignments}
              submissions={workspace.submissions}
              profiles={workspace.profiles}
            />
          )}

          {activeSection === 'pengumpulan_mahasiswa' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div className="inline-flex items-center gap-1.5 p-1 bg-slate-200/70 rounded-full">
                  <button
                    type="button"
                    onClick={() => setLecturerSubView('drive')}
                    className={`px-4 py-1.5 text-xs font-semibold rounded-full transition-colors cursor-pointer ${
                      lecturerSubView === 'drive'
                        ? 'bg-[#0F172A] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Tampilan Folder Drive
                  </button>
                  <button
                    type="button"
                    onClick={() => setLecturerSubView('table')}
                    className={`px-4 py-1.5 text-xs font-semibold rounded-full transition-colors cursor-pointer ${
                      lecturerSubView === 'table'
                        ? 'bg-[#0F172A] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Tabel Semua Pengumpulan
                  </button>
                </div>
              </div>

              {lecturerSubView === 'drive' ? (
                <DriveFolderExplorer
                  currentUser={currentUser}
                  courses={workspace.courses}
                  spaces={workspace.courseSpaces}
                  spaceMembers={workspace.spaceMembers}
                  assignments={workspace.assignments}
                  folders={workspace.submissionFolders}
                  submissions={workspace.submissions}
                  allProfiles={workspace.profiles}
                  initialAssignmentId={focusedAssignmentId}
                  initialSpaceId={focusedSpaceId}
                  onRefresh={() => loadWorkspace(currentUser)}
                />
              ) : (
                <SubmissionHistoryView
                  currentUser={currentUser}
                  mode="lecturer_review"
                  courses={workspace.courses}
                  assignments={workspace.assignments}
                  submissions={workspace.submissions}
                  profiles={workspace.profiles}
                />
              )}
            </div>
          )}

          {activeSection === 'manajemen_pengguna' && currentUser.role === 'admin' && (
            <AdminUsersView
              currentUser={currentUser}
              profiles={workspace.profiles}
              onRefresh={() => loadWorkspace(currentUser)}
            />
          )}

          {activeSection === 'manajemen_institusi' && currentUser.role === 'admin' && (
            <AdminInstitutionsView
              institutions={workspace.institutions}
              profiles={workspace.profiles}
              courses={workspace.courses}
              onRefresh={() => loadWorkspace(currentUser)}
            />
          )}

          {activeSection === 'profil' && (
            <ProfileView
              currentUser={currentUser}
              mode={mode}
              onUpdated={(updated) => {
                setCurrentUser(updated);
                loadWorkspace(updated);
              }}
            />
          )}
        </>
      ) : null}
    </AppShell>
  );
}
