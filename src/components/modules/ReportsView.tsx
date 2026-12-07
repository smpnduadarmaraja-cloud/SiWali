import { useEffect, useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Printer } from 'lucide-react';
import type { WorkspaceData } from '../../types/index.ts';
import { formatDateId, getTodayIso } from '../../lib/validation.ts';
import {
  exportAchievementsExcel,
  exportAchievementsPdf,
  exportAttendanceRecapExcel,
  exportAttendanceRecapPdf,
  exportFullWorkbookExcel,
  exportGradesLegerExcel,
  exportGradesLegerPdf,
  exportNotesExcel,
  exportNotesPdf,
  exportScheduleExcel,
  exportSchedulePdf,
  exportStudentReportPdf,
  exportStudentsExcel,
  exportStudentsPdf,
  exportViolationsExcel,
  exportViolationsPdf,
} from '../../lib/exportUtils.ts';
import {
  BTN_PRIMARY,
  BTN_SECONDARY,
  EmptyState,
  INPUT_CLS,
  LABEL_CLS,
  PageHeader,
  SchoolLogo,
  StudentAvatar,
} from '../ui/Common.tsx';

export function ReportsView({
  data,
  initialStudentId,
  onGoToStudents,
}: {
  data: WorkspaceData;
  initialStudentId?: string | null;
  onGoToStudents: () => void;
}) {
  const { settings, students, attendance, notes, violations, achievements, subjects, grades, schedules } =
    data;
  const [tab, setTab] = useState<'student' | 'center'>('student');
  const [selectedId, setSelectedId] = useState<string>(initialStudentId || students[0]?.id || '');
  const [recommendation, setRecommendation] = useState<string>(
    'Terus tingkatkan kedisiplinan, keaktifan di kelas, dan konsistensi belajar di rumah dengan dukungan orang tua/wali.'
  );
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (initialStudentId && students.some((s) => s.id === initialStudentId)) {
      setSelectedId(initialStudentId);
      setTab('student');
    } else if (students.length > 0 && !students.some((s) => s.id === selectedId)) {
      setSelectedId(students[0].id);
    }
  }, [initialStudentId, students, selectedId]);

  const student = useMemo(
    () => students.find((s) => s.id === selectedId) || null,
    [students, selectedId]
  );

  const studentMap = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);

  const studentReport = useMemo(() => {
    if (!student) return null;
    const stuGrades = grades.filter(
      (g) =>
        g.studentId === student.id &&
        g.semester === settings.semester &&
        g.academicYear === settings.academicYear
    );
    const gradeMap = new Map(stuGrades.map((g) => [g.subjectId, g]));
    const validScores = stuGrades.map((g) => g.finalScore);
    const avgScore =
      validScores.length > 0
        ? validScores.reduce((a, b) => a + b, 0) / validScores.length
        : 0;

    const stuAtt = attendance.filter(
      (a) =>
        a.studentId === student.id &&
        a.semester === settings.semester &&
        a.academicYear === settings.academicYear
    );
    const hadir = stuAtt.filter((a) => a.status === 'Hadir').length;
    const sakit = stuAtt.filter((a) => a.status === 'Sakit').length;
    const izin = stuAtt.filter((a) => a.status === 'Izin').length;
    const alpa = stuAtt.filter((a) => a.status === 'Alpa').length;
    const totalAtt = stuAtt.length;
    const attRate = totalAtt > 0 ? (hadir / totalAtt) * 100 : 0;

    const stuNotes = notes.filter((n) => n.studentId === student.id);
    const stuVio = violations.filter((v) => v.studentId === student.id);
    const stuAch = achievements.filter((a) => a.studentId === student.id);
    const totalPoints = stuVio.reduce((sum, v) => sum + v.points, 0);

    return {
      gradeMap,
      avgScore,
      gradedCount: validScores.length,
      hadir,
      sakit,
      izin,
      alpa,
      totalAtt,
      attRate,
      stuNotes,
      stuVio,
      stuAch,
      totalPoints,
    };
  }, [student, grades, attendance, notes, violations, achievements, settings]);

  const semesterAttRecapRows = useMemo(() => {
    const semAtt = attendance.filter(
      (a) => a.semester === settings.semester && a.academicYear === settings.academicYear
    );
    const map = new Map<string, { h: number; s: number; i: number; al: number }>();
    for (const a of semAtt) {
      const c = map.get(a.studentId) || { h: 0, s: 0, i: 0, al: 0 };
      if (a.status === 'Hadir') c.h += 1;
      else if (a.status === 'Sakit') c.s += 1;
      else if (a.status === 'Izin') c.i += 1;
      else if (a.status === 'Alpa') c.al += 1;
      map.set(a.studentId, c);
    }
    return students.map((s) => {
      const c = map.get(s.id) || { h: 0, s: 0, i: 0, al: 0 };
      const total = c.h + c.s + c.i + c.al;
      return {
        student: s,
        hadir: c.h,
        sakit: c.s,
        izin: c.i,
        alpa: c.al,
        total,
        rate: total > 0 ? (c.h / total) * 100 : 0,
      };
    });
  }, [students, attendance, settings.semester, settings.academicYear]);

  const handleDownloadStudentPdf = async () => {
    if (!student) return;
    setExporting(true);
    try {
      await exportStudentReportPdf(settings, student, data, recommendation);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Laporan Perkembangan Siswa"
        meta={`Cetak langsung ukuran A4 atau unduh dokumen resmi PDF dan Excel berkop ${settings.schoolName}`}
        actions={
          tab === 'student' && student ? (
            <>
              <button type="button" onClick={() => window.print()} className={BTN_SECONDARY}>
                <Printer className="w-4 h-4" />
                Cetak A4
              </button>
              <button
                type="button"
                disabled={exporting}
                onClick={() => void handleDownloadStudentPdf()}
                className={BTN_PRIMARY}
              >
                <Download className="w-4 h-4" />
                {exporting ? 'Menyiapkan PDF...' : 'Unduh Laporan PDF'}
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={students.length === 0}
              onClick={() => void exportFullWorkbookExcel(data)}
              className={BTN_PRIMARY}
            >
              <FileSpreadsheet className="w-4 h-4" />
              Unduh Excel Lengkap (7 Sheet)
            </button>
          )
        }
      />

      {/* Mode Switcher */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
        <div className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 self-start">
          <button
            type="button"
            onClick={() => setTab('student')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'student'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Laporan per Siswa
          </button>
          <button
            type="button"
            onClick={() => setTab('center')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'center'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Pusat Unduhan Kelas
          </button>
        </div>

        {tab === 'student' && students.length > 0 && (
          <div className="flex items-center gap-2">
            <label htmlFor="report-student-select" className="text-xs font-medium text-slate-500">
              Pilih Siswa:
            </label>
            <select
              id="report-student-select"
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              className="px-3 py-2 text-sm font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg min-w-[230px]"
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} ({s.nis})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Individual Printable Report */}
      {tab === 'student' && (
        <>
          {!student || !studentReport ? (
            <EmptyState
              title="Belum ada data siswa"
              description="Tambahkan data siswa terlebih dahulu untuk membuat laporan perkembangan individu."
              actionLabel="Buka Data Siswa"
              onAction={onGoToStudents}
            />
          ) : (
            <div className="space-y-5">
              {/* Editable recommendation control (hidden when printing) */}
              <div className="no-print bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                <label className={LABEL_CLS}>
                  Catatan / Rekomendasi Wali Kelas (akan tercetak di PDF & Print)
                </label>
                <textarea
                  rows={2}
                  maxLength={600}
                  value={recommendation}
                  onChange={(e) => setRecommendation(e.target.value)}
                  className={INPUT_CLS}
                />
              </div>

              {/* A4 Preview Sheet */}
              <article className="bg-white text-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-6 sm:p-10 print-reset max-w-[900px] mx-auto">
                {/* Kop Surat */}
                <header className="flex items-center gap-4 pb-4 border-b-2 border-slate-900">
                  <SchoolLogo src={settings.logoUrl} schoolName={settings.schoolName} size="lg" />
                  <div className="flex-1 min-w-0">
                    <h2 className="font-display text-lg sm:text-xl font-bold uppercase tracking-tight text-slate-900">
                      {settings.schoolName}
                    </h2>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {settings.schoolAddress || 'Alamat sekolah belum diatur'}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {[
                        `Jenjang ${settings.level}`,
                        settings.schoolNpsn ? `NPSN ${settings.schoolNpsn}` : '',
                        settings.schoolPhone ? `Telp. ${settings.schoolPhone}` : '',
                        settings.schoolEmail || '',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                </header>

                <div className="text-center my-6">
                  <h3 className="font-display text-base font-bold uppercase tracking-wide text-slate-900">
                    Laporan Perkembangan Peserta Didik
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                    Semester {settings.semester} · Tahun Pelajaran {settings.academicYear}
                  </p>
                </div>

                {/* Biodata Header */}
                <div className="flex flex-col sm:flex-row gap-5 mb-6 text-xs">
                  <StudentAvatar
                    name={student.fullName}
                    photoUrl={student.photoUrl}
                    gender={student.gender}
                    size="xl"
                  />
                  <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-1.5">
                    <div className="flex gap-2">
                      <span className="w-28 text-slate-500 shrink-0">Nama Lengkap</span>
                      <span className="font-semibold text-slate-900">: {student.fullName}</span>
                    </div>
                    <div className="flex gap-2">
                      <span className="w-28 text-slate-500 shrink-0">Kelas / Jenjang</span>
                      <span>
                        : {settings.className} ({settings.level})
                      </span>
                    </div>
                    <div className="flex gap-2">
                      <span className="w-28 text-slate-500 shrink-0">NIS / NISN</span>
                      <span className="font-mono tabular-nums">
                        : {student.nis} / {student.nisn || '-'}
                      </span>
                    </div>
                    <div className="flex gap-2">
                      <span className="w-28 text-slate-500 shrink-0">Jenis Kelamin</span>
                      <span>: {student.gender === 'L' ? 'Laki-laki' : 'Perempuan'}</span>
                    </div>
                    <div className="flex gap-2">
                      <span className="w-28 text-slate-500 shrink-0">Tempat, Tgl Lahir</span>
                      <span>
                        : {student.birthPlace || '-'}
                        {student.birthDate ? `, ${formatDateId(student.birthDate)}` : ''}
                      </span>
                    </div>
                    <div className="flex gap-2">
                      <span className="w-28 text-slate-500 shrink-0">Orang Tua / Wali</span>
                      <span>
                        : {student.fatherName || student.motherName || student.guardianName || '-'}
                      </span>
                    </div>
                    <div className="flex gap-2 sm:col-span-2">
                      <span className="w-28 text-slate-500 shrink-0">Alamat</span>
                      <span>: {student.address || '-'}</span>
                    </div>
                  </div>
                </div>

                {/* A. Nilai Akademik */}
                <section className="mb-6 print-break-inside-avoid">
                  <h4 className="text-xs font-bold text-slate-900 mb-2">
                    A. Rekapitulasi Capaian Nilai Akademik
                  </h4>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs border border-slate-300 border-collapse">
                      <thead>
                        <tr className="bg-slate-100 text-slate-800">
                          <th className="border border-slate-300 py-1.5 px-2 w-8 text-center">No</th>
                          <th className="border border-slate-300 py-1.5 px-2 text-left">
                            Mata Pelajaran
                          </th>
                          <th className="border border-slate-300 py-1.5 px-2 w-12 text-right">KKM</th>
                          <th className="border border-slate-300 py-1.5 px-2 w-12 text-right">UH</th>
                          <th className="border border-slate-300 py-1.5 px-2 w-12 text-right">
                            Tugas
                          </th>
                          <th className="border border-slate-300 py-1.5 px-2 w-12 text-right">STS</th>
                          <th className="border border-slate-300 py-1.5 px-2 w-12 text-right">SAS</th>
                          <th className="border border-slate-300 py-1.5 px-2 w-16 text-right">
                            Akhir
                          </th>
                          <th className="border border-slate-300 py-1.5 px-2 w-12 text-center">
                            Pred.
                          </th>
                          <th className="border border-slate-300 py-1.5 px-2 w-24 text-left">
                            Keterangan
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {subjects.length === 0 ? (
                          <tr>
                            <td
                              colSpan={10}
                              className="border border-slate-300 py-3 px-2 text-center text-slate-500"
                            >
                              Belum ada mata pelajaran terdaftar.
                            </td>
                          </tr>
                        ) : (
                          subjects.map((sub, i) => {
                            const g = studentReport.gradeMap.get(sub.id);
                            return (
                              <tr key={sub.id}>
                                <td className="border border-slate-300 py-1.5 px-2 text-center font-mono tabular-nums">
                                  {i + 1}
                                </td>
                                <td className="border border-slate-300 py-1.5 px-2">{sub.name}</td>
                                <td className="border border-slate-300 py-1.5 px-2 text-right font-mono tabular-nums">
                                  {sub.kkm}
                                </td>
                                <td className="border border-slate-300 py-1.5 px-2 text-right font-mono tabular-nums">
                                  {g ? g.dailyAvg : '-'}
                                </td>
                                <td className="border border-slate-300 py-1.5 px-2 text-right font-mono tabular-nums">
                                  {g ? g.assignmentAvg : '-'}
                                </td>
                                <td className="border border-slate-300 py-1.5 px-2 text-right font-mono tabular-nums">
                                  {g ? g.midterm : '-'}
                                </td>
                                <td className="border border-slate-300 py-1.5 px-2 text-right font-mono tabular-nums">
                                  {g ? g.finalExam : '-'}
                                </td>
                                <td className="border border-slate-300 py-1.5 px-2 text-right font-mono font-semibold tabular-nums">
                                  {g ? g.finalScore.toFixed(1) : '-'}
                                </td>
                                <td className="border border-slate-300 py-1.5 px-2 text-center font-mono font-semibold">
                                  {g ? g.predicate : '-'}
                                </td>
                                <td className="border border-slate-300 py-1.5 px-2">
                                  {g
                                    ? g.finalScore >= sub.kkm
                                      ? 'Tuntas'
                                      : 'Belum Tuntas'
                                    : 'Belum dinilai'}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                      {studentReport.gradedCount > 0 && (
                        <tfoot>
                          <tr className="bg-slate-50 font-semibold">
                            <td colSpan={7} className="border border-slate-300 py-1.5 px-2 text-right">
                              Rata-rata Nilai ({studentReport.gradedCount} mapel)
                            </td>
                            <td className="border border-slate-300 py-1.5 px-2 text-right font-mono tabular-nums">
                              {studentReport.avgScore.toFixed(1)}
                            </td>
                            <td colSpan={2} className="border border-slate-300 py-1.5 px-2" />
                          </tr>
                        </tfoot>
                      )}
                    </table>
                  </div>
                </section>

                {/* B. Kehadiran */}
                <section className="mb-6 print-break-inside-avoid">
                  <h4 className="text-xs font-bold text-slate-900 mb-2">
                    B. Rekapitulasi Kehadiran Semester
                  </h4>
                  <table className="w-full text-xs border border-slate-300 border-collapse text-center">
                    <thead>
                      <tr className="bg-slate-100">
                        <th className="border border-slate-300 py-1.5 px-2">Hadir</th>
                        <th className="border border-slate-300 py-1.5 px-2">Sakit</th>
                        <th className="border border-slate-300 py-1.5 px-2">Izin</th>
                        <th className="border border-slate-300 py-1.5 px-2">Alpa</th>
                        <th className="border border-slate-300 py-1.5 px-2">Total Hari</th>
                        <th className="border border-slate-300 py-1.5 px-2">% Kehadiran</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="font-mono tabular-nums">
                        <td className="border border-slate-300 py-2 px-2">{studentReport.hadir}</td>
                        <td className="border border-slate-300 py-2 px-2">{studentReport.sakit}</td>
                        <td className="border border-slate-300 py-2 px-2">{studentReport.izin}</td>
                        <td className="border border-slate-300 py-2 px-2">{studentReport.alpa}</td>
                        <td className="border border-slate-300 py-2 px-2">
                          {studentReport.totalAtt}
                        </td>
                        <td className="border border-slate-300 py-2 px-2 font-semibold">
                          {studentReport.totalAtt > 0
                            ? `${studentReport.attRate.toFixed(1)}%`
                            : '-'}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </section>

                {/* C. Prestasi */}
                <section className="mb-6 print-break-inside-avoid">
                  <h4 className="text-xs font-bold text-slate-900 mb-2">
                    C. Prestasi Akademik & Nonakademik
                  </h4>
                  {studentReport.stuAch.length === 0 ? (
                    <p className="text-xs text-slate-500 border border-slate-300 p-2.5">
                      Belum ada catatan prestasi pada periode ini.
                    </p>
                  ) : (
                    <table className="w-full text-xs border border-slate-300 border-collapse">
                      <thead>
                        <tr className="bg-slate-100 text-left">
                          <th className="border border-slate-300 py-1.5 px-2 w-28">Tanggal</th>
                          <th className="border border-slate-300 py-1.5 px-2 w-24">Kategori</th>
                          <th className="border border-slate-300 py-1.5 px-2">Nama Prestasi</th>
                          <th className="border border-slate-300 py-1.5 px-2 w-28">Tingkat</th>
                          <th className="border border-slate-300 py-1.5 px-2 w-24">Peringkat</th>
                        </tr>
                      </thead>
                      <tbody>
                        {studentReport.stuAch.map((a) => (
                          <tr key={a.id}>
                            <td className="border border-slate-300 py-1.5 px-2 tabular-nums">
                              {formatDateId(a.date)}
                            </td>
                            <td className="border border-slate-300 py-1.5 px-2">{a.category}</td>
                            <td className="border border-slate-300 py-1.5 px-2">{a.title}</td>
                            <td className="border border-slate-300 py-1.5 px-2">{a.level}</td>
                            <td className="border border-slate-300 py-1.5 px-2 font-semibold">
                              {a.rank}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </section>

                {/* D. Catatan Perkembangan */}
                <section className="mb-6 print-break-inside-avoid">
                  <h4 className="text-xs font-bold text-slate-900 mb-2">
                    D. Catatan Perkembangan & Perilaku
                  </h4>
                  {studentReport.stuNotes.length === 0 ? (
                    <p className="text-xs text-slate-500 border border-slate-300 p-2.5">
                      Perkembangan akademik dan perilaku peserta didik berjalan baik.
                    </p>
                  ) : (
                    <table className="w-full text-xs border border-slate-300 border-collapse">
                      <thead>
                        <tr className="bg-slate-100 text-left">
                          <th className="border border-slate-300 py-1.5 px-2 w-28">Tanggal</th>
                          <th className="border border-slate-300 py-1.5 px-2 w-24">Kategori</th>
                          <th className="border border-slate-300 py-1.5 px-2">Catatan</th>
                          <th className="border border-slate-300 py-1.5 px-2">Tindak Lanjut</th>
                        </tr>
                      </thead>
                      <tbody>
                        {studentReport.stuNotes.map((n) => (
                          <tr key={n.id}>
                            <td className="border border-slate-300 py-1.5 px-2 tabular-nums">
                              {formatDateId(n.date)}
                            </td>
                            <td className="border border-slate-300 py-1.5 px-2">{n.category}</td>
                            <td className="border border-slate-300 py-1.5 px-2">
                              <strong>{n.title}:</strong> {n.description}
                            </td>
                            <td className="border border-slate-300 py-1.5 px-2">
                              {n.followUp || '-'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </section>

                {/* E. Pelanggaran */}
                <section className="mb-6 print-break-inside-avoid">
                  <h4 className="text-xs font-bold text-slate-900 mb-2">
                    E. Catatan Pembinaan Kedisiplinan (Total Poin: {studentReport.totalPoints})
                  </h4>
                  {studentReport.stuVio.length === 0 ? (
                    <p className="text-xs text-slate-500 border border-slate-300 p-2.5">
                      Tidak terdapat catatan pelanggaran kedisiplinan.
                    </p>
                  ) : (
                    <table className="w-full text-xs border border-slate-300 border-collapse">
                      <thead>
                        <tr className="bg-slate-100 text-left">
                          <th className="border border-slate-300 py-1.5 px-2 w-28">Tanggal</th>
                          <th className="border border-slate-300 py-1.5 px-2">Pelanggaran</th>
                          <th className="border border-slate-300 py-1.5 px-2 w-24">Poin</th>
                          <th className="border border-slate-300 py-1.5 px-2">Pembinaan</th>
                          <th className="border border-slate-300 py-1.5 px-2 w-24">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {studentReport.stuVio.map((v) => (
                          <tr key={v.id}>
                            <td className="border border-slate-300 py-1.5 px-2 tabular-nums">
                              {formatDateId(v.date)}
                            </td>
                            <td className="border border-slate-300 py-1.5 px-2">
                              {v.violationType}
                            </td>
                            <td className="border border-slate-300 py-1.5 px-2 font-mono tabular-nums">
                              {v.severity} ({v.points})
                            </td>
                            <td className="border border-slate-300 py-1.5 px-2">
                              {v.coachingAction || '-'}
                            </td>
                            <td className="border border-slate-300 py-1.5 px-2">{v.status}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </section>

                {/* F. Rekomendasi */}
                {recommendation.trim() && (
                  <section className="mb-8 print-break-inside-avoid">
                    <h4 className="text-xs font-bold text-slate-900 mb-2">
                      F. Catatan & Rekomendasi Wali Kelas
                    </h4>
                    <div className="border border-slate-300 p-3 text-xs leading-relaxed text-slate-800 whitespace-pre-line">
                      {recommendation.trim()}
                    </div>
                  </section>
                )}

                {/* Signatures */}
                <footer className="grid grid-cols-3 gap-6 text-xs text-slate-800 pt-4 print-break-inside-avoid">
                  <div>
                    <p>Mengetahui,</p>
                    <p>Kepala Sekolah,</p>
                    <div className="h-16" />
                    <p className="font-bold underline">
                      {settings.principalName || '________________________'}
                    </p>
                    <p className="font-mono text-[11px] text-slate-600">
                      {settings.principalNip ? `NIP. ${settings.principalNip}` : 'NIP. -'}
                    </p>
                  </div>
                  <div>
                    <p className="invisible">Spacer</p>
                    <p>Orang Tua / Wali,</p>
                    <div className="h-16" />
                    <p className="font-bold">________________________</p>
                  </div>
                  <div>
                    <p>
                      {settings.cityName || 'Tempat'}, {formatDateId(getTodayIso())}
                    </p>
                    <p>Wali Kelas {settings.className},</p>
                    <div className="h-16" />
                    <p className="font-bold underline">
                      {settings.teacherName || '________________________'}
                    </p>
                    <p className="font-mono text-[11px] text-slate-600">
                      {settings.teacherNip ? `NIP. ${settings.teacherNip}` : 'NIP. -'}
                    </p>
                  </div>
                </footer>
              </article>
            </div>
          )}
        </>
      )}

      {/* Download Center Tab */}
      {tab === 'center' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800">
          {[
            {
              title: 'Daftar Induk Data Siswa & Orang Tua',
              count: `${students.length} siswa`,
              disabled: students.length === 0,
              pdf: () => exportStudentsPdf(settings, students),
              xlsx: () => exportStudentsExcel(settings, students),
            },
            {
              title: `Rekap Absensi Semester ${settings.semester} (${settings.academicYear})`,
              count: `${attendance.length} entri kehadiran`,
              disabled: students.length === 0,
              pdf: () =>
                exportAttendanceRecapPdf(
                  settings,
                  `Semester ${settings.semester} ${settings.academicYear}`,
                  semesterAttRecapRows
                ),
              xlsx: () =>
                exportAttendanceRecapExcel(
                  settings,
                  `Semester ${settings.semester} ${settings.academicYear}`,
                  semesterAttRecapRows
                ),
            },
            {
              title: `Leger Nilai Kelas ${settings.className}`,
              count: `${subjects.length} mapel · ${grades.length} nilai`,
              disabled: students.length === 0 || subjects.length === 0,
              pdf: () => exportGradesLegerPdf(settings, students, subjects, grades),
              xlsx: () => exportGradesLegerExcel(settings, students, subjects, grades),
            },
            {
              title: 'Catatan Perkembangan Akademik & Perilaku',
              count: `${notes.length} catatan`,
              disabled: notes.length === 0,
              pdf: () => exportNotesPdf(settings, notes, studentMap),
              xlsx: () => exportNotesExcel(settings, notes, studentMap),
            },
            {
              title: 'Catatan Pelanggaran & Pembinaan',
              count: `${violations.length} kasus`,
              disabled: violations.length === 0,
              pdf: () => exportViolationsPdf(settings, violations, studentMap),
              xlsx: () => exportViolationsExcel(settings, violations, studentMap),
            },
            {
              title: 'Data Prestasi Akademik & Nonakademik',
              count: `${achievements.length} prestasi`,
              disabled: achievements.length === 0,
              pdf: () => exportAchievementsPdf(settings, achievements, studentMap),
              xlsx: () => exportAchievementsExcel(settings, achievements, studentMap),
            },
            {
              title: `Jadwal Pelajaran Kelas ${settings.className}`,
              count: `${schedules.length} sesi`,
              disabled: schedules.length === 0,
              pdf: () => exportSchedulePdf(settings, schedules),
              xlsx: () => exportScheduleExcel(settings, schedules),
            },
          ].map((item) => (
            <div
              key={item.title}
              className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {item.title}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                  {item.count}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={item.disabled}
                  onClick={() => void item.pdf()}
                  className={BTN_SECONDARY}
                >
                  <Download className="w-4 h-4" />
                  PDF
                </button>
                <button
                  type="button"
                  disabled={item.disabled}
                  onClick={() => void item.xlsx()}
                  className={BTN_SECONDARY}
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  Excel
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
