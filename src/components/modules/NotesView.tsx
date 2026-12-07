import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import {
  NOTE_CATEGORIES,
  type DevelopmentNote,
  type NoteCategory,
  type SchoolSettings,
  type Student,
} from '../../types/index.ts';
import { formatDateId, getTodayIso, noteInputSchema } from '../../lib/validation.ts';
import { exportNotesExcel, exportNotesPdf } from '../../lib/exportUtils.ts';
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

type NoteFormState = Omit<DevelopmentNote, 'id' | 'ownerId'>;

export function NotesView({
  settings,
  students,
  notes,
  onSave,
  onDelete,
  onGoToStudents,
}: {
  settings: SchoolSettings;
  students: Student[];
  notes: DevelopmentNote[];
  onSave: (input: NoteFormState, existingId?: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onGoToStudents: () => void;
}) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | NoteCategory>('ALL');
  const [studentFilter, setStudentFilter] = useState<string>('ALL');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<DevelopmentNote | null>(null);
  const [form, setForm] = useState<NoteFormState>({
    studentId: '',
    date: getTodayIso(),
    category: 'Akademik',
    title: '',
    description: '',
    followUp: '',
    semester: settings.semester,
    academicYear: settings.academicYear,
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleting, setDeleting] = useState<DevelopmentNote | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const studentMap = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes.filter((n) => {
      if (categoryFilter !== 'ALL' && n.category !== categoryFilter) return false;
      if (studentFilter !== 'ALL' && n.studentId !== studentFilter) return false;
      if (!q) return true;
      const stuName = studentMap.get(n.studentId)?.fullName.toLowerCase() || '';
      return (
        stuName.includes(q) ||
        n.title.toLowerCase().includes(q) ||
        n.description.toLowerCase().includes(q) ||
        n.followUp.toLowerCase().includes(q)
      );
    });
  }, [notes, categoryFilter, studentFilter, search, studentMap]);

  const openAdd = () => {
    setEditing(null);
    setForm({
      studentId: students[0]?.id || '',
      date: getTodayIso(),
      category: 'Akademik',
      title: '',
      description: '',
      followUp: '',
      semester: settings.semester,
      academicYear: settings.academicYear,
    });
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (n: DevelopmentNote) => {
    setEditing(n);
    const { id: _id, ownerId: _o, ...rest } = n;
    setForm(rest);
    setFormError(null);
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = noteInputSchema.safeParse(form);
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Periksa kembali isian formulir.');
      return;
    }
    setSaving(true);
    try {
      await onSave(parsed.data, editing?.id);
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan catatan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Catatan Perkembangan"
        meta={`${notes.length} catatan tersimpan · Observasi akademik, perilaku, sosial, dan emosional siswa`}
        actions={
          <>
            <button
              type="button"
              onClick={() => void exportNotesPdf(settings, filtered, studentMap)}
              disabled={filtered.length === 0}
              className={BTN_SECONDARY}
            >
              <Download className="w-4 h-4" />
              PDF
            </button>
            <button
              type="button"
              onClick={() => void exportNotesExcel(settings, filtered, studentMap)}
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
              Tambah Catatan
            </button>
          </>
        }
      />

      {students.length === 0 ? (
        <EmptyState
          title="Belum ada data siswa"
          description="Tambahkan data siswa terlebih dahulu untuk membuat catatan perkembangan akademik maupun perilaku."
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
                placeholder="Cari siswa, judul, atau isi catatan..."
                className={`${INPUT_CLS} pl-9`}
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | NoteCategory)}
                aria-label="Filter kategori catatan"
                className="px-3 py-2 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
              >
                <option value="ALL">Semua Kategori</option>
                {NOTE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                value={studentFilter}
                onChange={(e) => setStudentFilter(e.target.value)}
                aria-label="Filter siswa"
                className="px-3 py-2 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg max-w-[200px]"
              >
                <option value="ALL">Semua Siswa</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              title={notes.length === 0 ? 'Belum ada catatan perkembangan' : 'Tidak ada hasil'}
              description={
                notes.length === 0
                  ? 'Dokumentasikan perkembangan belajar, sikap, minat, dan rencana tindak lanjut untuk setiap siswa.'
                  : 'Coba ubah kata kunci pencarian atau filter.'
              }
              actionLabel={notes.length === 0 ? 'Buat Catatan Pertama' : 'Reset Filter'}
              onAction={() => {
                if (notes.length === 0) openAdd();
                else {
                  setSearch('');
                  setCategoryFilter('ALL');
                  setStudentFilter('ALL');
                }
              }}
            />
          ) : (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800">
              {filtered.map((note) => {
                const stu = studentMap.get(note.studentId);
                return (
                  <article key={note.id} className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-semibold text-accent">{note.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          {stu?.fullName || 'Siswa'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{formatDateId(note.date)}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          Sem. {note.semester} {note.academicYear}
                        </span>
                      </div>
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mt-1.5">
                        {note.title}
                      </h3>
                      <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 leading-relaxed whitespace-pre-line">
                        {note.description}
                      </p>
                      {note.followUp && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800">
                          <span className="font-semibold text-slate-700 dark:text-slate-300">
                            Tindak lanjut:{' '}
                          </span>
                          {note.followUp}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEdit(note)}
                        aria-label="Edit catatan"
                        className="w-8 h-8 inline-flex items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(note)}
                        aria-label="Hapus catatan"
                        className="w-8 h-8 inline-flex items-center justify-center rounded-md text-slate-500 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      <Modal
        open={formOpen}
        title={editing ? 'Edit Catatan Perkembangan' : 'Tambah Catatan Perkembangan'}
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
                onChange={(e) => setForm({ ...form, category: e.target.value as NoteCategory })}
                className={INPUT_CLS}
              >
                {NOTE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className={LABEL_CLS}>Judul Catatan *</label>
            <input
              required
              maxLength={160}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Ringkasan singkat perkembangan siswa"
              className={INPUT_CLS}
            />
          </div>

          <div>
            <label className={LABEL_CLS}>Uraian Pengamatan *</label>
            <textarea
              required
              rows={4}
              maxLength={1500}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Tuliskan hasil observasi akademik, sikap, atau perilaku secara objektif..."
              className={INPUT_CLS}
            />
          </div>

          <div>
            <label className={LABEL_CLS}>Rencana Tindak Lanjut</label>
            <textarea
              rows={2}
              maxLength={600}
              value={form.followUp}
              onChange={(e) => setForm({ ...form, followUp: e.target.value })}
              placeholder="Pendampingan, komunikasi orang tua, atau rekomendasi guru BK..."
              className={INPUT_CLS}
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button type="button" onClick={() => setFormOpen(false)} className={BTN_SECONDARY}>
              Batal
            </button>
            <button type="submit" disabled={saving} className={BTN_PRIMARY}>
              {saving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Simpan Catatan'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Hapus Catatan"
        message={`Hapus catatan "${deleting?.title || ''}"? Tindakan ini tidak dapat dibatalkan.`}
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
