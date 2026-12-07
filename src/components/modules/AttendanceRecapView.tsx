import { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Printer, Search } from 'lucide-react';
import type { AttendanceRecord, SchoolSettings, SemesterType, Student } from '../../types/index.ts';
import {
  formatDateId,
  formatMonthId,
  getCurrentMonthIso,
  getTodayIso,
} from '../../lib/validation.ts';
import {
  exportAttendanceRecapExcel,
  exportAttendanceRecapPdf,
  type AttendanceRecapRow,
} from '../../lib/exportUtils.ts';
import {
  BTN_SECONDARY,
  EmptyState,
  INPUT_CLS,
  PageHeader,
  SchoolLogo,
} from '../ui/Common.tsx';

type RecapMode = 'daily' | 'monthly' | 'semester';

export function AttendanceRecapView({
  settings,
  students,
  attendance,
}: {
  settings: SchoolSettings;
  students: Student[];
  attendance: AttendanceRecord[];
}) {
  const [mode, setMode] = useState<RecapMode>('monthly');
  const [selectedDate, setSelectedDate] = useState(getTodayIso());
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthIso());
  const [selectedSemester, setSelectedSemester] = useState<SemesterType>(settings.semester);
  const [selectedYear, setSelectedYear] = useState(settings.academicYear);
  const [search, setSearch] = useState('');

  const availableYears = useMemo(() => {
    const set = new Set<string>([settings.academicYear]);
    for (const a of attendance) set.add(a.academicYear);
    return [...set].sort().reverse();
  }, [attendance, settings.academicYear]);

  const filteredRecords = useMemo(() => {
    return attendance.filter((a) => {
      if (mode === 'daily') return a.date === selectedDate;
      if (mode === 'monthly') return a.month === selectedMonth;
      return a.semester === selectedSemester && a.academicYear === selectedYear;
    });
  }, [attendance, mode, selectedDate, selectedMonth, selectedSemester, selectedYear]);

  const distinctDays = useMemo(() => {
    return new Set(filteredRecords.map((r) => r.date)).size;
  }, [filteredRecords]);

  const rows: AttendanceRecapRow[] = useMemo(() => {
    const q = search.trim().toLowerCase();
    const map = new Map<string, { h: number; s: number; i: number; a: number }>();
    for (const r of filteredRecords) {
      const cur = map.get(r.studentId) || { h: 0, s: 0, i: 0, a: 0 };
      if (r.status === 'Hadir') cur.h += 1;
      else if (r.status === 'Sakit') cur.s += 1;
      else if (r.status === 'Izin') cur.i += 1;
      else if (r.status === 'Alpa') cur.a += 1;
      map.set(r.studentId, cur);
    }

    return students
      .filter((s) => {
        if (!q) return true;
        return s.fullName.toLowerCase().includes(q) || s.nis.toLowerCase().includes(q);
      })
      .map((student) => {
        const c = map.get(student.id) || { h: 0, s: 0, i: 0, a: 0 };
        const total = c.h + c.s + c.i + c.a;
        const rate = total > 0 ? (c.h / total) * 100 : 0;
        return {
          student,
          hadir: c.h,
          sakit: c.s,
          izin: c.i,
          alpa: c.a,
          total,
          rate,
        };
      });
  }, [students, filteredRecords, search]);

  const totals = useMemo(() => {
    const h = rows.reduce((a, r) => a + r.hadir, 0);
    const s = rows.reduce((a, r) => a + r.sakit, 0);
    const i = rows.reduce((a, r) => a + r.izin, 0);
    const al = rows.reduce((a, r) => a + r.alpa, 0);
    const tot = h + s + i + al;
    return { h, s, i, al, tot, rate: tot > 0 ? (h / tot) * 100 : 0 };
  }, [rows]);

  const periodLabel =
    mode === 'daily'
      ? `Harian ${formatDateId(selectedDate)}`
      : mode === 'monthly'
        ? `Bulan ${formatMonthId(selectedMonth)}`
        : `Semester ${selectedSemester} ${selectedYear}`;

  return (
    <div>
      <PageHeader
        title="Rekap Absensi"
        meta={`${periodLabel} · ${distinctDays} hari efektif tercatat · Kelas ${settings.className}`}
        actions={
          <>
            <button
              type="button"
              onClick={() => window.print()}
              disabled={rows.length === 0}
              className={BTN_SECONDARY}
            >
              <Printer className="w-4 h-4" />
              Cetak
            </button>
            <button
              type="button"
              onClick={() => void exportAttendanceRecapPdf(settings, periodLabel, rows)}
              disabled={rows.length === 0}
              className={BTN_SECONDARY}
            >
              <Download className="w-4 h-4" />
              PDF
            </button>
            <button
              type="button"
              onClick={() => void exportAttendanceRecapExcel(settings, periodLabel, rows)}
              disabled={rows.length === 0}
              className={BTN_SECONDARY}
            >
              <FileSpreadsheet className="w-4 h-4" />
              Excel
            </button>
          </>
        }
      />

      {/* Print-only Kop Surat */}
      <div className="hidden print-only mb-5 pb-3 border-b-2 border-slate-900">
        <div className="flex items-center gap-3">
          <SchoolLogo src={settings.logoUrl} schoolName={settings.schoolName} size="lg" />
          <div>
            <h2 className="text-lg font-bold uppercase">{settings.schoolName}</h2>
            <p className="text-xs text-slate-600">{settings.schoolAddress}</p>
            <p className="text-xs text-slate-700 font-semibold mt-1">
              Rekapitulasi Absensi — {periodLabel} · Kelas {settings.className}
            </p>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="no-print flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-5">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
            {(
              [
                ['daily', 'Harian'],
                ['monthly', 'Bulanan'],
                ['semester', 'Semester'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setMode(id)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  mode === id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {mode === 'daily' && (
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
              className="px-3 py-1.5 text-sm font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg tabular-nums"
            />
          )}
          {mode === 'monthly' && (
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
              className="px-3 py-1.5 text-sm font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg tabular-nums"
            />
          )}
          {mode === 'semester' && (
            <div className="flex items-center gap-2">
              <select
                value={selectedSemester}
                onChange={(e) => setSelectedSemester(e.target.value as SemesterType)}
                className="px-3 py-1.5 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
              >
                <option value="Ganjil">Semester Ganjil</option>
                <option value="Genap">Semester Genap</option>
              </select>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className="px-3 py-1.5 text-sm font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg tabular-nums"
              >
                {availableYears.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="relative flex-1 max-w-xs">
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

      {/* Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 divide-y sm:divide-y-0 divide-x divide-slate-200 dark:divide-slate-800 mb-5">
        <div className="px-4 py-3.5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Persentase Hadir</p>
          <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
            {totals.tot > 0 ? `${totals.rate.toFixed(1)}%` : '—'}
          </p>
        </div>
        <div className="px-4 py-3.5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Hadir</p>
          <p className="font-mono text-2xl font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums mt-0.5">
            {totals.h}
          </p>
        </div>
        <div className="px-4 py-3.5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Sakit</p>
          <p className="font-mono text-2xl font-semibold text-amber-700 dark:text-amber-400 tabular-nums mt-0.5">
            {totals.s}
          </p>
        </div>
        <div className="px-4 py-3.5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Izin</p>
          <p className="font-mono text-2xl font-semibold text-blue-700 dark:text-blue-400 tabular-nums mt-0.5">
            {totals.i}
          </p>
        </div>
        <div className="px-4 py-3.5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Alpa</p>
          <p className="font-mono text-2xl font-semibold text-red-600 dark:text-red-400 tabular-nums mt-0.5">
            {totals.al}
          </p>
        </div>
      </div>

      {students.length === 0 ? (
        <EmptyState
          title="Belum ada data siswa"
          description="Rekap absensi akan ditampilkan setelah Anda menambahkan siswa dan mengisi absensi harian."
        />
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 w-12 text-center">No</th>
                  <th className="py-3 px-4 w-28">NIS</th>
                  <th className="py-3 px-4">Nama Siswa</th>
                  <th className="py-3 px-4 w-12 text-center">L/P</th>
                  <th className="py-3 px-3 w-16 text-right">Hadir</th>
                  <th className="py-3 px-3 w-16 text-right">Sakit</th>
                  <th className="py-3 px-3 w-16 text-right">Izin</th>
                  <th className="py-3 px-3 w-16 text-right">Alpa</th>
                  <th className="py-3 px-3 w-16 text-right">Total</th>
                  <th className="py-3 px-4 w-44 text-right">% Kehadiran</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {rows.map((r, idx) => (
                  <tr
                    key={r.student.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-2.5 px-4 text-center font-mono text-xs text-slate-500 tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                      {r.student.nis}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100">
                      {r.student.fullName}
                    </td>
                    <td className="py-2.5 px-4 text-center text-xs text-slate-500">
                      {r.student.gender}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                      {r.hadir}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-700 dark:text-amber-400">
                      {r.sakit}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-blue-700 dark:text-blue-400">
                      {r.izin}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-red-600 dark:text-red-400">
                      {r.alpa}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {r.total}
                    </td>
                    <td className="py-2.5 px-4">
                      {r.total > 0 ? (
                        <div className="flex items-center justify-end gap-2.5">
                          <div className="no-print w-20 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                            <div
                              className={`h-full ${
                                r.rate >= 90
                                  ? 'bg-emerald-600'
                                  : r.rate >= 75
                                    ? 'bg-amber-500'
                                    : 'bg-red-600'
                              }`}
                              style={{ width: `${Math.min(100, r.rate)}%` }}
                            />
                          </div>
                          <span className="font-mono text-xs font-semibold tabular-nums w-12 text-right">
                            {r.rate.toFixed(1)}%
                          </span>
                        </div>
                      ) : (
                        <span className="block text-right text-xs text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
