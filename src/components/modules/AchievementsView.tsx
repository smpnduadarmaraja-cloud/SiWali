import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import {
  ACHIEVEMENT_CATEGORIES,
  ACHIEVEMENT_LEVELS,
  type AchievementCategory,
  type AchievementLevel,
  type AchievementRecord,
  type SchoolSettings,
  type Student,
} from '../../types/index.ts';
import { achievementInputSchema, formatDateId, getTodayIso } from '../../lib/validation.ts';
import { exportAchievementsExcel, exportAchievementsPdf } from '../../lib/exportUtils.ts';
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

type AchievementFormState = Omit<AchievementRecord, 'id' | 'ownerId'>;

export function AchievementsView({
  settings,
  students,
  achievements,
  onSave,
  onDelete,
  onGoToStudents,
}: {
  settings: SchoolSettings;
  students: Student[];
  achievements: AchievementRecord[];
  onSave: (input: AchievementFormState, existingId?: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onGoToStudents: () => void;
}) {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'ALL' | AchievementCategory>('ALL');
  const [levelFilter, setLevelFilter] = useState<'ALL' | AchievementLevel>('ALL');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AchievementRecord | null>(null);
  const [form, setForm] = useState<AchievementFormState>({
    studentId: '',
    date: getTodayIso(),
    category: 'Akademik',
    title: '',
    level: 'Sekolah',
    rank: '',
    organizer: '',
    description: '',
    semester: settings.semester,
    academicYear: settings.academicYear,
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleting, setDeleting] = useState<AchievementRecord | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const studentMap = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return achievements.filter((a) => {
      if (catFilter !== 'ALL' && a.category !== catFilter) return false;
      if (levelFilter !== 'ALL' && a.level !== levelFilter) return false;
      if (!q) return true;
      const stuName = studentMap.get(a.studentId)?.fullName.toLowerCase() || '';
      return (
        stuName.includes(q) ||
        a.title.toLowerCase().includes(q) ||
        a.rank.toLowerCase().includes(q) ||
        a.organizer.toLowerCase().includes(q)
      );
    });
  }, [achievements, catFilter, levelFilter, search, studentMap]);

  const counts = useMemo(() => {
    const ak = achievements.filter((a) => a.category === 'Akademik').length;
    const non = achievements.filter((a) => a.category === 'Nonakademik').length;
    return { total: achievements.length, ak, non };
  }, [achievements]);

  const openAdd = () => {
    setEditing(null);
    setForm({
      studentId: students[0]?.id || '',
      date: getTodayIso(),
      category: 'Akademik',
      title: '',
      level: 'Sekolah',
      rank: '',
      organizer: '',
      description: '',
      semester: settings.semester,
      academicYear: settings.academicYear,
    });
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (a: AchievementRecord) => {
    setEditing(a);
    const { id: _id, ownerId: _o, ...rest } = a;
    setForm(rest);
    setFormError(null);
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = achievementInputSchema.safeParse(form);
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Periksa kembali isian formulir.');
      return;
    }
    setSaving(true);
    try {
      await onSave(parsed.data, editing?.id);
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan prestasi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Data Prestasi"
        meta={`${counts.total} prestasi tercatat · ${counts.ak} Akademik · ${counts.non} Nonakademik`}
        actions={
          <>
            <button
              type="button"
              onClick={() => void exportAchievementsPdf(settings, filtered, studentMap)}
              disabled={filtered.length === 0}
              className={BTN_SECONDARY}
            >
              <Download className="w-4 h-4" />
              PDF
            </button>
            <button
              type="button"
              onClick={() => void exportAchievementsExcel(settings, filtered, studentMap)}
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
              Tambah Prestasi
            </button>
          </>
        }
      />

      {students.length === 0 ? (
        <EmptyState
          title="Belum ada data siswa"
          description="Tambahkan data siswa terlebih dahulu sebelum mencatat prestasi akademik atau nonakademik."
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
                placeholder="Cari siswa, nama lomba, atau penyelenggara..."
                className={`${INPUT_CLS} pl-9`}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
                {(['ALL', ...ACHIEVEMENT_CATEGORIES] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCatFilter(c)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      catFilter === c
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {c === 'ALL' ? 'Semua' : c}
                  </button>
                ))}
              </div>
              <select
                value={levelFilter}
                onChange={(e) => setLevelFilter(e.target.value as 'ALL' | AchievementLevel)}
                aria-label="Filter tingkat prestasi"
                className="px-3 py-2 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
              >
                <option value="ALL">Semua Tingkat</option>
                {ACHIEVEMENT_LEVELS.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              title={achievements.length === 0 ? 'Belum ada data prestasi' : 'Data tidak ditemukan'}
              description={
                achievements.length === 0
                  ? 'Catat penghargaan olimpiade, lomba seni, olahraga, pramuka, dan prestasi kelas lainnya.'
                  : 'Coba ubah filter atau kata kunci pencarian.'
              }
              actionLabel={achievements.length === 0 ? 'Tambah Prestasi Pertama' : 'Reset Filter'}
              onAction={() => {
                if (achievements.length === 0) openAdd();
                else {
                  setSearch('');
                  setCatFilter('ALL');
                  setLevelFilter('ALL');
                }
              }}
            />
          ) : (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[760px]">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 text-xs font-medium text-slate-500 dark:text-slate-400">
                      <th className="py-3 px-4 w-28">Tanggal</th>
                      <th className="py-3 px-4">Siswa</th>
                      <th className="py-3 px-4">Prestasi / Lomba</th>
                      <th className="py-3 px-4 w-28">Kategori</th>
                      <th className="py-3 px-4 w-32">Tingkat</th>
                      <th className="py-3 px-4 w-28">Peringkat</th>
                      <th className="py-3 px-4 w-24 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                    {filtered.map((a) => (
                      <tr key={a.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-4 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                          {formatDateId(a.date)}
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100">
                          {studentMap.get(a.studentId)?.fullName || 'Siswa'}
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-medium text-slate-900 dark:text-slate-100">{a.title}</p>
                          {(a.organizer || a.description) && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                              {[a.organizer, a.description].filter(Boolean).join(' · ')}
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs font-medium text-slate-600 dark:text-slate-300">
                          {a.category}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                          {a.level}
                        </td>
                        <td className="py-3 px-4 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                          {a.rank}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEdit(a)}
                              aria-label="Edit prestasi"
                              className="w-8 h-8 inline-flex items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleting(a)}
                              aria-label="Hapus prestasi"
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
        </>
      )}

      <Modal
        open={formOpen}
        title={editing ? 'Edit Data Prestasi' : 'Tambah Prestasi Siswa'}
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
              <label className={LABEL_CLS}>Kategori *</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as AchievementCategory })}
                className={INPUT_CLS}
              >
                {ACHIEVEMENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className={LABEL_CLS}>Nama Prestasi / Kegiatan Lomba *</label>
              <input
                required
                maxLength={180}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Contoh: Olimpiade Sains Nasional (OSN) IPA"
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Tingkat *</label>
              <select
                value={form.level}
                onChange={(e) => setForm({ ...form, level: e.target.value as AchievementLevel })}
                className={INPUT_CLS}
              >
                {ACHIEVEMENT_LEVELS.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>Peringkat / Capaian *</label>
              <input
                required
                maxLength={80}
                value={form.rank}
                onChange={(e) => setForm({ ...form, rank: e.target.value })}
                placeholder="Contoh: Juara 1, Medali Perak"
                className={INPUT_CLS}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={LABEL_CLS}>Penyelenggara</label>
              <input
                maxLength={160}
                value={form.organizer}
                onChange={(e) => setForm({ ...form, organizer: e.target.value })}
                placeholder="Dinas Pendidikan, Kemendikbud, atau instansi penyelenggara"
                className={INPUT_CLS}
              />
            </div>
          </div>

          <div>
            <label className={LABEL_CLS}>Keterangan Tambahan</label>
            <textarea
              rows={2}
              maxLength={800}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className={INPUT_CLS}
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button type="button" onClick={() => setFormOpen(false)} className={BTN_SECONDARY}>
              Batal
            </button>
            <button type="submit" disabled={saving} className={BTN_PRIMARY}>
              {saving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Simpan Prestasi'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Hapus Data Prestasi"
        message={`Hapus prestasi "${deleting?.title || ''}"?`}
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
