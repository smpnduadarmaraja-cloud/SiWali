import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase.ts';
import {
  achievementInputSchema,
  attendanceInputSchema,
  backupFileSchema,
  computeFinalScore,
  computePredicate,
  getTodayIso,
  gradeInputSchema,
  noteInputSchema,
  scheduleInputSchema,
  settingsInputSchema,
  studentInputSchema,
  subjectInputSchema,
  violationInputSchema,
} from './validation.ts';
import {
  createDefaultSettings,
  DEFAULT_SUBJECTS_BY_LEVEL,
  type AchievementRecord,
  type AttendanceRecord,
  type AttendanceStatus,
  type DevelopmentNote,
  type GradeRecord,
  type ScheduleSlot,
  type SchoolLevel,
  type SchoolSettings,
  type Student,
  type Subject,
  type ViolationRecord,
  type WorkspaceData,
} from '../types/index.ts';

function userPath(uid: string, sub?: string, id?: string): string {
  if (!sub) return `users/${uid}`;
  if (!id) return `users/${uid}/${sub}`;
  return `users/${uid}/${sub}/${id}`;
}

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

async function commitInChunks(
  ops: Array<(batch: ReturnType<typeof writeBatch>) => void>,
  pathLabel: string
): Promise<void> {
  const CHUNK_SIZE = 350;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    const slice = ops.slice(i, i + CHUNK_SIZE);
    for (const op of slice) {
      op(batch);
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, pathLabel);
    }
  }
}

export async function ensureUserWorkspace(user: User): Promise<SchoolSettings> {
  const uid = user.uid;
  const rootPath = userPath(uid);
  const rootRef = doc(db, 'users', uid);

  try {
    const snap = await getDoc(rootRef);
    if (!snap.exists()) {
      await setDoc(rootRef, {
        ownerId: uid,
        email: (user.email || 'user@example.com').slice(0, 200),
        displayName: (user.displayName || '').slice(0, 120),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existing = snap.data();
      const email = (user.email || existing.email || '').slice(0, 200);
      const displayName = (user.displayName || existing.displayName || '').slice(0, 120);
      if (existing.email !== email || existing.displayName !== displayName) {
        await updateDoc(rootRef, {
          email,
          displayName,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, rootPath);
  }

  const settingsRef = doc(db, 'users', uid, 'settings', 'default');
  const sPath = userPath(uid, 'settings', 'default');
  try {
    const sSnap = await getDoc(settingsRef);
    if (!sSnap.exists()) {
      const defaults = createDefaultSettings(uid, user.displayName, user.email);
      const { id: _id, ownerId: _ownerId, ...raw } = defaults;
      const validated = settingsInputSchema.parse(raw);
      await setDoc(settingsRef, {
        ownerId: uid,
        ...validated,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return defaults;
    }
    const d = sSnap.data();
    return {
      id: 'default',
      ownerId: uid,
      schoolName: d.schoolName ?? 'Sekolah',
      schoolNpsn: d.schoolNpsn ?? '',
      schoolAddress: d.schoolAddress ?? '',
      schoolPhone: d.schoolPhone ?? '',
      schoolEmail: d.schoolEmail ?? '',
      cityName: d.cityName ?? '',
      principalName: d.principalName ?? '',
      principalNip: d.principalNip ?? '',
      logoUrl: d.logoUrl ?? '',
      level: d.level ?? 'SMP',
      className: d.className ?? 'VII-A',
      teacherName: d.teacherName ?? 'Wali Kelas',
      teacherNip: d.teacherNip ?? '',
      semester: d.semester ?? 'Ganjil',
      academicYear: d.academicYear ?? '2026/2027',
      themeAccent: d.themeAccent ?? 'navy',
      colorMode: d.colorMode ?? 'light',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, sPath);
  }
}

async function fetchScopedCollection<T>(
  uid: string,
  sub: string,
  maxItems: number
): Promise<T[]> {
  const path = userPath(uid, sub);
  try {
    const q = query(
      collection(db, 'users', uid, sub),
      where('ownerId', '==', uid),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      ...(d.data() as Omit<T, 'id'>),
      id: d.id,
    })) as T[];
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadAllWorkspaceData(user: User): Promise<WorkspaceData> {
  const settings = await ensureUserWorkspace(user);
  const uid = user.uid;

  const [students, attendance, notes, violations, achievements, subjects, grades, schedules] =
    await Promise.all([
      fetchScopedCollection<Student>(uid, 'students', 200),
      fetchScopedCollection<AttendanceRecord>(uid, 'attendance', 2000),
      fetchScopedCollection<DevelopmentNote>(uid, 'notes', 500),
      fetchScopedCollection<ViolationRecord>(uid, 'violations', 500),
      fetchScopedCollection<AchievementRecord>(uid, 'achievements', 500),
      fetchScopedCollection<Subject>(uid, 'subjects', 100),
      fetchScopedCollection<GradeRecord>(uid, 'grades', 2000),
      fetchScopedCollection<ScheduleSlot>(uid, 'schedules', 150),
    ]);

  students.sort((a, b) => a.fullName.localeCompare(b.fullName, 'id'));
  subjects.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'id'));
  notes.sort((a, b) => b.date.localeCompare(a.date));
  violations.sort((a, b) => b.date.localeCompare(a.date));
  achievements.sort((a, b) => b.date.localeCompare(a.date));

  return {
    settings,
    students,
    attendance,
    notes,
    violations,
    achievements,
    subjects,
    grades,
    schedules,
  };
}

// Settings
export async function saveSettings(
  uid: string,
  input: Omit<SchoolSettings, 'id' | 'ownerId'>
): Promise<SchoolSettings> {
  const validated = settingsInputSchema.parse(input);
  const path = userPath(uid, 'settings', 'default');
  try {
    const ref = doc(db, 'users', uid, 'settings', 'default');
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, { ...validated, updatedAt: serverTimestamp() });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        ...validated,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return { id: 'default', ownerId: uid, ...validated };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// Students
export async function saveStudent(
  uid: string,
  input: Omit<Student, 'id' | 'ownerId'>,
  existingId?: string
): Promise<Student> {
  const validated = studentInputSchema.parse(input);
  const id = existingId || generateId('stu');
  const path = userPath(uid, 'students', id);
  try {
    const ref = doc(db, 'users', uid, 'students', id);
    if (existingId) {
      await updateDoc(ref, { ...validated, updatedAt: serverTimestamp() });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        ...validated,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return { id, ownerId: uid, ...validated };
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteStudentAndRelated(
  uid: string,
  studentId: string,
  related: {
    attendanceIds: string[];
    noteIds: string[];
    violationIds: string[];
    achievementIds: string[];
    gradeIds: string[];
  }
): Promise<void> {
  const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
  for (const id of related.attendanceIds) {
    ops.push((b) => b.delete(doc(db, 'users', uid, 'attendance', id)));
  }
  for (const id of related.noteIds) {
    ops.push((b) => b.delete(doc(db, 'users', uid, 'notes', id)));
  }
  for (const id of related.violationIds) {
    ops.push((b) => b.delete(doc(db, 'users', uid, 'violations', id)));
  }
  for (const id of related.achievementIds) {
    ops.push((b) => b.delete(doc(db, 'users', uid, 'achievements', id)));
  }
  for (const id of related.gradeIds) {
    ops.push((b) => b.delete(doc(db, 'users', uid, 'grades', id)));
  }
  ops.push((b) => b.delete(doc(db, 'users', uid, 'students', studentId)));
  await commitInChunks(ops, userPath(uid, 'students', studentId));
}

// Daily Attendance (Batch upsert respecting immutable createdAt)
export async function saveDailyAttendanceBatch(
  uid: string,
  date: string,
  semester: 'Ganjil' | 'Genap',
  academicYear: string,
  entries: Array<{ studentId: string; status: AttendanceStatus; note: string }>,
  existingIds: Set<string>
): Promise<AttendanceRecord[]> {
  const month = date.slice(0, 7);
  const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
  const saved: AttendanceRecord[] = [];

  for (const entry of entries) {
    const id = `${date}_${entry.studentId}`;
    const validated = attendanceInputSchema.parse({
      studentId: entry.studentId,
      date,
      month,
      semester,
      academicYear,
      status: entry.status,
      note: entry.note,
    });
    const ref = doc(db, 'users', uid, 'attendance', id);
    if (existingIds.has(id)) {
      ops.push((b) =>
        b.update(ref, {
          status: validated.status,
          note: validated.note,
          semester: validated.semester,
          academicYear: validated.academicYear,
          month: validated.month,
          updatedAt: serverTimestamp(),
        })
      );
    } else {
      ops.push((b) =>
        b.set(ref, {
          ownerId: uid,
          ...validated,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }
    saved.push({ id, ownerId: uid, ...validated });
  }

  await commitInChunks(ops, userPath(uid, 'attendance'));
  return saved;
}

export async function deleteAttendanceRecord(uid: string, id: string): Promise<void> {
  const path = userPath(uid, 'attendance', id);
  try {
    await deleteDoc(doc(db, 'users', uid, 'attendance', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Development Notes
export async function saveNote(
  uid: string,
  input: Omit<DevelopmentNote, 'id' | 'ownerId'>,
  existingId?: string
): Promise<DevelopmentNote> {
  const validated = noteInputSchema.parse(input);
  const id = existingId || generateId('note');
  const path = userPath(uid, 'notes', id);
  try {
    const ref = doc(db, 'users', uid, 'notes', id);
    if (existingId) {
      await updateDoc(ref, { ...validated, updatedAt: serverTimestamp() });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        ...validated,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return { id, ownerId: uid, ...validated };
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteNote(uid: string, id: string): Promise<void> {
  const path = userPath(uid, 'notes', id);
  try {
    await deleteDoc(doc(db, 'users', uid, 'notes', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Violations
export async function saveViolation(
  uid: string,
  input: Omit<ViolationRecord, 'id' | 'ownerId'>,
  existingId?: string
): Promise<ViolationRecord> {
  const validated = violationInputSchema.parse(input);
  const id = existingId || generateId('vio');
  const path = userPath(uid, 'violations', id);
  try {
    const ref = doc(db, 'users', uid, 'violations', id);
    if (existingId) {
      await updateDoc(ref, { ...validated, updatedAt: serverTimestamp() });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        ...validated,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return { id, ownerId: uid, ...validated };
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function reopenViolation(uid: string, id: string): Promise<void> {
  const path = userPath(uid, 'violations', id);
  try {
    await updateDoc(doc(db, 'users', uid, 'violations', id), {
      status: 'Dalam Pembinaan',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteViolation(uid: string, id: string): Promise<void> {
  const path = userPath(uid, 'violations', id);
  try {
    await deleteDoc(doc(db, 'users', uid, 'violations', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Achievements
export async function saveAchievement(
  uid: string,
  input: Omit<AchievementRecord, 'id' | 'ownerId'>,
  existingId?: string
): Promise<AchievementRecord> {
  const validated = achievementInputSchema.parse(input);
  const id = existingId || generateId('ach');
  const path = userPath(uid, 'achievements', id);
  try {
    const ref = doc(db, 'users', uid, 'achievements', id);
    if (existingId) {
      await updateDoc(ref, { ...validated, updatedAt: serverTimestamp() });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        ...validated,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return { id, ownerId: uid, ...validated };
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteAchievement(uid: string, id: string): Promise<void> {
  const path = userPath(uid, 'achievements', id);
  try {
    await deleteDoc(doc(db, 'users', uid, 'achievements', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Subjects
export async function saveSubject(
  uid: string,
  input: Omit<Subject, 'id' | 'ownerId'>,
  existingId?: string
): Promise<Subject> {
  const validated = subjectInputSchema.parse(input);
  const id = existingId || generateId('sub');
  const path = userPath(uid, 'subjects', id);
  try {
    const ref = doc(db, 'users', uid, 'subjects', id);
    if (existingId) {
      await updateDoc(ref, { ...validated, updatedAt: serverTimestamp() });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        ...validated,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return { id, ownerId: uid, ...validated };
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteSubjectAndGrades(
  uid: string,
  subjectId: string,
  relatedGradeIds: string[]
): Promise<void> {
  const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
  for (const id of relatedGradeIds) {
    ops.push((b) => b.delete(doc(db, 'users', uid, 'grades', id)));
  }
  ops.push((b) => b.delete(doc(db, 'users', uid, 'subjects', subjectId)));
  await commitInChunks(ops, userPath(uid, 'subjects', subjectId));
}

export async function applyPresetSubjectsForLevel(
  uid: string,
  level: SchoolLevel,
  existingSubjects: Subject[]
): Promise<Subject[]> {
  const presets = DEFAULT_SUBJECTS_BY_LEVEL[level];
  const existingCodes = new Set(existingSubjects.map((s) => s.code.toUpperCase()));
  const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
  const created: Subject[] = [];
  let sortOrder = existingSubjects.length + 1;

  for (const p of presets) {
    if (existingCodes.has(p.code.toUpperCase())) continue;
    const id = generateId('sub');
    const validated = subjectInputSchema.parse({
      code: p.code,
      name: p.name,
      teacherName: '',
      kkm: p.kkm,
      category: p.category,
      sortOrder,
    });
    sortOrder += 1;
    ops.push((b) =>
      b.set(doc(db, 'users', uid, 'subjects', id), {
        ownerId: uid,
        ...validated,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    created.push({ id, ownerId: uid, ...validated });
  }

  if (ops.length > 0) {
    await commitInChunks(ops, userPath(uid, 'subjects'));
  }
  return created;
}

// Grades
export function makeGradeDocId(
  academicYear: string,
  semester: 'Ganjil' | 'Genap',
  studentId: string,
  subjectId: string
): string {
  const ay = academicYear.replace('/', '-');
  return `${ay}_${semester}_${studentId}_${subjectId}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export async function saveGrade(
  uid: string,
  input: Omit<GradeRecord, 'id' | 'ownerId'>,
  existingId?: string
): Promise<GradeRecord> {
  const validated = gradeInputSchema.parse(input);
  const id =
    existingId ||
    makeGradeDocId(validated.academicYear, validated.semester, validated.studentId, validated.subjectId);
  const path = userPath(uid, 'grades', id);
  try {
    const ref = doc(db, 'users', uid, 'grades', id);
    if (existingId) {
      await updateDoc(ref, {
        semester: validated.semester,
        academicYear: validated.academicYear,
        dailyAvg: validated.dailyAvg,
        assignmentAvg: validated.assignmentAvg,
        midterm: validated.midterm,
        finalExam: validated.finalExam,
        practical: validated.practical,
        finalScore: validated.finalScore,
        predicate: validated.predicate,
        description: validated.description,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        ...validated,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return { id, ownerId: uid, ...validated };
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteGrade(uid: string, id: string): Promise<void> {
  const path = userPath(uid, 'grades', id);
  try {
    await deleteDoc(doc(db, 'users', uid, 'grades', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Schedules
export async function saveScheduleSlot(
  uid: string,
  input: Omit<ScheduleSlot, 'id' | 'ownerId'>,
  existingId?: string
): Promise<ScheduleSlot> {
  const validated = scheduleInputSchema.parse(input);
  const id = existingId || generateId('sch');
  const path = userPath(uid, 'schedules', id);
  try {
    const ref = doc(db, 'users', uid, 'schedules', id);
    if (existingId) {
      await updateDoc(ref, { ...validated, updatedAt: serverTimestamp() });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        ...validated,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return { id, ownerId: uid, ...validated };
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteScheduleSlot(uid: string, id: string): Promise<void> {
  const path = userPath(uid, 'schedules', id);
  try {
    await deleteDoc(doc(db, 'users', uid, 'schedules', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Backup & Restore
export function buildBackupPayload(data: WorkspaceData) {
  const stripMeta = <T extends { ownerId: string }>(obj: T) => {
    const { ownerId: _o, ...rest } = obj;
    return rest;
  };
  const { id: _sid, ownerId: _so, ...settingsClean } = data.settings;
  return {
    app: 'SiWali' as const,
    version: 1 as const,
    exportedAt: new Date().toISOString(),
    data: {
      settings: settingsClean,
      students: data.students.map(stripMeta),
      subjects: data.subjects.map(stripMeta),
      schedules: data.schedules.map(stripMeta),
      attendance: data.attendance.map(stripMeta),
      notes: data.notes.map(stripMeta),
      violations: data.violations.map(stripMeta),
      achievements: data.achievements.map(stripMeta),
      grades: data.grades.map(stripMeta),
    },
  };
}

export async function restoreWorkspaceFromBackup(
  uid: string,
  rawJson: unknown,
  mode: 'merge' | 'replace',
  currentData: WorkspaceData
): Promise<void> {
  const parsed = backupFileSchema.parse(rawJson);
  const bData = parsed.data;

  if (mode === 'replace') {
    // Delete child collections first, then parents
    const deleteOps: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
    for (const r of currentData.attendance)
      deleteOps.push((b) => b.delete(doc(db, 'users', uid, 'attendance', r.id)));
    for (const r of currentData.notes)
      deleteOps.push((b) => b.delete(doc(db, 'users', uid, 'notes', r.id)));
    for (const r of currentData.violations)
      deleteOps.push((b) => b.delete(doc(db, 'users', uid, 'violations', r.id)));
    for (const r of currentData.achievements)
      deleteOps.push((b) => b.delete(doc(db, 'users', uid, 'achievements', r.id)));
    for (const r of currentData.grades)
      deleteOps.push((b) => b.delete(doc(db, 'users', uid, 'grades', r.id)));
    for (const r of currentData.schedules)
      deleteOps.push((b) => b.delete(doc(db, 'users', uid, 'schedules', r.id)));
    for (const r of currentData.students)
      deleteOps.push((b) => b.delete(doc(db, 'users', uid, 'students', r.id)));
    for (const r of currentData.subjects)
      deleteOps.push((b) => b.delete(doc(db, 'users', uid, 'subjects', r.id)));
    if (deleteOps.length > 0) {
      await commitInChunks(deleteOps, userPath(uid));
    }
  }

  const existingStudentIds = new Set(mode === 'replace' ? [] : currentData.students.map((s) => s.id));
  const existingSubjectIds = new Set(mode === 'replace' ? [] : currentData.subjects.map((s) => s.id));
  const existingScheduleIds = new Set(mode === 'replace' ? [] : currentData.schedules.map((s) => s.id));
  const existingAttendanceIds = new Set(mode === 'replace' ? [] : currentData.attendance.map((s) => s.id));
  const existingNoteIds = new Set(mode === 'replace' ? [] : currentData.notes.map((s) => s.id));
  const existingViolationIds = new Set(mode === 'replace' ? [] : currentData.violations.map((s) => s.id));
  const existingAchievementIds = new Set(
    mode === 'replace' ? [] : currentData.achievements.map((s) => s.id)
  );
  const existingGradeIds = new Set(mode === 'replace' ? [] : currentData.grades.map((s) => s.id));

  if (bData.settings) {
    await saveSettings(uid, bData.settings);
  }

  // Phase 1: Commit parent docs (students, subjects, schedules) first so exists() rules pass
  const parentOps: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
  const validStudentIds = new Set(existingStudentIds);
  const validSubjectIds = new Set(existingSubjectIds);

  for (const stu of bData.students) {
    const { id, ...fields } = stu;
    validStudentIds.add(id);
    const ref = doc(db, 'users', uid, 'students', id);
    if (existingStudentIds.has(id)) {
      parentOps.push((b) => b.update(ref, { ...fields, updatedAt: serverTimestamp() }));
    } else {
      parentOps.push((b) =>
        b.set(ref, { ownerId: uid, ...fields, createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
      );
    }
  }

  for (const sub of bData.subjects) {
    const { id, ...fields } = sub;
    validSubjectIds.add(id);
    const ref = doc(db, 'users', uid, 'subjects', id);
    if (existingSubjectIds.has(id)) {
      parentOps.push((b) => b.update(ref, { ...fields, updatedAt: serverTimestamp() }));
    } else {
      parentOps.push((b) =>
        b.set(ref, { ownerId: uid, ...fields, createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
      );
    }
  }

  for (const sch of bData.schedules) {
    const { id, ...fields } = sch;
    const ref = doc(db, 'users', uid, 'schedules', id);
    if (existingScheduleIds.has(id)) {
      parentOps.push((b) => b.update(ref, { ...fields, updatedAt: serverTimestamp() }));
    } else {
      parentOps.push((b) =>
        b.set(ref, { ownerId: uid, ...fields, createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
      );
    }
  }

  if (parentOps.length > 0) {
    await commitInChunks(parentOps, userPath(uid, 'students'));
  }

  // Phase 2: Commit child records (filtering out any orphaned references defensively)
  const childOps: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

  for (const att of bData.attendance) {
    if (!validStudentIds.has(att.studentId)) continue;
    const { id, ...fields } = att;
    const ref = doc(db, 'users', uid, 'attendance', id);
    if (existingAttendanceIds.has(id)) {
      childOps.push((b) =>
        b.update(ref, {
          status: fields.status,
          note: fields.note,
          semester: fields.semester,
          academicYear: fields.academicYear,
          month: fields.month,
          updatedAt: serverTimestamp(),
        })
      );
    } else {
      childOps.push((b) =>
        b.set(ref, { ownerId: uid, ...fields, createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
      );
    }
  }

  for (const note of bData.notes) {
    if (!validStudentIds.has(note.studentId)) continue;
    const { id, ...fields } = note;
    const ref = doc(db, 'users', uid, 'notes', id);
    if (existingNoteIds.has(id)) {
      childOps.push((b) => b.update(ref, { ...fields, updatedAt: serverTimestamp() }));
    } else {
      childOps.push((b) =>
        b.set(ref, { ownerId: uid, ...fields, createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
      );
    }
  }

  for (const vio of bData.violations) {
    if (!validStudentIds.has(vio.studentId)) continue;
    const { id, ...fields } = vio;
    const ref = doc(db, 'users', uid, 'violations', id);
    if (existingViolationIds.has(id)) {
      // Skip updating already closed violation in merge mode to respect terminal lock
      const cur = currentData.violations.find((x) => x.id === id);
      if (cur?.status === 'Selesai') continue;
      childOps.push((b) => b.update(ref, { ...fields, updatedAt: serverTimestamp() }));
    } else {
      childOps.push((b) =>
        b.set(ref, { ownerId: uid, ...fields, createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
      );
    }
  }

  for (const ach of bData.achievements) {
    if (!validStudentIds.has(ach.studentId)) continue;
    const { id, ...fields } = ach;
    const ref = doc(db, 'users', uid, 'achievements', id);
    if (existingAchievementIds.has(id)) {
      childOps.push((b) => b.update(ref, { ...fields, updatedAt: serverTimestamp() }));
    } else {
      childOps.push((b) =>
        b.set(ref, { ownerId: uid, ...fields, createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
      );
    }
  }

  for (const grd of bData.grades) {
    if (!validStudentIds.has(grd.studentId) || !validSubjectIds.has(grd.subjectId)) continue;
    const { id, ...fields } = grd;
    const ref = doc(db, 'users', uid, 'grades', id);
    if (existingGradeIds.has(id)) {
      childOps.push((b) =>
        b.update(ref, {
          semester: fields.semester,
          academicYear: fields.academicYear,
          dailyAvg: fields.dailyAvg,
          assignmentAvg: fields.assignmentAvg,
          midterm: fields.midterm,
          finalExam: fields.finalExam,
          practical: fields.practical,
          finalScore: fields.finalScore,
          predicate: fields.predicate,
          description: fields.description,
          updatedAt: serverTimestamp(),
        })
      );
    } else {
      childOps.push((b) =>
        b.set(ref, { ownerId: uid, ...fields, createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
      );
    }
  }

  if (childOps.length > 0) {
    await commitInChunks(childOps, userPath(uid));
  }
}

// Explicit user-triggered sample data loader (never called automatically on mount)
export async function seedSampleClassData(uid: string, settings: SchoolSettings): Promise<void> {
  const sampleStudents: Array<Omit<Student, 'ownerId'>> = [
    {
      id: 'demo_stu_01',
      nis: '2627001',
      nisn: '0134829101',
      fullName: 'Ahmad Fauzan Pratama',
      gender: 'L',
      birthPlace: 'Sumedang',
      birthDate: '2013-04-12',
      religion: 'Islam',
      address: 'Dusun Sukamaju RT 02/RW 01, Darmaraja',
      phone: '081224109811',
      photoUrl: '',
      status: 'Aktif',
      fatherName: 'Hendra Pratama',
      fatherJob: 'Wiraswasta',
      fatherPhone: '081224109800',
      motherName: 'Siti Aminah',
      motherJob: 'Ibu Rumah Tangga',
      motherPhone: '081320994412',
      guardianName: '',
      guardianPhone: '',
      parentAddress: 'Dusun Sukamaju RT 02/RW 01, Darmaraja',
      notes: 'Ketua kelas yang disiplin dan komunikatif.',
    },
    {
      id: 'demo_stu_02',
      nis: '2627002',
      nisn: '0134829102',
      fullName: 'Alya Putri Ramadhani',
      gender: 'P',
      birthPlace: 'Bandung',
      birthDate: '2013-07-24',
      religion: 'Islam',
      address: 'Jl. Raya Darmaraja No. 45',
      phone: '085294001122',
      photoUrl: '',
      status: 'Aktif',
      fatherName: 'Dedi Kurniawan',
      fatherJob: 'ASN / Guru',
      fatherPhone: '081220445566',
      motherName: 'Rina Marlina',
      motherJob: 'Pedagang',
      motherPhone: '081220445577',
      guardianName: '',
      guardianPhone: '',
      parentAddress: 'Jl. Raya Darmaraja No. 45',
      notes: 'Aktif di ekstrakurikuler KIR dan olimpiade IPA.',
    },
    {
      id: 'demo_stu_03',
      nis: '2627003',
      nisn: '0134829103',
      fullName: 'Bagas Aditya Nugraha',
      gender: 'L',
      birthPlace: 'Sumedang',
      birthDate: '2013-02-08',
      religion: 'Islam',
      address: 'Desa Cipaku RT 04/RW 02, Darmaraja',
      phone: '085721330019',
      photoUrl: '',
      status: 'Aktif',
      fatherName: 'Agus Nugraha',
      fatherJob: 'Petani',
      fatherPhone: '085721330010',
      motherName: 'Yeti Suryati',
      motherJob: 'Ibu Rumah Tangga',
      motherPhone: '085721330011',
      guardianName: '',
      guardianPhone: '',
      parentAddress: 'Desa Cipaku RT 04/RW 02, Darmaraja',
      notes: 'Berbakat di bidang olahraga futsal dan atletik.',
    },
    {
      id: 'demo_stu_04',
      nis: '2627004',
      nisn: '0134829104',
      fullName: 'Citra Dewi Lestari',
      gender: 'P',
      birthPlace: 'Garut',
      birthDate: '2013-09-17',
      religion: 'Islam',
      address: 'Perum Bumi Asri Blok C3, Darmaraja',
      phone: '081394228801',
      photoUrl: '',
      status: 'Aktif',
      fatherName: 'Bambang Suryana',
      fatherJob: 'Karyawan Swasta',
      fatherPhone: '081394228800',
      motherName: 'Lilis Kholisah',
      motherJob: 'Perawat',
      motherPhone: '081394228802',
      guardianName: '',
      guardianPhone: '',
      parentAddress: 'Perum Bumi Asri Blok C3, Darmaraja',
      notes: 'Sekretaris kelas, rapi dalam pencatatan.',
    },
    {
      id: 'demo_stu_05',
      nis: '2627005',
      nisn: '0134829105',
      fullName: 'Dimas Arya Saputra',
      gender: 'L',
      birthPlace: 'Sumedang',
      birthDate: '2012-11-30',
      religion: 'Islam',
      address: 'Desa Cikeusi RT 01/RW 03, Darmaraja',
      phone: '082115678902',
      photoUrl: '',
      status: 'Aktif',
      fatherName: 'Asep Saepudin',
      fatherJob: 'Buruh Harian',
      fatherPhone: '082115678901',
      motherName: 'Neneng Rohayati',
      motherJob: 'Ibu Rumah Tangga',
      motherPhone: '',
      guardianName: '',
      guardianPhone: '',
      parentAddress: 'Desa Cikeusi RT 01/RW 03, Darmaraja',
      notes: 'Perlu pendampingan tambahan pada mata pelajaran Matematika.',
    },
    {
      id: 'demo_stu_06',
      nis: '2627006',
      nisn: '0134829106',
      fullName: 'Nadia Khairunnisa',
      gender: 'P',
      birthPlace: 'Sumedang',
      birthDate: '2013-05-03',
      religion: 'Islam',
      address: 'Dusun Babakan RT 03/RW 01, Darmaraja',
      phone: '085316220988',
      photoUrl: '',
      status: 'Aktif',
      fatherName: 'Ujang Supriatna',
      fatherJob: 'Pedagang',
      fatherPhone: '085316220900',
      motherName: 'Ai Kartika',
      motherJob: 'Penjahit',
      motherPhone: '085316220901',
      guardianName: '',
      guardianPhone: '',
      parentAddress: 'Dusun Babakan RT 03/RW 01, Darmaraja',
      notes: 'Unggul dalam Bahasa Indonesia dan seni baca puisi.',
    },
  ];

  const presetList = DEFAULT_SUBJECTS_BY_LEVEL[settings.level].slice(0, 6);
  const sampleSubjects: Array<Omit<Subject, 'ownerId'>> = presetList.map((p, idx) => ({
    id: `demo_sub_0${idx + 1}`,
    code: p.code,
    name: p.name,
    teacherName: idx === 0 ? settings.teacherName : `Guru ${p.code}`,
    kkm: p.kkm,
    category: p.category,
    sortOrder: idx + 1,
  }));

  const parentOps: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
  for (const s of sampleStudents) {
    const { id, ...fields } = s;
    parentOps.push((b) =>
      b.set(doc(db, 'users', uid, 'students', id), {
        ownerId: uid,
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  }
  for (const sub of sampleSubjects) {
    const { id, ...fields } = sub;
    parentOps.push((b) =>
      b.set(doc(db, 'users', uid, 'subjects', id), {
        ownerId: uid,
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  }

  const sampleSchedules: Array<Omit<ScheduleSlot, 'ownerId'>> = [
    { id: 'demo_sch_01', day: 'Senin', periodNumber: 1, startTime: '07:00', endTime: '07:45', subjectId: '', subjectName: 'Upacara Bendera', teacherName: settings.teacherName, room: 'Lapangan', isBreak: false, notes: 'Wajib seragam lengkap' },
    { id: 'demo_sch_02', day: 'Senin', periodNumber: 2, startTime: '07:45', endTime: '09:05', subjectId: sampleSubjects[2]?.id || '', subjectName: sampleSubjects[2]?.name || 'Bahasa Indonesia', teacherName: sampleSubjects[2]?.teacherName || '', room: settings.className, isBreak: false, notes: '' },
    { id: 'demo_sch_03', day: 'Senin', periodNumber: 3, startTime: '09:05', endTime: '09:30', subjectId: '', subjectName: 'Istirahat Pertama', teacherName: '', room: '', isBreak: true, notes: '' },
    { id: 'demo_sch_04', day: 'Senin', periodNumber: 4, startTime: '09:30', endTime: '10:50', subjectId: sampleSubjects[3]?.id || '', subjectName: sampleSubjects[3]?.name || 'Matematika', teacherName: sampleSubjects[3]?.teacherName || '', room: settings.className, isBreak: false, notes: '' },
    { id: 'demo_sch_05', day: 'Selasa', periodNumber: 1, startTime: '07:00', endTime: '08:20', subjectId: sampleSubjects[0]?.id || '', subjectName: sampleSubjects[0]?.name || 'Agama', teacherName: sampleSubjects[0]?.teacherName || '', room: settings.className, isBreak: false, notes: '' },
    { id: 'demo_sch_06', day: 'Selasa', periodNumber: 2, startTime: '08:20', endTime: '09:40', subjectId: sampleSubjects[4]?.id || '', subjectName: sampleSubjects[4]?.name || 'IPA', teacherName: sampleSubjects[4]?.teacherName || '', room: 'Lab IPA', isBreak: false, notes: '' },
    { id: 'demo_sch_07', day: 'Rabu', periodNumber: 1, startTime: '07:00', endTime: '08:20', subjectId: sampleSubjects[1]?.id || '', subjectName: sampleSubjects[1]?.name || 'Pendidikan Pancasila', teacherName: sampleSubjects[1]?.teacherName || '', room: settings.className, isBreak: false, notes: '' },
    { id: 'demo_sch_08', day: 'Kamis', periodNumber: 1, startTime: '07:00', endTime: '08:20', subjectId: sampleSubjects[3]?.id || '', subjectName: sampleSubjects[3]?.name || 'Matematika', teacherName: sampleSubjects[3]?.teacherName || '', room: settings.className, isBreak: false, notes: '' },
    { id: 'demo_sch_09', day: 'Jumat', periodNumber: 1, startTime: '07:00', endTime: '08:20', subjectId: sampleSubjects[5]?.id || '', subjectName: sampleSubjects[5]?.name || 'PJOK', teacherName: sampleSubjects[5]?.teacherName || '', room: 'Lapangan', isBreak: false, notes: '' },
  ];
  for (const sch of sampleSchedules) {
    const { id, ...fields } = sch;
    parentOps.push((b) =>
      b.set(doc(db, 'users', uid, 'schedules', id), {
        ownerId: uid,
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  }
  await commitInChunks(parentOps, userPath(uid, 'students'));

  // Phase 2: Attendance (last 5 school days), notes, violations, achievements, grades
  const childOps: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
  const today = new Date();
  const pastDates: string[] = [];
  for (let i = 0; i < 10 && pastDates.length < 5; i++) {
    const dt = new Date(today);
    dt.setDate(today.getDate() - i);
    if (dt.getDay() === 0) continue;
    const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    pastDates.push(iso);
  }

  pastDates.forEach((dt, dIdx) => {
    sampleStudents.forEach((stu, sIdx) => {
      let status: AttendanceStatus = 'Hadir';
      let note = '';
      if (dIdx === 0 && sIdx === 2) {
        status = 'Sakit';
        note = 'Surat keterangan orang tua (demam ringan)';
      } else if (dIdx === 1 && sIdx === 4) {
        status = 'Alpa';
        note = 'Belum ada konfirmasi dari orang tua';
      } else if (dIdx === 2 && sIdx === 5) {
        status = 'Izin';
        note = 'Mengikuti lomba baca puisi tingkat kabupaten';
      } else if (dIdx === 3 && sIdx === 2) {
        status = 'Sakit';
        note = 'Istirahat di rumah';
      }
      const id = `${dt}_${stu.id}`;
      childOps.push((b) =>
        b.set(doc(db, 'users', uid, 'attendance', id), {
          ownerId: uid,
          studentId: stu.id,
          date: dt,
          month: dt.slice(0, 7),
          semester: settings.semester,
          academicYear: settings.academicYear,
          status,
          note,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    });
  });

  const todayIso = getTodayIso();
  const sampleNotes = [
    {
      id: 'demo_note_01',
      studentId: 'demo_stu_02',
      date: todayIso,
      category: 'Akademik' as const,
      title: 'Peningkatan konsisten pada proyek sains',
      description: 'Menunjukkan inisiatif tinggi saat praktikum kelompok dan mampu mempresentasikan hasil pengamatan dengan runtut.',
      followUp: 'Direkomendasikan mengikuti pembinaan OSN tingkat kabupaten.',
    },
    {
      id: 'demo_note_02',
      studentId: 'demo_stu_05',
      date: pastDates[1] || todayIso,
      category: 'Akademik' as const,
      title: 'Membutuhkan penguatan berhitung dasar',
      description: 'Masih memerlukan waktu lebih lama dalam menyelesaikan soal cerita aljabar pada ulangan harian.',
      followUp: 'Dijadwalkan tutor sebaya bersama ketua kelas dan komunikasi dengan orang tua.',
    },
  ];
  for (const n of sampleNotes) {
    const { id, ...fields } = n;
    childOps.push((b) =>
      b.set(doc(db, 'users', uid, 'notes', id), {
        ownerId: uid,
        ...fields,
        semester: settings.semester,
        academicYear: settings.academicYear,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  }

  childOps.push((b) =>
    b.set(doc(db, 'users', uid, 'violations', 'demo_vio_01'), {
      ownerId: uid,
      studentId: 'demo_stu_05',
      date: pastDates[1] || todayIso,
      violationType: 'Terlambat hadir lebih dari 15 menit',
      severity: 'Ringan',
      points: 5,
      description: 'Datang ke sekolah pukul 07:20 tanpa keterangan awal.',
      coachingAction: 'Diberikan teguran lisan edukatif dan diarahkan menyusun jadwal berangkat lebih awal.',
      parentNotified: true,
      status: 'Dalam Pembinaan',
      semester: settings.semester,
      academicYear: settings.academicYear,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  );

  const sampleAchievements = [
    {
      id: 'demo_ach_01',
      studentId: 'demo_stu_02',
      date: pastDates[2] || todayIso,
      category: 'Akademik' as const,
      title: 'Olimpiade Sains Nasional (OSN) Bidang IPA',
      level: 'Kabupaten/Kota' as const,
      rank: 'Juara 2',
      organizer: 'Dinas Pendidikan Kabupaten Sumedang',
      description: 'Meraih medali perak pada seleksi tingkat kabupaten.',
    },
    {
      id: 'demo_ach_02',
      studentId: 'demo_stu_06',
      date: pastDates[3] || todayIso,
      category: 'Nonakademik' as const,
      title: 'Festival Lomba Seni Siswa — Baca Puisi',
      level: 'Kecamatan' as const,
      rank: 'Juara 1',
      organizer: 'MKKS Kecamatan Darmaraja',
      description: 'Mewakili kecamatan menuju seleksi tingkat kabupaten.',
    },
  ];
  for (const a of sampleAchievements) {
    const { id, ...fields } = a;
    childOps.push((b) =>
      b.set(doc(db, 'users', uid, 'achievements', id), {
        ownerId: uid,
        ...fields,
        semester: settings.semester,
        academicYear: settings.academicYear,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  }

  // Sample grades for first 4 subjects
  const baseScores = [86, 92, 79, 88, 72, 85];
  sampleStudents.forEach((stu, sIdx) => {
    sampleSubjects.slice(0, 4).forEach((sub, subIdx) => {
      const base = baseScores[sIdx] + ((subIdx % 3) - 1) * 3;
      const dailyAvg = Math.min(98, Math.max(65, base));
      const assignmentAvg = Math.min(98, Math.max(68, base + 2));
      const midterm = Math.min(98, Math.max(62, base - 2));
      const finalExam = Math.min(98, Math.max(64, base + 1));
      const practical = Math.min(98, Math.max(70, base + 3));
      const finalScore = computeFinalScore({ dailyAvg, assignmentAvg, midterm, finalExam, practical });
      const predicate = computePredicate(finalScore, sub.kkm);
      const id = makeGradeDocId(settings.academicYear, settings.semester, stu.id, sub.id);
      childOps.push((b) =>
        b.set(doc(db, 'users', uid, 'grades', id), {
          ownerId: uid,
          studentId: stu.id,
          subjectId: sub.id,
          semester: settings.semester,
          academicYear: settings.academicYear,
          dailyAvg,
          assignmentAvg,
          midterm,
          finalExam,
          practical,
          finalScore,
          predicate,
          description:
            finalScore >= sub.kkm
              ? 'Menunjukkan penguasaan kompetensi dengan baik.'
              : 'Perlu bimbingan lanjutan untuk mencapai ketuntasan.',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    });
  });

  await commitInChunks(childOps, userPath(uid));
}
