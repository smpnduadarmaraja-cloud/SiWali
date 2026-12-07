import React, { useMemo, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  VIOLATION_SEVERITIES,
  VIOLATION_STATUSES,
  type SchoolSettings,
  type Student,
  type ViolationRecord,
  type ViolationSeverity,
  type ViolationStatus,
} from '../../types/index.ts';
import { formatDateId, getTodayIso, violationInputSchema } from '../../lib/validation.ts';
import { exportViolationsExcel, exportViolationsPdf } from '../../lib/exportUtils.ts';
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

type ViolationFormState = Omit<ViolationRecord, 'id' | 'ownerId'>;

export function ViolationsView({
  settings,
  students,
  violations,
  onSave,
  onReopen,
  onDelete,
  onGoToStudents,
}: {
  settings: SchoolSettings;
  students: Student[];
  violations: ViolationRecord[];
  onSave: (input: ViolationFormState, existingId?: string) => Promise<void>;
  onReopen: (id: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onGoToStudents: () => void;
}) {
  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState<'ALL' | ViolationSeverity>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ViolationStatus>('ALL');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ViolationRecord | null>(null);
  const [form, setForm] = useState<ViolationFormState>({
    studentId: '',
    date: getTodayIso(),
    violationType: '',
    severity: 'Ringan',
    points: 5,
    description: '',
    coachingAction: '',
    parentNotified: false,
    status: 'Baru',
    semester: settings.semester,
    academicYear: settings.academicYear,
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [reopeningId, setReopeningId] = useState<string | null>(null);

  const [deleting, setDeleting] = useState<ViolationRecord | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const studentMap = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);

  const pointsByStudent = useMemo(() => {
    const map = new Map<string, number>();
    for (const v of violations) {
      map.set(v.studentId, (map.get(v.studentId) || 0) + v.points);
    }
    return map;
  }, [violations]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return violations.filter((v) => {
      if (severityFilter !== 'ALL' && v.severity !== severityFilter) return false;
      if (statusFilter !== 'ALL' && v.status !== statusFilter) return false;
      if (!q) return true;
      const stuName = studentMap.get(v.studentId)?.fullName.toLowerCase() || '';
      return (
        stuName.includes(q) ||
        v.violationType.toLowerCase().includes(q) ||
        v.description.toLowerCase().includes(q) ||
        v.coachingAction.toLowerCase().includes(q)
      );
    });
  }, [violations, severityFilter, statusFilter, search, studentMap]);

  const summary = useMemo(() => {
    const totalPoints = violations.reduce((a, v) => a + v.points, 0);
    const active = violations.filter((v) => v.status !== 'Selesai').length;
    const done = violations.filter((v) => v.status === 'Selesai').length;
    return { total: violations.length, active, done, totalPoints };
  }, [violations]);

  const openAdd = () => {
    setEditing(null);
    setForm({
      studentId: students[0]?.id || '',
      date: getTodayIso(),
      violationType: '',
      severity: 'Ringan',
      points: 5,
      description: '',
      coachingAction: '',
      parentNotified: false,
      status: 'Baru',
      semester: settings.semester,
      academicYear: settings.academicYear,
    });
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (v: ViolationRecord) => {
    setEditing(v);
    const { id: _id, ownerId: _o, ...rest } = v;
    setForm(rest);
    setFormError(null);
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = violationInputSchema.safeParse({
      ...form,
      points: Number(form.points),
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Periksa kembali isian formulir.');
      return;
    }
    setSaving(true);
    try {
      await onSave(parsed.data, editing?.id);
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan data pelanggaran.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Pelanggaran & Pembinaan"
        meta={`${summary.total} kasus tercatat · ${summary.active} aktif · ${summary.done} selesai · Total ${summary.totalPoints} poin`}
        actions={
          <>
            <button
              type="button"
              onClick={() => void exportViolationsPdf(settings, filtered, studentMap)}
              disabled={filtered.length === 0}
              className={BTN_SECONDARY}
            >
              <Download className="w-4 h-4" />
              PDF
            </button>
            <button
              type="button"
              onClick={() => void exportViolationsExcel(settings, filtered, studentMap)}
              disabled={filtered.length === 0}
              className={BTN_SECONDARY}
            >
              <FileSpreadsheet className="w-4 h-4" />
              Excel
            </button>
            <button
              type="button"
              onClick={openAdd}
              disabled={students.length === 0}
              className={BTN_PRIMARY}
            >
              <Plus className="w-4 h-4" />
              Catat Pelanggaran
            </button>
          </>
        }
      />

      {students.length === 0 ? (
        <EmptyState
          title="Belum ada data siswa"
          description="Tambahkan data siswa terlebih dahulu untuk mencatat pelanggaran dan pembinaan."
          actionLabel="Buka Data Siswa"
          onAction={onGoToStudents}
        />
      ) : (
        <>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-5">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari siswa, pelanggaran, atau pembinaan..."
                className={`${INPUT_CLS} pl-9`}
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={severityFilter}
                onChange={(e) => setSeverityFilter(e.target.value as 'ALL' | ViolationSeverity)}
                aria-label="Filter tingkat pelanggaran"
                className="px-3 py-2 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
              >
                <option value="ALL">Semua Tingkat</option>
                {VIOLATION_SEVERITIES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'ALL' | ViolationStatus)}
                aria-label="Filter status pembinaan"
                className="px-3 py-2 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
              >
                <option value="ALL">Semua Status</option>
                {VIOLATION_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              title={
                violations.length === 0
                  ? 'Tidak ada catatan pelanggaran'
                  : 'Data tidak ditemukan'
              }
              description={
                violations.length === 0
                  ? 'Seluruh siswa tertib. Gunakan tombol di atas jika perlu mencatat kejadian kedisiplinan dan langkah pembinaan.'
                  : 'Ubah kata kunci pencarian atau filter yang aktif.'
              }
              actionLabel={violations.length === 0 ? 'Catat Pelanggaran' : 'Reset Filter'}
              onAction={() => {
                if (violations.length === 0) openAdd();
                else {
                  setSearch('');
                  setSeverityFilter('ALL');
                  setStatusFilter('ALL');
                }
              }}
            />
          ) : (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[820px]">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 text-xs font-medium text-slate-500 dark:text-slate-400">
                      <th className="py-3 px-4 w-28">Tanggal</th>
                      <th className="py-3 px-4">Siswa</th>
                      <th className="py-3 px-4">Pelanggaran & Kronologi</th>
                      <th className="py-3 px-4 w-24">Tingkat</th>
                      <th className="py-3 px-3 w-16 text-right">Poin</th>
                      <th className="py-3 px-4">Pembinaan</th>
                      <th className="py-3 px-4 w-32">Status</th>
                      <th className="py-3 px-4 w-28 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                    {filtered.map((v) => {
                      const stu = studentMap.get(v.studentId);
                      const stuTotalPts = pointsByStudent.get(v.studentId) || 0;
                      const isLocked = v.status === 'Selesai';
                      return (
                        <tr key={v.id} className="align-top hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="py-3 px-4 text-xs font-mono text-slate-500 tabular-nums whitespace-nowrap">
                            {formatDateId(v.date)}
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-semibold text-slate-900 dark:text-slate-100">
                              {stu?.fullName || 'Siswa'}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                              Total poin: {stuTotalPts}
                            </p>
                          </td>
                          <td className="py-3 px-4 max-w-[260px]">
                            <p className="font-medium text-slate-900 dark:text-slate-100">
                              {v.violationType}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                              {v.description}
                            </p>
                          </td>
                          <td className="py-3 px-4 text-xs font-semibold">
                            <span
                              className={
                                v.severity === 'Berat'
                                  ? 'text-red-600 dark:text-red-400'
                                  : v.severity === 'Sedang'
                                    ? 'text-amber-700 dark:text-amber-400'
                                    : 'text-slate-600 dark:text-slate-300'
                              }
                            >
                              {v.severity}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                            {v.points}
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300 max-w-[220px]">
                            <p>{v.coachingAction || '—'}</p>
                            <p className="text-[11px] text-slate-400 mt-1">
                              Ortu dihubungi: {v.parentNotified ? 'Sudah' : 'Belum'}
                            </p>
                          </td>
                          <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                            <span
                              className={
                                v.status === 'Selesai'
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : v.status === 'Dalam Pembinaan'
                                    ? 'text-amber-700 dark:text-amber-400'
                                    : 'text-red-600 dark:text-red-400'
                              }
                            >
                              {v.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center gap-1">
                              {isLocked ? (
                                <button
                                  type="button"
                                  title="Buka kembali pembinaan untuk diedit"
                                  aria-label="Buka kembali pembinaan"
                                  disabled={reopeningId === v.id}
                                  onClick={async () => {
                                    setReopeningId(v.id);
                                    try {
                                      await onReopen(v.id);
                                    } finally {
                                      setReopeningId(null);
                                    }
                                  }}
                                  className="w-8 h-8 inline-flex items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                                >
                                  <RotateCcw className="w-4 h-4" />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  title="Edit"
                                  aria-label="Edit pelanggaran"
                                  onClick={() => openEdit(v)}
                                  className="w-8 h-8 inline-flex items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                              )}
                              <button
                                type="button"
                                title="Hapus"
                                aria-label="Hapus pelanggaran"
                                onClick={() => setDeleting(v)}
                                className="w-8 h-8 inline-flex items-center justify-center rounded-md text-slate-500 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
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

      <Modal
        open={formOpen}
        title={editing ? 'Edit Pelanggaran & Pembinaan' : 'Catat Pelanggaran & Pembinaan'}
        onClose={() => setFormOpen(false)}
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="px-3 py-2 text-sm text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className={LABEL_CLS}>Siswa *</label>
              <select
                required
                value={form.studentId}
                onChange={(e) => setForm({ ...form, studentId: e.target.value })}
                className={INPUT_CLS}
              >
                <option value="">-- Pilih Siswa --</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName} ({s.nis})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>Tanggal *</label>
              <input
                type="date"
                required
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Status Pembinaan *</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as ViolationStatus })}
                className={INPUT_CLS}
              >
                {VIOLATION_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>Tingkat *</label>
              <select
                value={form.severity}
                onChange={(e) => {
                  const sev = e.target.value as ViolationSeverity;
                  const suggested = sev === 'Ringan' ? 5 : sev === 'Sedang' ? 15 : 30;
                  setForm({ ...form, severity: sev, points: editing ? form.points : suggested });
                }}
                className={INPUT_CLS}
              >
                {VIOLATION_SEVERITIES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>Poin Pelanggaran (0–100) *</label>
              <input
                type="number"
                min={0}
                max={100}
                required
                value={form.points}
                onChange={(e) => setForm({ ...form, points: Number(e.target.value) })}
                className={`${INPUT_CLS} font-mono`}
              />
            </div>
          </div>

          <div>
            <label className={LABEL_CLS}>Jenis Pelanggaran *</label>
            <input
              required
              maxLength={160}
              value={form.violationType}
              onChange={(e) => setForm({ ...form, violationType: e.target.value })}
              placeholder="Contoh: Terlambat hadir, tidak mengenakan atribut lengkap"
              className={INPUT_CLS}
            />
          </div>

          <div>
            <label className={LABEL_CLS}>Kronologi / Keterangan *</label>
            <textarea
              required
              rows={3}
              maxLength={1200}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className={INPUT_CLS}
            />
          </div>

          <div>
            <label className={LABEL_CLS}>Tindakan Pembinaan</label>
            <textarea
              rows={2}
              maxLength={800}
              value={form.coachingAction}
              onChange={(e) => setForm({ ...form, coachingAction: e.target.value })}
              placeholder="Teguran edukatif, konseling pribadi, perjanjian siswa, pemanggilan orang tua..."
              className={INPUT_CLS}
            />
          </div>

          <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={form.parentNotified}
              onChange={(e) => setForm({ ...form, parentNotified: e.target.checked })}
              className="w-4 h-4 rounded border-slate-300"
            />
            Orang tua / wali sudah diberitahu
          </label>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button type="button" onClick={() => setFormOpen(false)} className={BTN_SECONDARY}>
              Batal
            </button>
            <button type="submit" disabled={saving} className={BTN_PRIMARY}>
              {saving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Simpan Data'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Hapus Catatan Pelanggaran"
        message={`Hapus catatan pelanggaran "${deleting?.violationType || ''}"?`}
        busy={deleteBusy}
        onConfirm={async () => {
          if (!deleting) return;
          setDeleteBusy(true);
          try {
            await onDelete(deleting.id);
            setDeleting(null);
          } finally {
            setDeleteBusy(false);
          }
        }}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
