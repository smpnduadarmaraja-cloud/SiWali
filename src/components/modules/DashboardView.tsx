import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, ClipboardCheck, FileSpreadsheet, UserPlus } from 'lucide-react';
import type { NavSection, WorkspaceData } from '../../types/index.ts';
import { formatDateId, getTodayDayNameId, getTodayIso } from '../../lib/validation.ts';
import { BTN_PRIMARY, BTN_SECONDARY, PageHeader } from '../ui/Common.tsx';

export function DashboardView({
  data,
  onNavigate,
  onSeedSample,
  seeding,
  onExportFullExcel,
}: {
  data: WorkspaceData;
  onNavigate: (section: NavSection) => void;
  onSeedSample: () => Promise<void>;
  seeding: boolean;
  onExportFullExcel: () => Promise<void>;
}) {
  const { settings, students, attendance, notes, violations, achievements, grades, schedules } =
    data;
  const todayIso = getTodayIso();
  const todayDay = getTodayDayNameId();

  const stats = useMemo(() => {
    const active = students.filter((s) => s.status === 'Aktif');
    const male = active.filter((s) => s.gender === 'L').length;
    const female = active.filter((s) => s.gender === 'P').length;
    const semAtt = attendance.filter(
      (a) => a.semester === settings.semester && a.academicYear === settings.academicYear
    );
    const hadir = semAtt.filter((a) => a.status === 'Hadir').length;
    const sakit = semAtt.filter((a) => a.status === 'Sakit').length;
    const izin = semAtt.filter((a) => a.status === 'Izin').length;
    const alpa = semAtt.filter((a) => a.status === 'Alpa').length;
    const totalAtt = semAtt.length;
    const attRate = totalAtt > 0 ? (hadir / totalAtt) * 100 : 0;

    const todayAtt = attendance.filter((a) => a.date === todayIso);
    const todayHadir = todayAtt.filter((a) => a.status === 'Hadir').length;

    const semGrades = grades.filter(
      (g) => g.semester === settings.semester && g.academicYear === settings.academicYear
    );
    const avgGrade =
      semGrades.length > 0
        ? semGrades.reduce((sum, g) => sum + g.finalScore, 0) / semGrades.length
        : 0;

    const activeViolations = violations.filter((v) => v.status !== 'Selesai').length;

    return {
      totalStudents: students.length,
      activeCount: active.length,
      male,
      female,
      hadir,
      sakit,
      izin,
      alpa,
      totalAtt,
      attRate,
      todayRecorded: todayAtt.length,
      todayHadir,
      avgGrade,
      gradeCount: semGrades.length,
      activeViolations,
    };
  }, [students, attendance, grades, violations, settings, todayIso]);

  const dailyChartData = useMemo(() => {
    const byDate = new Map<string, { Hadir: number; Sakit: number; Izin: number; Alpa: number }>();
    for (const a of attendance) {
      if (a.semester !== settings.semester || a.academicYear !== settings.academicYear) continue;
      const cur = byDate.get(a.date) || { Hadir: 0, Sakit: 0, Izin: 0, Alpa: 0 };
      cur[a.status] += 1;
      byDate.set(a.date, cur);
    }
    return [...byDate.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-10)
      .map(([date, counts]) => ({
        date: date.slice(5).split('-').reverse().join('/'),
        fullDate: formatDateId(date),
        ...counts,
      }));
  }, [attendance, settings.semester, settings.academicYear]);

  const studentMap = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);

  const todaySchedule = useMemo(
    () =>
      schedules
        .filter((s) => s.day === todayDay)
        .sort((a, b) => a.periodNumber - b.periodNumber || a.startTime.localeCompare(b.startTime)),
    [schedules, todayDay]
  );

  const recentFeed = useMemo(() => {
    const items: Array<{
      id: string;
      date: string;
      kind: 'Catatan' | 'Pelanggaran' | 'Prestasi';
      studentName: string;
      title: string;
      detail: string;
      section: NavSection;
    }> = [];

    for (const n of notes.slice(0, 4)) {
      items.push({
        id: `n_${n.id}`,
        date: n.date,
        kind: 'Catatan',
        studentName: studentMap.get(n.studentId)?.fullName || 'Siswa',
        title: n.title,
        detail: n.category,
        section: 'notes',
      });
    }
    for (const v of violations.slice(0, 4)) {
      items.push({
        id: `v_${v.id}`,
        date: v.date,
        kind: 'Pelanggaran',
        studentName: studentMap.get(v.studentId)?.fullName || 'Siswa',
        title: v.violationType,
        detail: `${v.severity} · ${v.points} poin · ${v.status}`,
        section: 'violations',
      });
    }
    for (const a of achievements.slice(0, 4)) {
      items.push({
        id: `a_${a.id}`,
        date: a.date,
        kind: 'Prestasi',
        studentName: studentMap.get(a.studentId)?.fullName || 'Siswa',
        title: a.title,
        detail: `${a.rank} · Tingkat ${a.level}`,
        section: 'achievements',
      });
    }
    return items.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
  }, [notes, violations, achievements, studentMap]);

  const malePct = stats.activeCount > 0 ? Math.round((stats.male / stats.activeCount) * 100) : 0;
  const femalePct = stats.activeCount > 0 ? 100 - malePct : 0;

  return (
    <div>
      <PageHeader
        title={`Ringkasan Kelas ${settings.className}`}
        meta={`${settings.schoolName} · Jenjang ${settings.level} · Semester ${settings.semester} ${settings.academicYear} · Wali Kelas: ${settings.teacherName}`}
        actions={
          <>
            <button
              type="button"
              onClick={() => void onExportFullExcel()}
              className={BTN_SECONDARY}
              disabled={students.length === 0}
            >
              <FileSpreadsheet className="w-4 h-4" />
              Unduh Excel Lengkap
            </button>
            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className={BTN_PRIMARY}
            >
              <ClipboardCheck className="w-4 h-4" />
              Isi Absensi Hari Ini
            </button>
          </>
        }
      />

      {/* First-run onboarding when workspace has no students yet */}
      {students.length === 0 && (
        <div className="mb-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="max-w-xl">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Selamat datang di ruang kerja kelas Anda
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
              Belum ada data siswa yang tersimpan. Anda dapat mulai menambahkan data siswa asli
              secara langsung, atau memuat 6 data contoh (siswa, mapel, jadwal, absensi, nilai,
              dan catatan) untuk mencoba seluruh fitur terlebih dahulu.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('students')}
              className={BTN_PRIMARY}
            >
              <UserPlus className="w-4 h-4" />
              Tambah Siswa Pertama
            </button>
            <button
              type="button"
              onClick={() => void onSeedSample()}
              disabled={seeding}
              className={BTN_SECONDARY}
            >
              {seeding ? 'Memuat data contoh...' : 'Muat Data Contoh'}
            </button>
          </div>
        </div>
      )}

      {/* Primary 4-column KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 overflow-hidden divide-y lg:divide-y-0 divide-x divide-slate-200 dark:divide-slate-800 mb-6">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Siswa Aktif</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {stats.activeCount}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Total terdaftar: {stats.totalStudents} siswa
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Laki-laki</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {stats.male}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {malePct}% dari siswa aktif
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Perempuan</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {stats.female}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {femalePct}% dari siswa aktif
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Kehadiran Semester
          </p>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {stats.totalAtt > 0 ? `${stats.attRate.toFixed(1)}%` : '—'}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Hari ini: {stats.todayRecorded > 0 ? `${stats.todayHadir}/${stats.todayRecorded} hadir` : 'Belum diabsen'}
          </p>
        </div>
      </div>

      {/* Main Analytics + Composition Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-6">
        {/* Attendance Trend Chart */}
        <section className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Statistik Kehadiran Harian
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                10 hari tercatat terakhir · Semester {settings.semester} {settings.academicYear}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('attendance-recap')}
              className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline cursor-pointer self-start sm:self-auto"
            >
              Lihat rekap lengkap
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {dailyChartData.length === 0 ? (
            <div className="h-[240px] flex flex-col items-center justify-center text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-lg px-4">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Belum ada riwayat absensi pada semester ini
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Grafik akan terisi otomatis setelah Anda menyimpan absensi harian.
              </p>
            </div>
          ) : (
            <>
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dailyChartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: settings.colorMode === 'dark' ? '#0f172a' : '#ffffff',
                        borderColor: settings.colorMode === 'dark' ? '#1e293b' : '#e2e8f0',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                      labelFormatter={(_label, payload) =>
                        payload?.[0]?.payload?.fullDate || String(_label)
                      }
                    />
                    <Bar dataKey="Hadir" stackId="a" fill="#16a34a" radius={[0, 0, 0, 0]} />
                    <Bar dataKey="Sakit" stackId="a" fill="#d97706" />
                    <Bar dataKey="Izin" stackId="a" fill="#2563eb" />
                    <Bar dataKey="Alpa" stackId="a" fill="#dc2626" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                <span>
                  <span className="inline-block w-2.5 h-2.5 rounded-[2px] bg-[#16a34a] mr-1.5 align-middle" />
                  Hadir: {stats.hadir}
                </span>
                <span>
                  <span className="inline-block w-2.5 h-2.5 rounded-[2px] bg-[#d97706] mr-1.5 align-middle" />
                  Sakit: {stats.sakit}
                </span>
                <span>
                  <span className="inline-block w-2.5 h-2.5 rounded-[2px] bg-[#2563eb] mr-1.5 align-middle" />
                  Izin: {stats.izin}
                </span>
                <span>
                  <span className="inline-block w-2.5 h-2.5 rounded-[2px] bg-[#dc2626] mr-1.5 align-middle" />
                  Alpa: {stats.alpa}
                </span>
              </div>
            </>
          )}
        </section>

        {/* Secondary Summary & Gender Balance */}
        <section className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Komposisi & Indikator Kelas
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Rasio gender dan ringkasan catatan aktif
            </p>

            {/* Gender Bar */}
            <div className="mt-5">
              <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 mb-2 tabular-nums">
                <span>Laki-laki ({stats.male})</span>
                <span>Perempuan ({stats.female})</span>
              </div>
              <div className="h-2.5 w-full rounded-full overflow-hidden bg-slate-100 dark:bg-slate-800 flex">
                {stats.activeCount > 0 && (
                  <>
                    <div
                      className="h-full bg-slate-800 dark:bg-slate-300 transition-all"
                      style={{ width: `${malePct}%` }}
                    />
                    <div
                      className="h-full bg-rose-500 dark:bg-rose-400 transition-all"
                      style={{ width: `${femalePct}%` }}
                    />
                  </>
                )}
              </div>
            </div>

            {/* Clean hairline metric rows */}
            <dl className="mt-6 divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              <div className="py-2.5 flex items-center justify-between">
                <dt className="text-slate-600 dark:text-slate-400">Rata-rata nilai kelas</dt>
                <dd className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                  {stats.gradeCount > 0 ? stats.avgGrade.toFixed(1) : '—'}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <dt className="text-slate-600 dark:text-slate-400">Mata pelajaran</dt>
                <dd className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                  {data.subjects.length}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <dt className="text-slate-600 dark:text-slate-400">Catatan perkembangan</dt>
                <dd className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                  {notes.length}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <dt className="text-slate-600 dark:text-slate-400">Prestasi tercatat</dt>
                <dd className="font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {achievements.length}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <dt className="text-slate-600 dark:text-slate-400">Pembinaan belum selesai</dt>
                <dd
                  className={`font-mono font-semibold tabular-nums ${
                    stats.activeViolations > 0
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-slate-900 dark:text-slate-100'
                  }`}
                >
                  {stats.activeViolations}
                </dd>
              </div>
            </dl>
          </div>
        </section>
      </div>

      {/* Bottom Split: Recent Activity + Today's Schedule */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Catatan & Aktivitas Terbaru
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('notes')}
              className="text-xs font-medium text-accent hover:underline cursor-pointer"
            >
              Buka catatan
            </button>
          </div>

          {recentFeed.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
              Belum ada catatan perkembangan, pelanggaran, atau prestasi yang tercatat.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentFeed.map((item) => (
                <li key={item.id} className="py-3 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                      <span
                        className={`font-medium ${
                          item.kind === 'Prestasi'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : item.kind === 'Pelanggaran'
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-accent'
                        }`}
                      >
                        {item.kind}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {item.studentName}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatDateId(item.date)}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate(item.section)}
                      className="text-sm font-medium text-slate-900 dark:text-slate-100 hover:underline mt-0.5 text-left block truncate max-w-full cursor-pointer"
                    >
                      {item.title}
                    </button>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {item.detail}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Jadwal Hari {todayDay}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {formatDateId(todayIso)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('schedule')}
              className="text-xs font-medium text-accent hover:underline cursor-pointer"
            >
              Kelola jadwal
            </button>
          </div>

          {todaySchedule.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
              {todayDay === 'Minggu'
                ? 'Hari libur — tidak ada jadwal pelajaran.'
                : `Belum ada jadwal pelajaran untuk hari ${todayDay}.`}
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {todaySchedule.map((slot) => (
                <li key={slot.id} className="py-2.5 flex items-start gap-3">
                  <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap pt-0.5 w-24 shrink-0">
                    {slot.startTime}–{slot.endTime}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm font-medium truncate ${
                        slot.isBreak
                          ? 'text-slate-500 dark:text-slate-400 italic'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {slot.subjectName}
                    </p>
                    {!slot.isBreak && (slot.teacherName || slot.room) && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {[slot.teacherName, slot.room].filter(Boolean).join(' · ')}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
