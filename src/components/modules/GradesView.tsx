import React, { useEffect, useMemo, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  SUBJECT_CATEGORIES,
  type GradeRecord,
  type SchoolSettings,
  type Student,
  type Subject,
  type SubjectCategory,
} from '../../types/index.ts';
import {
  computeFinalScore,
  computePredicate,
  subjectInputSchema,
} from '../../lib/validation.ts';
import { exportGradesLegerExcel, exportGradesLegerPdf } from '../../lib/exportUtils.ts';
import {
  BTN_PRIMARY,
  BTN_SECONDARY,
  ConfirmDialog,
  EmptyState,
  INPUT_CLS,
  LABEL_CLS,
  Modal,
  PageHeader,
} from '../ui/Common.tsx';

type GradeTab = 'input' | 'leger' | 'subjects';

export function GradesView({
  settings,
  students,
  subjects,
  grades,
  onSaveGrade,
  onDeleteGrade,
  onSaveSubject,
  onDeleteSubject,
  onApplyPresetSubjects,
  onGoToStudents,
}: {
  settings: SchoolSettings;
  students: Student[];
  subjects: Subject[];
  grades: GradeRecord[];
  onSaveGrade: (input: Omit<GradeRecord, 'id' | 'ownerId'>, existingId?: string) => Promise<void>;
  onDeleteGrade: (id: string) => Promise<void>;
  onSaveSubject: (input: Omit<Subject, 'id' | 'ownerId'>, existingId?: string) => Promise<void>;
  onDeleteSubject: (subject: Subject) => Promise<void>;
  onApplyPresetSubjects: () => Promise<void>;
  onGoToStudents: () => void;
}) {
  const [tab, setTab] = useState<GradeTab>('input');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(subjects[0]?.id || '');
  const [search, setSearch] = useState('');

  // Grade edit modal
  const [gradeModal, setGradeModal] = useState<{ student: Student; existing?: GradeRecord } | null>(
    null
  );
  const [gForm, setGForm] = useState({
    dailyAvg: 0,
    assignmentAvg: 0,
    midterm: 0,
    finalExam: 0,
    practical: 0,
    description: '',
  });
  const [savingGrade, setSavingGrade] = useState(false);

  // Subject modal
  const [subModalOpen, setSubModalOpen] = useState(false);
  const [editingSub, setEditingSub] = useState<Subject | null>(null);
  const [subForm, setSubForm] = useState<Omit<Subject, 'id' | 'ownerId'>>({
    code: '',
    name: '',
    teacherName: '',
    kkm: 75,
    category: 'Wajib',
    sortOrder: 1,
  });
  const [subError, setSubError] = useState<string | null>(null);
  const [savingSub, setSavingSub] = useState(false);
  const [presetBusy, setPresetBusy] = useState(false);
  const [deletingSub, setDeletingSub] = useState<Subject | null>(null);
  const [deletingGrade, setDeletingGrade] = useState<GradeRecord | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  useEffect(() => {
    if (subjects.length > 0 && !subjects.some((s) => s.id === selectedSubjectId)) {
      setSelectedSubjectId(subjects[0].id);
    }
  }, [subjects, selectedSubjectId]);

  const currentSubject = useMemo(
    () => subjects.find((s) => s.id === selectedSubjectId) || null,
    [subjects, selectedSubjectId]
  );

  const activeStudents = useMemo(
    () => students.filter((s) => s.status === 'Aktif'),
    [students]
  );

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = activeStudents.length > 0 ? activeStudents : students;
    if (!q) return list;
    return list.filter(
      (s) => s.fullName.toLowerCase().includes(q) || s.nis.toLowerCase().includes(q)
    );
  }, [activeStudents, students, search]);

  const semGrades = useMemo(
    () =>
      grades.filter(
        (g) => g.semester === settings.semester && g.academicYear === settings.academicYear
      ),
    [grades, settings.semester, settings.academicYear]
  );

  const gradeLookup = useMemo(() => {
    const map = new Map<string, GradeRecord>();
    for (const g of semGrades) map.set(`${g.studentId}_${g.subjectId}`, g);
    return map;
  }, [semGrades]);

  const legerRows = useMemo(() => {
    const raw = filteredStudents.map((stu) => {
      const scores = subjects.map(
        (sub) => gradeLookup.get(`${stu.id}_${sub.id}`)?.finalScore ?? null
      );
      const valid = scores.filter((v): v is number => v !== null);
      const total = valid.reduce((a, b) => a + b, 0);
      const avg = valid.length > 0 ? total / valid.length : 0;
      const belowKkm = subjects.filter((sub, i) => scores[i] !== null && (scores[i] as number) < sub.kkm).length;
      return { stu, scores, total, avg, count: valid.length, belowKkm };
    });

    const rankOrder = [...raw].sort((a, b) => b.avg - a.avg);
    const rankMap = new Map<string, number>();
    rankOrder.forEach((r, idx) => {
      if (r.count > 0) rankMap.set(r.stu.id, idx + 1);
    });
    return raw.map((r) => ({ ...r, rank: rankMap.get(r.stu.id) ?? null }));
  }, [filteredStudents, subjects, gradeLookup]);

  const previewFinal = computeFinalScore(gForm);
  const previewPred = computePredicate(previewFinal, currentSubject?.kkm ?? 75);

  const openGradeEditor = (student: Student, existing?: GradeRecord) => {
    setGradeModal({ student, existing });
    setGForm({
      dailyAvg: existing?.dailyAvg ?? 0,
      assignmentAvg: existing?.assignmentAvg ?? 0,
      midterm: existing?.midterm ?? 0,
      finalExam: existing?.finalExam ?? 0,
      practical: existing?.practical ?? 0,
      description: existing?.description ?? '',
    });
  };

  const handleSaveGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gradeModal || !currentSubject) return;
    setSavingGrade(true);
    try {
      const clamp = (n: number) => Math.min(100, Math.max(0, Number.isFinite(n) ? n : 0));
      const parts = {
        dailyAvg: clamp(gForm.dailyAvg),
        assignmentAvg: clamp(gForm.assignmentAvg),
        midterm: clamp(gForm.midterm),
        finalExam: clamp(gForm.finalExam),
        practical: clamp(gForm.practical),
      };
      const finalScore = computeFinalScore(parts);
      const predicate = computePredicate(finalScore, currentSubject.kkm);
      await onSaveGrade(
        {
          studentId: gradeModal.student.id,
          subjectId: currentSubject.id,
          semester: settings.semester,
          academicYear: settings.academicYear,
          ...parts,
          finalScore,
          predicate,
          description: gForm.description.trim(),
        },
        gradeModal.existing?.id
      );
      setGradeModal(null);
    } finally {
      setSavingGrade(false);
    }
  };

  const openAddSubject = () => {
    setEditingSub(null);
    setSubForm({
      code: '',
      name: '',
      teacherName: '',
      kkm: 75,
      category: 'Wajib',
      sortOrder: subjects.length + 1,
    });
    setSubError(null);
    setSubModalOpen(true);
  };

  const openEditSubject = (sub: Subject) => {
    setEditingSub(sub);
    const { id: _id, ownerId: _o, ...rest } = sub;
    setSubForm(rest);
    setSubError(null);
    setSubModalOpen(true);
  };

  const handleSaveSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubError(null);
    const parsed = subjectInputSchema.safeParse({
      ...subForm,
      code: subForm.code.toUpperCase(),
      kkm: Number(subForm.kkm),
      sortOrder: Number(subForm.sortOrder),
    });
    if (!parsed.success) {
      setSubError(parsed.error.issues[0]?.message || 'Periksa kembali isian.');
      return;
    }
    setSavingSub(true);
    try {
      await onSaveSubject(parsed.data, editingSub?.id);
      setSubModalOpen(false);
    } catch (err) {
      setSubError(err instanceof Error ? err.message : 'Gagal menyimpan mata pelajaran.');
    } finally {
      setSavingSub(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Rekap Nilai Siswa"
        meta={`Semester ${settings.semester} · Tahun Pelajaran ${settings.academicYear} · ${subjects.length} mata pelajaran · ${semGrades.length} nilai tercatat`}
        actions={
          <>
            <button
              type="button"
              onClick={() => void exportGradesLegerPdf(settings, filteredStudents, subjects, grades)}
              disabled={filteredStudents.length === 0 || subjects.length === 0}
              className={BTN_SECONDARY}
            >
              <Download className="w-4 h-4" />
              Leger PDF
            </button>
            <button
              type="button"
              onClick={() =>
                void exportGradesLegerExcel(settings, filteredStudents, subjects, grades)
              }
              disabled={filteredStudents.length === 0 || subjects.length === 0}
              className={BTN_SECONDARY}
            >
              <FileSpreadsheet className="w-4 h-4" />
              Leger Excel
            </button>
            <button type="button" onClick={openAddSubject} className={BTN_PRIMARY}>
              <Plus className="w-4 h-4" />
              Tambah Mapel
            </button>
          </>
        }
      />

      {/* Tabs + Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-5">
        <div className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 self-start">
          {(
            [
              ['input', 'Input per Mapel'],
              ['leger', 'Leger Kelas'],
              ['subjects', `Mata Pelajaran (${subjects.length})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                tab === id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab !== 'subjects' && (
          <div className="flex flex-wrap items-center gap-2">
            {tab === 'input' && subjects.length > 0 && (
              <select
                value={selectedSubjectId}
                onChange={(e) => setSelectedSubjectId(e.target.value)}
                aria-label="Pilih mata pelajaran"
                className="px-3 py-2 text-sm font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg max-w-[260px]"
              >
                {subjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.code} — {sub.name} (KKM {sub.kkm})
                  </option>
                ))}
              </select>
            )}
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari siswa..."
                className={`${INPUT_CLS} pl-9`}
              />
            </div>
          </div>
        )}
      </div>

      {/* Tab: Input per Mapel */}
      {tab === 'input' && (
        <>
          {students.length === 0 ? (
            <EmptyState
              title="Belum ada data siswa"
              description="Tambahkan siswa terlebih dahulu sebelum menginput nilai."
              actionLabel="Buka Data Siswa"
              onAction={onGoToStudents}
            />
          ) : subjects.length === 0 ? (
            <EmptyState
              title="Belum ada mata pelajaran"
              description={`Tambahkan mata pelajaran secara manual atau muat daftar standar jenjang ${settings.level}.`}
              actionLabel={presetBusy ? 'Memuat...' : `Muat Mapel Standar ${settings.level}`}
              onAction={async () => {
                setPresetBusy(true);
                try {
                  await onApplyPresetSubjects();
                } finally {
                  setPresetBusy(false);
                }
              }}
            />
          ) : (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              {currentSubject && (
                <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>
                    <strong className="text-slate-900 dark:text-slate-100 font-semibold">
                      {currentSubject.name}
                    </strong>{' '}
                    · KKM {currentSubject.kkm}
                    {currentSubject.teacherName ? ` · Guru: ${currentSubject.teacherName}` : ''}
                  </span>
                  <span>
                    Bobot: UH 25% · Tugas 20% · STS 20% · SAS 25% · Praktik 10%
                  </span>
                </div>
              )}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[780px]">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 text-xs font-medium text-slate-500 dark:text-slate-400">
                      <th className="py-3 px-4 w-12 text-center">No</th>
                      <th className="py-3 px-4">Nama Siswa</th>
                      <th className="py-3 px-3 w-16 text-right">UH</th>
                      <th className="py-3 px-3 w-16 text-right">Tugas</th>
                      <th className="py-3 px-3 w-16 text-right">STS</th>
                      <th className="py-3 px-3 w-16 text-right">SAS</th>
                      <th className="py-3 px-3 w-16 text-right">Praktik</th>
                      <th className="py-3 px-3 w-20 text-right">Akhir</th>
                      <th className="py-3 px-3 w-16 text-center">Pred.</th>
                      <th className="py-3 px-4 w-28">Ketuntasan</th>
                      <th className="py-3 px-4 w-24 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                    {filteredStudents.map((stu, idx) => {
                      const rec = currentSubject
                        ? gradeLookup.get(`${stu.id}_${currentSubject.id}`)
                        : undefined;
                      const kkm = currentSubject?.kkm ?? 75;
                      const passed = rec ? rec.finalScore >= kkm : false;
                      return (
                        <tr key={stu.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="py-2.5 px-4 text-center font-mono text-xs text-slate-500 tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 px-4">
                            <p className="font-medium text-slate-900 dark:text-slate-100">
                              {stu.fullName}
                            </p>
                            <p className="text-[11px] font-mono text-slate-400 tabular-nums">
                              {stu.nis}
                            </p>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums">
                            {rec ? rec.dailyAvg : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums">
                            {rec ? rec.assignmentAvg : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums">
                            {rec ? rec.midterm : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums">
                            {rec ? rec.finalExam : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums">
                            {rec ? rec.practical : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-sm font-semibold tabular-nums">
                            {rec ? rec.finalScore.toFixed(1) : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono text-xs font-semibold">
                            {rec ? rec.predicate : '—'}
                          </td>
                          <td className="py-2.5 px-4 text-xs font-medium whitespace-nowrap">
                            {rec ? (
                              <span
                                className={
                                  passed
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-red-600 dark:text-red-400'
                                }
                              >
                                {passed ? 'Tuntas' : 'Belum Tuntas'}
                              </span>
                            ) : (
                              <span className="text-slate-400">Belum dinilai</span>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openGradeEditor(stu, rec)}
                                className="px-2.5 py-1 text-xs font-medium text-accent hover:bg-accent-soft rounded-md cursor-pointer whitespace-nowrap"
                              >
                                {rec ? 'Ubah' : 'Input'}
                              </button>
                              {rec && (
                                <button
                                  type="button"
                                  onClick={() => setDeletingGrade(rec)}
                                  aria-label={`Hapus nilai ${stu.fullName}`}
                                  className="w-7 h-7 inline-flex items-center justify-center rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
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
            </div>
          )}
        </>
      )}

      {/* Tab: Leger Semua Mapel */}
      {tab === 'leger' && (
        <>
          {filteredStudents.length === 0 || subjects.length === 0 ? (
            <EmptyState
              title="Leger nilai belum tersedia"
              description="Pastikan sudah ada data siswa dan minimal satu mata pelajaran terdaftar."
            />
          ) : (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[720px]">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 text-xs font-medium text-slate-500 dark:text-slate-400">
                      <th className="py-3 px-3 w-10 text-center">No</th>
                      <th className="py-3 px-3 min-w-[180px]">Nama Siswa</th>
                      {subjects.map((sub) => (
                        <th
                          key={sub.id}
                          title={`${sub.name} (KKM ${sub.kkm})`}
                          className="py-3 px-2.5 text-right font-mono whitespace-nowrap"
                        >
                          {sub.code}
                          <div className="text-[10px] font-normal text-slate-400">≥{sub.kkm}</div>
                        </th>
                      ))}
                      <th className="py-3 px-3 text-right">Jumlah</th>
                      <th className="py-3 px-3 text-right">Rata-rata</th>
                      <th className="py-3 px-3 text-center w-14">Rank</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                    {legerRows.map((row, idx) => (
                      <tr key={row.stu.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 px-3 text-center font-mono text-xs text-slate-500 tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {row.stu.fullName}
                        </td>
                        {row.scores.map((val, sIdx) => {
                          const kkm = subjects[sIdx].kkm;
                          return (
                            <td
                              key={subjects[sIdx].id}
                              className={`py-2.5 px-2.5 text-right font-mono text-xs tabular-nums ${
                                val === null
                                  ? 'text-slate-300 dark:text-slate-700'
                                  : val < kkm
                                    ? 'text-red-600 dark:text-red-400 font-semibold'
                                    : 'text-slate-800 dark:text-slate-200'
                              }`}
                            >
                              {val !== null ? val.toFixed(1) : '—'}
                            </td>
                          );
                        })}
                        <td className="py-2.5 px-3 text-right font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                          {row.count > 0 ? row.total.toFixed(1) : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                          {row.count > 0 ? row.avg.toFixed(1) : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono text-xs font-semibold text-accent tabular-nums">
                          {row.rank ?? '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* Tab: Mata Pelajaran */}
      {tab === 'subjects' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-5 py-4">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Daftar Mata Pelajaran Jenjang {settings.level}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Digunakan untuk rekap nilai, leger kelas, jadwal pelajaran, dan laporan siswa.
              </p>
            </div>
            <button
              type="button"
              disabled={presetBusy}
              onClick={async () => {
                setPresetBusy(true);
                try {
                  await onApplyPresetSubjects();
                } finally {
                  setPresetBusy(false);
                }
              }}
              className={BTN_SECONDARY}
            >
              {presetBusy ? 'Menambahkan...' : `Isi Paket Mapel ${settings.level}`}
            </button>
          </div>

          {subjects.length === 0 ? (
            <EmptyState
              title="Belum ada mata pelajaran"
              description="Klik Tambah Mapel atau gunakan paket standar sesuai jenjang sekolah Anda."
              actionLabel="Tambah Mapel"
              onAction={openAddSubject}
            />
          ) : (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[600px]">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 text-xs font-medium text-slate-500 dark:text-slate-400">
                      <th className="py-3 px-4 w-16 text-center">Urut</th>
                      <th className="py-3 px-4 w-24">Kode</th>
                      <th className="py-3 px-4">Mata Pelajaran</th>
                      <th className="py-3 px-4">Guru Pengampu</th>
                      <th className="py-3 px-4 w-28">Kelompok</th>
                      <th className="py-3 px-4 w-20 text-right">KKM</th>
                      <th className="py-3 px-4 w-24 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                    {subjects.map((sub) => (
                      <tr key={sub.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 px-4 text-center font-mono text-xs text-slate-500 tabular-nums">
                          {sub.sortOrder}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-xs font-semibold text-accent">
                          {sub.code}
                        </td>
                        <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100">
                          {sub.name}
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-600 dark:text-slate-300">
                          {sub.teacherName || '—'}
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-500 dark:text-slate-400">
                          {sub.category}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-xs font-semibold tabular-nums">
                          {sub.kkm}
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditSubject(sub)}
                              aria-label={`Edit ${sub.name}`}
                              className="w-8 h-8 inline-flex items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingSub(sub)}
                              aria-label={`Hapus ${sub.name}`}
                              className="w-8 h-8 inline-flex items-center justify-center rounded-md text-slate-500 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Grade Input Modal */}
      <Modal
        open={Boolean(gradeModal)}
        title={gradeModal ? `Nilai: ${gradeModal.student.fullName}` : 'Input Nilai'}
        subtitle={
          currentSubject
            ? `${currentSubject.name} · KKM ${currentSubject.kkm} · Semester ${settings.semester} ${settings.academicYear}`
            : ''
        }
        onClose={() => setGradeModal(null)}
        size="md"
      >
        <form onSubmit={handleSaveGrade} className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div>
              <label className={LABEL_CLS}>Rata-rata UH</label>
              <input
                type="number"
                min={0}
                max={100}
                step="0.5"
                value={gForm.dailyAvg}
                onChange={(e) => setGForm({ ...gForm, dailyAvg: Number(e.target.value) })}
                className={`${INPUT_CLS} font-mono`}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Rata-rata Tugas</label>
              <input
                type="number"
                min={0}
                max={100}
                step="0.5"
                value={gForm.assignmentAvg}
                onChange={(e) => setGForm({ ...gForm, assignmentAvg: Number(e.target.value) })}
                className={`${INPUT_CLS} font-mono`}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>STS / PTS</label>
              <input
                type="number"
                min={0}
                max={100}
                step="0.5"
                value={gForm.midterm}
                onChange={(e) => setGForm({ ...gForm, midterm: Number(e.target.value) })}
                className={`${INPUT_CLS} font-mono`}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>SAS / PAS</label>
              <input
                type="number"
                min={0}
                max={100}
                step="0.5"
                value={gForm.finalExam}
                onChange={(e) => setGForm({ ...gForm, finalExam: Number(e.target.value) })}
                className={`${INPUT_CLS} font-mono`}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Praktik (0 jika tidak ada)</label>
              <input
                type="number"
                min={0}
                max={100}
                step="0.5"
                value={gForm.practical}
                onChange={(e) => setGForm({ ...gForm, practical: Number(e.target.value) })}
                className={`${INPUT_CLS} font-mono`}
              />
            </div>
            <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 flex flex-col justify-center">
              <span className="text-[11px] text-slate-500">Nilai Akhir Otomatis</span>
              <span className="font-mono text-lg font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {previewFinal.toFixed(1)} ({previewPred})
              </span>
            </div>
          </div>

          <div>
            <label className={LABEL_CLS}>Deskripsi Capaian Kompetensi</label>
            <textarea
              rows={2}
              maxLength={400}
              value={gForm.description}
              onChange={(e) => setGForm({ ...gForm, description: e.target.value })}
              placeholder="Opsional: catatan penguasaan materi siswa..."
              className={INPUT_CLS}
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button type="button" onClick={() => setGradeModal(null)} className={BTN_SECONDARY}>
              Batal
            </button>
            <button type="submit" disabled={savingGrade} className={BTN_PRIMARY}>
              {savingGrade ? 'Menyimpan...' : 'Simpan Nilai'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Subject Modal */}
      <Modal
        open={subModalOpen}
        title={editingSub ? 'Edit Mata Pelajaran' : 'Tambah Mata Pelajaran'}
        onClose={() => setSubModalOpen(false)}
        size="sm"
      >
        <form onSubmit={handleSaveSubject} className="space-y-4">
          {subError && (
            <div className="px-3 py-2 text-sm text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg">
              {subError}
            </div>
          )}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={LABEL_CLS}>Kode Mapel *</label>
              <input
                required
                maxLength={16}
                value={subForm.code}
                onChange={(e) => setSubForm({ ...subForm, code: e.target.value.toUpperCase() })}
                placeholder="MTK"
                className={`${INPUT_CLS} font-mono`}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>KKM (0–100) *</label>
              <input
                type="number"
                required
                min={0}
                max={100}
                value={subForm.kkm}
                onChange={(e) => setSubForm({ ...subForm, kkm: Number(e.target.value) })}
                className={`${INPUT_CLS} font-mono`}
              />
            </div>
          </div>
          <div>
            <label className={LABEL_CLS}>Nama Mata Pelajaran *</label>
            <input
              required
              maxLength={100}
              value={subForm.name}
              onChange={(e) => setSubForm({ ...subForm, name: e.target.value })}
              placeholder="Matematika"
              className={INPUT_CLS}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>Guru Pengampu</label>
            <input
              maxLength={120}
              value={subForm.teacherName}
              onChange={(e) => setSubForm({ ...subForm, teacherName: e.target.value })}
              placeholder="Nama guru mata pelajaran"
              className={INPUT_CLS}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={LABEL_CLS}>Kelompok *</label>
              <select
                value={subForm.category}
                onChange={(e) =>
                  setSubForm({ ...subForm, category: e.target.value as SubjectCategory })
                }
                className={INPUT_CLS}
              >
                {SUBJECT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>Urutan Tampil</label>
              <input
                type="number"
                min={0}
                max={500}
                value={subForm.sortOrder}
                onChange={(e) => setSubForm({ ...subForm, sortOrder: Number(e.target.value) })}
                className={`${INPUT_CLS} font-mono`}
              />
            </div>
          </div>
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button type="button" onClick={() => setSubModalOpen(false)} className={BTN_SECONDARY}>
              Batal
            </button>
            <button type="submit" disabled={savingSub} className={BTN_PRIMARY}>
              {savingSub ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingSub)}
        title="Hapus Mata Pelajaran"
        message={`Hapus mata pelajaran "${deletingSub?.name || ''}"? Semua nilai siswa pada mata pelajaran ini juga akan dihapus.`}
        busy={deleteBusy}
        onConfirm={async () => {
          if (!deletingSub) return;
          setDeleteBusy(true);
          try {
            await onDeleteSubject(deletingSub);
            setDeletingSub(null);
          } finally {
            setDeleteBusy(false);
          }
        }}
        onCancel={() => setDeletingSub(null)}
      />

      <ConfirmDialog
        open={Boolean(deletingGrade)}
        title="Hapus Nilai Siswa"
        message="Hapus entri nilai yang dipilih?"
        busy={deleteBusy}
        onConfirm={async () => {
          if (!deletingGrade) return;
          setDeleteBusy(true);
          try {
            await onDeleteGrade(deletingGrade.id);
            setDeletingGrade(null);
          } finally {
            setDeleteBusy(false);
          }
        }}
        onCancel={() => setDeletingGrade(null)}
      />
    </div>
  );
}
