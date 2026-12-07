import { useEffect, useMemo, useState } from 'react';
import { CheckCheck, ChevronLeft, ChevronRight, Save, Search } from 'lucide-react';
import {
  ATTENDANCE_STATUSES,
  type AttendanceRecord,
  type AttendanceStatus,
  type SchoolSettings,
  type Student,
} from '../../types/index.ts';
import { formatDateId, getTodayIso } from '../../lib/validation.ts';
import {
  BTN_PRIMARY,
  BTN_SECONDARY,
  EmptyState,
  INPUT_CLS,
  PageHeader,
  StudentAvatar,
} from '../ui/Common.tsx';

interface DraftRow {
  status: AttendanceStatus;
  note: string;
}

function shiftIsoDate(iso: string, deltaDays: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + deltaDays);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

const STATUS_STYLE: Record<AttendanceStatus, { active: string; short: string }> = {
  Hadir: {
    active: 'bg-emerald-600 text-white border-emerald-600',
    short: 'H',
  },
  Sakit: {
    active: 'bg-amber-600 text-white border-amber-600',
    short: 'S',
  },
  Izin: {
    active: 'bg-blue-600 text-white border-blue-600',
    short: 'I',
  },
  Alpa: {
    active: 'bg-red-600 text-white border-red-600',
    short: 'A',
  },
};

export function AttendanceView({
  settings,
  students,
  attendance,
  onSaveBatch,
  onGoToStudents,
}: {
  settings: SchoolSettings;
  students: Student[];
  attendance: AttendanceRecord[];
  onSaveBatch: (
    date: string,
    entries: Array<{ studentId: string; status: AttendanceStatus; note: string }>
  ) => Promise<void>;
  onGoToStudents: () => void;
}) {
  const [date, setDate] = useState(getTodayIso());
  const [search, setSearch] = useState('');
  const [drafts, setDrafts] = useState<Record<string, DraftRow>>({});
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  const activeStudents = useMemo(
    () => students.filter((s) => s.status === 'Aktif'),
    [students]
  );

  const existingForDate = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    for (const a of attendance) {
      if (a.date === date) map.set(a.studentId, a);
    }
    return map;
  }, [attendance, date]);

  useEffect(() => {
    const next: Record<string, DraftRow> = {};
    for (const s of activeStudents) {
      const rec = existingForDate.get(s.id);
      next[s.id] = {
        status: rec ? rec.status : 'Hadir',
        note: rec ? rec.note : '',
      };
    }
    setDrafts(next);
    setDirty(false);
  }, [date, activeStudents, existingForDate]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return activeStudents;
    return activeStudents.filter(
      (s) => s.fullName.toLowerCase().includes(q) || s.nis.toLowerCase().includes(q)
    );
  }, [activeStudents, search]);

  const summary = useMemo(() => {
    const counts = { Hadir: 0, Sakit: 0, Izin: 0, Alpa: 0 };
    for (const s of activeStudents) {
      const st = drafts[s.id]?.status || 'Hadir';
      counts[st] += 1;
    }
    return counts;
  }, [activeStudents, drafts]);

  const setStatus = (studentId: string, status: AttendanceStatus) => {
    setDrafts((prev) => ({
      ...prev,
      [studentId]: { status, note: prev[studentId]?.note || '' },
    }));
    setDirty(true);
  };

  const setNote = (studentId: string, note: string) => {
    setDrafts((prev) => ({
      ...prev,
      [studentId]: { status: prev[studentId]?.status || 'Hadir', note },
    }));
    setDirty(true);
  };

  const markAllPresent = () => {
    const next: Record<string, DraftRow> = {};
    for (const s of activeStudents) {
      next[s.id] = { status: 'Hadir', note: drafts[s.id]?.note || '' };
    }
    setDrafts(next);
    setDirty(true);
  };

  const handleSave = async () => {
    if (activeStudents.length === 0) return;
    setSaving(true);
    try {
      const entries = activeStudents.map((s) => ({
        studentId: s.id,
        status: drafts[s.id]?.status || 'Hadir',
        note: (drafts[s.id]?.note || '').trim(),
      }));
      await onSaveBatch(date, entries);
      setDirty(false);
    } finally {
      setSaving(false);
    }
  };

  const alreadyRecorded = existingForDate.size > 0;

  return (
    <div>
      <PageHeader
        title="Absensi Harian"
        meta={`${formatDateId(date)} · ${alreadyRecorded ? `Tersimpan (${existingForDate.size} siswa)` : 'Belum disimpan untuk tanggal ini'} · Semester ${settings.semester} ${settings.academicYear}`}
        actions={
          <>
            <button
              type="button"
              onClick={markAllPresent}
              disabled={activeStudents.length === 0}
              className={BTN_SECONDARY}
            >
              <CheckCheck className="w-4 h-4" />
              Semua Hadir
            </button>
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={saving || activeStudents.length === 0}
              className={BTN_PRIMARY}
            >
              <Save className="w-4 h-4" />
              {saving ? 'Menyimpan...' : dirty ? 'Simpan Absensi*' : 'Simpan Absensi'}
            </button>
          </>
        }
      />

      {activeStudents.length === 0 ? (
        <EmptyState
          title="Belum ada siswa aktif"
          description="Tambahkan minimal satu siswa berstatus Aktif terlebih dahulu untuk mencatat kehadiran harian."
          actionLabel="Buka Data Siswa"
          onAction={onGoToStudents}
        />
      ) : (
        <>
          {/* Date switcher + search */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setDate((d) => shiftIsoDate(d, -1))}
                aria-label="Hari sebelumnya"
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <input
                type="date"
                value={date}
                onChange={(e) => e.target.value && setDate(e.target.value)}
                aria-label="Pilih tanggal absensi"
                className="px-3 py-2 text-sm font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 tabular-nums"
              />
              <button
                type="button"
                onClick={() => setDate((d) => shiftIsoDate(d, 1))}
                aria-label="Hari berikutnya"
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              {date !== getTodayIso() && (
                <button
                  type="button"
                  onClick={() => setDate(getTodayIso())}
                  className="ml-1 px-2.5 py-2 text-xs font-medium text-accent hover:underline cursor-pointer whitespace-nowrap"
                >
                  Hari ini
                </button>
              )}
            </div>

            <div className="relative flex-1 max-w-xs">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama atau NIS..."
                className={`${INPUT_CLS} pl-9`}
              />
            </div>
          </div>

          {/* Compact counter strip */}
          <div className="grid grid-cols-4 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 divide-x divide-slate-200 dark:divide-slate-800 mb-5">
            <div className="px-4 py-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">Hadir</p>
              <p className="font-mono text-xl font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums mt-0.5">
                {summary.Hadir}
              </p>
            </div>
            <div className="px-4 py-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">Sakit</p>
              <p className="font-mono text-xl font-semibold text-amber-700 dark:text-amber-400 tabular-nums mt-0.5">
                {summary.Sakit}
              </p>
            </div>
            <div className="px-4 py-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">Izin</p>
              <p className="font-mono text-xl font-semibold text-blue-700 dark:text-blue-400 tabular-nums mt-0.5">
                {summary.Izin}
              </p>
            </div>
            <div className="px-4 py-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">Alpa</p>
              <p className="font-mono text-xl font-semibold text-red-600 dark:text-red-400 tabular-nums mt-0.5">
                {summary.Alpa}
              </p>
            </div>
          </div>

          {/* Attendance Sheet */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((stu, idx) => {
                const row = drafts[stu.id] || { status: 'Hadir', note: '' };
                return (
                  <div
                    key={stu.id}
                    className="p-4 flex flex-col lg:flex-row lg:items-center gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <span className="font-mono text-xs text-slate-400 w-6 text-right tabular-nums shrink-0">
                        {idx + 1}
                      </span>
                      <StudentAvatar
                        name={stu.fullName}
                        photoUrl={stu.photoUrl}
                        gender={stu.gender}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {stu.fullName}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                          {stu.nis} · {stu.gender}
                        </p>
                      </div>
                    </div>

                    {/* Segmented Status Buttons (>= 40px touch height on mobile) */}
                    <div className="grid grid-cols-4 gap-1.5 sm:flex sm:items-center shrink-0">
                      {ATTENDANCE_STATUSES.map((st) => {
                        const isActive = row.status === st;
                        return (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setStatus(stu.id, st)}
                            className={`h-10 sm:h-9 px-2.5 sm:px-3.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                              isActive
                                ? STATUS_STYLE[st].active
                                : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                            }`}
                          >
                            {st}
                          </button>
                        );
                      })}
                    </div>

                    {/* Note input */}
                    <div className="lg:w-60 shrink-0">
                      <input
                        type="text"
                        maxLength={240}
                        value={row.note}
                        onChange={(e) => setNote(stu.id, e.target.value)}
                        placeholder="Keterangan (opsional)"
                        className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-slate-900 dark:focus:border-slate-300"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bottom Save CTA for long lists */}
          <div className="mt-5 flex items-center justify-between gap-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {dirty
                ? 'Ada perubahan yang belum disimpan.'
                : alreadyRecorded
                  ? 'Semua data kehadiran tanggal ini sudah tersimpan di database.'
                  : 'Klik Simpan Absensi untuk mencatat kehadiran hari ini.'}
            </p>
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={saving}
              className={BTN_PRIMARY}
            >
              <Save className="w-4 h-4" />
              {saving ? 'Menyimpan...' : 'Simpan Absensi'}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
