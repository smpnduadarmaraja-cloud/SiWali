/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleProvider } from './lib/firebase.ts';
import {
  applyPresetSubjectsForLevel,
  deleteAchievement,
  deleteGrade,
  deleteNote,
  deleteScheduleSlot,
  deleteStudentAndRelated,
  deleteSubjectAndGrades,
  deleteViolation,
  loadAllWorkspaceData,
  reopenViolation,
  restoreWorkspaceFromBackup,
  saveAchievement,
  saveDailyAttendanceBatch,
  saveGrade,
  saveNote,
  saveScheduleSlot,
  saveSettings,
  saveStudent,
  saveSubject,
  saveViolation,
  seedSampleClassData,
} from './lib/firestoreService.ts';
import { exportFullWorkbookExcel } from './lib/exportUtils.ts';
import type {
  AttendanceStatus,
  ColorMode,
  NavSection,
  SchoolLevel,
  Student,
  Subject,
  ThemeAccent,
  WorkspaceData,
} from './types/index.ts';
import { Layout } from './components/Layout.tsx';
import { LoginView } from './components/LoginView.tsx';
import { ToastContainer, type ToastItem } from './components/ui/Common.tsx';
import { DashboardView } from './components/modules/DashboardView.tsx';
import { StudentsView } from './components/modules/StudentsView.tsx';
import { AttendanceView } from './components/modules/AttendanceView.tsx';
import { AttendanceRecapView } from './components/modules/AttendanceRecapView.tsx';
import { NotesView } from './components/modules/NotesView.tsx';
import { ViolationsView } from './components/modules/ViolationsView.tsx';
import { AchievementsView } from './components/modules/AchievementsView.tsx';
import { GradesView } from './components/modules/GradesView.tsx';
import { ScheduleView } from './components/modules/ScheduleView.tsx';
import { ReportsView } from './components/modules/ReportsView.tsx';
import { BackupView } from './components/modules/BackupView.tsx';
import { SettingsView } from './components/modules/SettingsView.tsx';

function applyThemeToDom(accent: ThemeAccent, colorMode: ColorMode) {
  const root = document.documentElement;
  root.setAttribute('data-accent', accent);
  if (colorMode === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [workspace, setWorkspace] = useState<WorkspaceData | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  const [section, setSection] = useState<NavSection>('dashboard');
  const [reportStudentId, setReportStudentId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notify = useCallback((type: 'success' | 'error' | 'info', message: string) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshData = useCallback(
    async (targetUser: User, silent = false) => {
      setLoadingData(true);
      setLoadError(null);
      try {
        const loaded = await loadAllWorkspaceData(targetUser);
        setWorkspace(loaded);
        applyThemeToDom(loaded.settings.themeAccent, loaded.settings.colorMode);
        if (!silent) notify('success', 'Data berhasil disinkronkan.');
      } catch (err) {
        const raw = err instanceof Error ? err.message : String(err);
        let msg = 'Gagal memuat data dari database.';
        if (raw.toLowerCase().includes('quota exceeded')) {
          msg = 'Kuota harian database tercapai. Akan reset besok (tengah malam waktu Pasifik).';
        } else if (raw.toLowerCase().includes('permission')) {
          msg = 'Akses database ditolak. Pastikan akun Google Anda memiliki email terverifikasi.';
        }
        setLoadError(msg);
        notify('error', msg);
      } finally {
        setLoadingData(false);
      }
    },
    [notify]
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        void refreshData(nextUser, true);
      } else {
        setWorkspace(null);
        applyThemeToDom('navy', 'light');
      }
    });
    return unsub;
  }, [refreshData]);

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user') {
        setAuthError('Jendela login ditutup sebelum selesai.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Browser memblokir popup login. Izinkan popup lalu coba lagi.');
      } else {
        setAuthError('Gagal masuk dengan Google. Silakan coba kembali.');
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      setSection('dashboard');
      notify('info', 'Anda telah keluar dari akun.');
    } catch {
      notify('error', 'Gagal keluar dari akun.');
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
        <div className="space-y-3 text-center">
          <div className="w-8 h-8 border-2 border-slate-300 border-t-slate-900 rounded-full animate-spin mx-auto" />
          <p className="text-xs text-slate-500">Memeriksa sesi masuk...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <LoginView onSignIn={handleSignIn} signingIn={signingIn} error={authError} />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  if (!workspace) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 text-center">
          {loadError ? (
            <>
              <h1 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Tidak dapat memuat ruang kerja
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">{loadError}</p>
              <div className="mt-5 flex items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void refreshData(user, false)}
                  className="px-4 py-2 text-sm font-medium text-white bg-accent rounded-lg cursor-pointer"
                >
                  Coba Lagi
                </button>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="px-4 py-2 text-sm font-medium border border-slate-200 dark:border-slate-700 rounded-lg cursor-pointer"
                >
                  Keluar
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-3 py-4">
              <div className="w-8 h-8 border-2 border-slate-300 border-t-slate-900 dark:border-slate-700 dark:border-t-slate-100 rounded-full animate-spin mx-auto" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Memuat data kelas dari database...
              </p>
            </div>
          )}
        </div>
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </div>
    );
  }

  const uid = user.uid;

  const handleToggleColorMode = async () => {
    const nextMode: ColorMode = workspace.settings.colorMode === 'dark' ? 'light' : 'dark';
    applyThemeToDom(workspace.settings.themeAccent, nextMode);
    const { id: _id, ownerId: _o, ...rest } = workspace.settings;
    const optimistic = { ...workspace.settings, colorMode: nextMode };
    setWorkspace((prev) => (prev ? { ...prev, settings: optimistic } : prev));
    try {
      await saveSettings(uid, { ...rest, colorMode: nextMode });
    } catch {
      notify('error', 'Gagal menyimpan preferensi tema.');
    }
  };

  const handleSeedSample = async () => {
    setSeeding(true);
    try {
      await seedSampleClassData(uid, workspace.settings);
      await refreshData(user, true);
      notify('success', '6 data siswa contoh beserta jadwal, absensi, nilai & catatan berhasil dimuat.');
    } catch {
      notify('error', 'Gagal memuat data contoh.');
    } finally {
      setSeeding(false);
    }
  };

  const handleApplyPresetSubjects = async (level: SchoolLevel) => {
    try {
      const added = await applyPresetSubjectsForLevel(uid, level, workspace.subjects);
      if (added.length === 0) {
        notify('info', `Semua mata pelajaran standar ${level} sudah ada.`);
        return;
      }
      setWorkspace((prev) =>
        prev
          ? {
              ...prev,
              subjects: [...prev.subjects, ...added].sort(
                (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'id')
              ),
            }
          : prev
      );
      notify('success', `${added.length} mata pelajaran standar ${level} berhasil ditambahkan.`);
    } catch {
      notify('error', 'Gagal menambahkan paket mata pelajaran.');
    }
  };

  return (
    <>
      <Layout
        user={user}
        settings={workspace.settings}
        activeSection={section}
        onSelectSection={(next) => {
          setSection(next);
          window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
        }}
        onToggleColorMode={() => void handleToggleColorMode()}
        onRefresh={() => void refreshData(user, false)}
        refreshing={loadingData}
        onSignOut={() => void handleSignOut()}
      >
        {section === 'dashboard' && (
          <DashboardView
            data={workspace}
            onNavigate={setSection}
            onSeedSample={handleSeedSample}
            seeding={seeding}
            onExportFullExcel={async () => {
              await exportFullWorkbookExcel(workspace);
              notify('success', 'Buku kerja Excel lengkap berhasil diunduh.');
            }}
          />
        )}

        {section === 'students' && (
          <StudentsView
            settings={workspace.settings}
            students={workspace.students}
            notify={notify}
            onOpenReport={(stuId) => {
              setReportStudentId(stuId);
              setSection('reports');
            }}
            onSave={async (input, existingId) => {
              const saved = await saveStudent(uid, input, existingId);
              setWorkspace((prev) => {
                if (!prev) return prev;
                const list = existingId
                  ? prev.students.map((s) => (s.id === existingId ? saved : s))
                  : [...prev.students, saved];
                list.sort((a, b) => a.fullName.localeCompare(b.fullName, 'id'));
                return { ...prev, students: list };
              });
              notify(
                'success',
                existingId ? 'Data siswa berhasil diperbarui.' : 'Siswa baru berhasil ditambahkan.'
              );
            }}
            onDelete={async (stu: Student) => {
              const related = {
                attendanceIds: workspace.attendance
                  .filter((a) => a.studentId === stu.id)
                  .map((a) => a.id),
                noteIds: workspace.notes.filter((n) => n.studentId === stu.id).map((n) => n.id),
                violationIds: workspace.violations
                  .filter((v) => v.studentId === stu.id)
                  .map((v) => v.id),
                achievementIds: workspace.achievements
                  .filter((a) => a.studentId === stu.id)
                  .map((a) => a.id),
                gradeIds: workspace.grades.filter((g) => g.studentId === stu.id).map((g) => g.id),
              };
              await deleteStudentAndRelated(uid, stu.id, related);
              setWorkspace((prev) =>
                prev
                  ? {
                      ...prev,
                      students: prev.students.filter((s) => s.id !== stu.id),
                      attendance: prev.attendance.filter((a) => a.studentId !== stu.id),
                      notes: prev.notes.filter((n) => n.studentId !== stu.id),
                      violations: prev.violations.filter((v) => v.studentId !== stu.id),
                      achievements: prev.achievements.filter((a) => a.studentId !== stu.id),
                      grades: prev.grades.filter((g) => g.studentId !== stu.id),
                    }
                  : prev
              );
              notify('success', `Data "${stu.fullName}" berhasil dihapus.`);
            }}
          />
        )}

        {section === 'attendance' && (
          <AttendanceView
            settings={workspace.settings}
            students={workspace.students}
            attendance={workspace.attendance}
            onGoToStudents={() => setSection('students')}
            onSaveBatch={async (
              date: string,
              entries: Array<{ studentId: string; status: AttendanceStatus; note: string }>
            ) => {
              const existingIds = new Set(workspace.attendance.map((a) => a.id));
              const saved = await saveDailyAttendanceBatch(
                uid,
                date,
                workspace.settings.semester,
                workspace.settings.academicYear,
                entries,
                existingIds
              );
              const savedMap = new Map(saved.map((r) => [r.id, r]));
              setWorkspace((prev) => {
                if (!prev) return prev;
                const kept = prev.attendance.filter((a) => !savedMap.has(a.id));
                return { ...prev, attendance: [...kept, ...saved] };
              });
              notify('success', `Absensi ${saved.length} siswa berhasil disimpan.`);
            }}
          />
        )}

        {section === 'attendance-recap' && (
          <AttendanceRecapView
            settings={workspace.settings}
            students={workspace.students}
            attendance={workspace.attendance}
          />
        )}

        {section === 'notes' && (
          <NotesView
            settings={workspace.settings}
            students={workspace.students}
            notes={workspace.notes}
            onGoToStudents={() => setSection('students')}
            onSave={async (input, existingId) => {
              const saved = await saveNote(uid, input, existingId);
              setWorkspace((prev) => {
                if (!prev) return prev;
                const list = existingId
                  ? prev.notes.map((n) => (n.id === existingId ? saved : n))
                  : [saved, ...prev.notes];
                list.sort((a, b) => b.date.localeCompare(a.date));
                return { ...prev, notes: list };
              });
              notify('success', existingId ? 'Catatan diperbarui.' : 'Catatan ditambahkan.');
            }}
            onDelete={async (id) => {
              await deleteNote(uid, id);
              setWorkspace((prev) =>
                prev ? { ...prev, notes: prev.notes.filter((n) => n.id !== id) } : prev
              );
              notify('success', 'Catatan berhasil dihapus.');
            }}
          />
        )}

        {section === 'violations' && (
          <ViolationsView
            settings={workspace.settings}
            students={workspace.students}
            violations={workspace.violations}
            onGoToStudents={() => setSection('students')}
            onSave={async (input, existingId) => {
              const saved = await saveViolation(uid, input, existingId);
              setWorkspace((prev) => {
                if (!prev) return prev;
                const list = existingId
                  ? prev.violations.map((v) => (v.id === existingId ? saved : v))
                  : [saved, ...prev.violations];
                list.sort((a, b) => b.date.localeCompare(a.date));
                return { ...prev, violations: list };
              });
              notify(
                'success',
                existingId ? 'Catatan pembinaan diperbarui.' : 'Pelanggaran berhasil dicatat.'
              );
            }}
            onReopen={async (id) => {
              await reopenViolation(uid, id);
              setWorkspace((prev) =>
                prev
                  ? {
                      ...prev,
                      violations: prev.violations.map((v) =>
                        v.id === id ? { ...v, status: 'Dalam Pembinaan' } : v
                      ),
                    }
                  : prev
              );
              notify('info', 'Status dibuka kembali ke Dalam Pembinaan agar dapat diedit.');
            }}
            onDelete={async (id) => {
              await deleteViolation(uid, id);
              setWorkspace((prev) =>
                prev ? { ...prev, violations: prev.violations.filter((v) => v.id !== id) } : prev
              );
              notify('success', 'Catatan pelanggaran dihapus.');
            }}
          />
        )}

        {section === 'achievements' && (
          <AchievementsView
            settings={workspace.settings}
            students={workspace.students}
            achievements={workspace.achievements}
            onGoToStudents={() => setSection('students')}
            onSave={async (input, existingId) => {
              const saved = await saveAchievement(uid, input, existingId);
              setWorkspace((prev) => {
                if (!prev) return prev;
                const list = existingId
                  ? prev.achievements.map((a) => (a.id === existingId ? saved : a))
                  : [saved, ...prev.achievements];
                list.sort((a, b) => b.date.localeCompare(a.date));
                return { ...prev, achievements: list };
              });
              notify(
                'success',
                existingId ? 'Data prestasi diperbarui.' : 'Prestasi siswa ditambahkan.'
              );
            }}
            onDelete={async (id) => {
              await deleteAchievement(uid, id);
              setWorkspace((prev) =>
                prev
                  ? { ...prev, achievements: prev.achievements.filter((a) => a.id !== id) }
                  : prev
              );
              notify('success', 'Data prestasi dihapus.');
            }}
          />
        )}

        {section === 'grades' && (
          <GradesView
            settings={workspace.settings}
            students={workspace.students}
            subjects={workspace.subjects}
            grades={workspace.grades}
            onGoToStudents={() => setSection('students')}
            onApplyPresetSubjects={() => handleApplyPresetSubjects(workspace.settings.level)}
            onSaveGrade={async (input, existingId) => {
              const saved = await saveGrade(uid, input, existingId);
              setWorkspace((prev) => {
                if (!prev) return prev;
                const exists = prev.grades.some((g) => g.id === saved.id);
                const list = exists
                  ? prev.grades.map((g) => (g.id === saved.id ? saved : g))
                  : [...prev.grades, saved];
                return { ...prev, grades: list };
              });
              notify('success', 'Nilai siswa berhasil disimpan.');
            }}
            onDeleteGrade={async (id) => {
              await deleteGrade(uid, id);
              setWorkspace((prev) =>
                prev ? { ...prev, grades: prev.grades.filter((g) => g.id !== id) } : prev
              );
              notify('success', 'Entri nilai dihapus.');
            }}
            onSaveSubject={async (input, existingId) => {
              const saved = await saveSubject(uid, input, existingId);
              setWorkspace((prev) => {
                if (!prev) return prev;
                const list = existingId
                  ? prev.subjects.map((s) => (s.id === existingId ? saved : s))
                  : [...prev.subjects, saved];
                list.sort(
                  (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'id')
                );
                return { ...prev, subjects: list };
              });
              notify(
                'success',
                existingId ? 'Mata pelajaran diperbarui.' : 'Mata pelajaran ditambahkan.'
              );
            }}
            onDeleteSubject={async (sub: Subject) => {
              const rel = workspace.grades
                .filter((g) => g.subjectId === sub.id)
                .map((g) => g.id);
              await deleteSubjectAndGrades(uid, sub.id, rel);
              setWorkspace((prev) =>
                prev
                  ? {
                      ...prev,
                      subjects: prev.subjects.filter((s) => s.id !== sub.id),
                      grades: prev.grades.filter((g) => g.subjectId !== sub.id),
                    }
                  : prev
              );
              notify('success', `Mata pelajaran "${sub.name}" dihapus.`);
            }}
          />
        )}

        {section === 'schedule' && (
          <ScheduleView
            settings={workspace.settings}
            subjects={workspace.subjects}
            schedules={workspace.schedules}
            onSave={async (input, existingId) => {
              const saved = await saveScheduleSlot(uid, input, existingId);
              setWorkspace((prev) => {
                if (!prev) return prev;
                const list = existingId
                  ? prev.schedules.map((s) => (s.id === existingId ? saved : s))
                  : [...prev.schedules, saved];
                return { ...prev, schedules: list };
              });
              notify('success', existingId ? 'Jadwal diperbarui.' : 'Sesi jadwal ditambahkan.');
            }}
            onDelete={async (id) => {
              await deleteScheduleSlot(uid, id);
              setWorkspace((prev) =>
                prev ? { ...prev, schedules: prev.schedules.filter((s) => s.id !== id) } : prev
              );
              notify('success', 'Sesi jadwal dihapus.');
            }}
          />
        )}

        {section === 'reports' && (
          <ReportsView
            data={workspace}
            initialStudentId={reportStudentId}
            onGoToStudents={() => setSection('students')}
          />
        )}

        {section === 'backup' && (
          <BackupView
            data={workspace}
            notify={notify}
            onRestore={async (rawJson, mode) => {
              await restoreWorkspaceFromBackup(uid, rawJson, mode, workspace);
              await refreshData(user, true);
              notify('success', 'Data backup berhasil dipulihkan ke database online.');
            }}
          />
        )}

        {section === 'settings' && (
          <SettingsView
            settings={workspace.settings}
            hasStudents={workspace.students.length > 0}
            notify={notify}
            onPreviewTheme={applyThemeToDom}
            onApplyPresetSubjects={handleApplyPresetSubjects}
            onSeedSample={handleSeedSample}
            onSave={async (input) => {
              const saved = await saveSettings(uid, input);
              setWorkspace((prev) => (prev ? { ...prev, settings: saved } : prev));
              applyThemeToDom(saved.themeAccent, saved.colorMode);
              notify('success', 'Pengaturan sekolah & tampilan berhasil disimpan.');
            }}
          />
        )}
      </Layout>
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
